/**
 * 公開 `/api/games/doc` / `/api/games/docs`。Firestore クライアントの games 全項目 get を使わない。
 */
import { gameDocFreshness } from "./gameDocFreshness";
import { sharePublicRequest, withPublicTimeout } from "./sharedPublicRequest";
import { reviveGameDoc, reviveGameDocs } from "@/lib/games/gameDocJson";

export type PublicGameDocView = "slim" | "full";

type DocCacheEntry = {
  at: number;
  view: PublicGameDocView;
  exists: boolean;
  game: Record<string, unknown> | null;
  peers: Record<string, unknown>[];
};

const docCache = new Map<string, DocCacheEntry>();
const docInflight = new Map<string, Promise<DocCacheEntry>>();

function apiRoot(apiBaseUrl?: string | null): string {
  const explicit = (apiBaseUrl ?? "").replace(/\/$/, "");
  if (explicit) return explicit;
  const env = String(
    process.env.EXPO_PUBLIC_UNITERZ_API_BASE_URL ?? ""
  ).replace(/\/$/, "");
  return env;
}

function cacheKey(
  gameId: string,
  view: PublicGameDocView,
  includePeers: boolean,
  apiBaseUrl?: string | null
): string {
  return `${apiRoot(apiBaseUrl)}|${gameId}|${view}|${includePeers ? "p" : "n"}`;
}

function asEntry(hit: DocCacheEntry, wantFull: boolean): DocCacheEntry | null {
  const ttl = gameDocFreshness(hit.game, hit.view === "full") * 1000;
  if (Date.now() - hit.at >= ttl) return null;
  if (wantFull && hit.view !== "full") return null;
  return hit;
}

export function primePublicGameDocCache(
  gameId: string,
  data: Record<string, unknown> | null,
  exists: boolean = data != null,
  apiBaseUrl?: string | null
): void {
  const id = gameId.trim();
  if (!id) return;
  docCache.set(cacheKey(id, "slim", false, apiBaseUrl), {
    at: Date.now(),
    view: "slim",
    exists,
    game: data,
    peers: [],
  });
}

export async function fetchPublicGameDoc(opts: {
  gameId: string;
  view?: PublicGameDocView;
  includePeers?: boolean;
  apiBaseUrl?: string | null;
}): Promise<{
  exists: boolean;
  game: Record<string, unknown> | null;
  peers: Record<string, unknown>[];
}> {
  const gameId = opts.gameId.trim();
  if (!gameId) return { exists: false, game: null, peers: [] };
  const view = opts.view ?? "slim";
  const includePeers = opts.includePeers ?? true;
  const key = cacheKey(gameId, view, includePeers, opts.apiBaseUrl);
  const hit = docCache.get(key);
  if (hit) {
    const fresh = asEntry(hit, view === "full");
    if (fresh) {
      return { exists: fresh.exists, game: fresh.game, peers: fresh.peers };
    }
  }
  const pending = docInflight.get(key);
  if (pending) {
    const next = await pending;
    return { exists: next.exists, game: next.game, peers: next.peers };
  }

  const promise = withPublicTimeout(async (signal): Promise<DocCacheEntry> => {
    const qs = new URLSearchParams({ id: gameId, view });
    if (!includePeers) qs.set("peers", "0");
    const url = `${apiRoot(opts.apiBaseUrl)}/api/games/doc?${qs.toString()}`;
    const res = await fetch(url, { method: "GET", signal });
    if (res.status === 404) {
      return {
        at: Date.now(),
        view,
        exists: false,
        game: null,
        peers: [],
      };
    }
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      found?: boolean;
      game?: Record<string, unknown> | null;
      peers?: Record<string, unknown>[];
    };
    if (!res.ok || json.ok === false || json.found === false || !json.game) {
      return {
        at: Date.now(),
        view,
        exists: false,
        game: null,
        peers: [],
      };
    }
    const game = reviveGameDoc(json.game);
    const peers = reviveGameDocs(json.peers ?? []);
    return {
      at: Date.now(),
      view,
      exists: true,
      game,
      peers,
    };
  }).finally(() => {
    docInflight.delete(key);
  });

  docInflight.set(key, promise);
  const entry = await promise;
  if (entry.exists) docCache.set(key, entry);
  return { exists: entry.exists, game: entry.game, peers: entry.peers };
}

const batchRequests = new Map<string, Promise<Record<string, Record<string, unknown>>>>();

export async function fetchPublicGameDocs(opts: {
  gameIds: readonly string[];
  apiBaseUrl?: string | null;
}): Promise<Record<string, Record<string, unknown>>> {
  const ids = [...new Set(opts.gameIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return {};
  const out: Record<string, Record<string, unknown>> = Object.create(null);
  const need: string[] = [];
  for (const id of ids) {
    const hit = docCache.get(cacheKey(id, "slim", false, opts.apiBaseUrl));
    const fresh = hit ? asEntry(hit, false) : null;
    if (fresh?.exists && fresh.game) {
      out[id] = fresh.game;
      continue;
    }
    if (fresh && !fresh.exists) continue;
    need.push(id);
  }
  const CHUNK = 30;
  // 同じID集合は同一URLにし、同時通信数は2本までに抑える。
  need.sort();
  async function loadChunk(chunk: string[]) {
    const qs = new URLSearchParams({ ids: chunk.join(",") });
    const url = `${apiRoot(opts.apiBaseUrl)}/api/games/docs?${qs.toString()}`;
    try {
      const games = await sharePublicRequest(batchRequests, url, () =>
        withPublicTimeout(async signal => {
          const res = await fetch(url, { method: "GET", signal });
          if (!res.ok) return {};
          const json = await res.json();
          if (!json?.ok || !json.games || typeof json.games !== "object" || Array.isArray(json.games)) return {};
          const rows: Record<string, Record<string, unknown>> = Object.create(null);
          for (const id of chunk) {
            if (!Object.prototype.hasOwnProperty.call(json.games, id)) {
              primePublicGameDocCache(id, null, false, opts.apiBaseUrl);
              continue;
            }
            const row = json.games[id];
            if (!row || typeof row !== "object" || Array.isArray(row)) continue;
            rows[id] = reviveGameDoc(row);
            primePublicGameDocCache(id, rows[id], true, opts.apiBaseUrl);
          }
          return rows;
        })
      );
      Object.assign(out, games);
    } catch {
      // 一時的な失敗はキャッシュせず、他の組の結果を残す。
    }
  }
  for (let i = 0; i < need.length; i += CHUNK * 2) {
    const first = loadChunk(need.slice(i, i + CHUNK));
    const second = need.slice(i + CHUNK, i + CHUNK * 2);
    await Promise.all([first, second.length ? loadChunk(second) : undefined]);
  }
  return out;
}
