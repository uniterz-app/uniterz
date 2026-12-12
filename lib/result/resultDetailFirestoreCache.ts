/**
 * Result detail / overlay: short TTL + inflight for games / teams.
 * Firestore インスタンスは呼び出し側から渡す（Web / Native 共用）。
 */

import {
  doc,
  getDoc,
  type Firestore,
} from "firebase/firestore";
import {
  fetchPublicGameDoc,
  primePublicGameDocCache,
} from "@/lib/games/fetchPublicGameDoc";
import {
  nbaRegularSeasonWinsLosses,
  type NbaTeamRecordFields,
} from "@/lib/nbaRegularSeasonRecord";

const GAME_DOC_TTL_MS = 3 * 60 * 1000;
const GAME_DOC_SETTLED_TTL_MS = 24 * 60 * 60 * 1000;

function gameDocIsLive(data: Record<string, unknown> | null): boolean {
  const status = String(data?.status ?? "").toLowerCase();
  return status.includes("progress") || status === "live";
}
const TEAM_RECORD_TTL_MS = 5 * 60 * 1000;

type GameCacheEntry = {
  at: number;
  exists: boolean;
  /** 一覧の market 用は pointsSummary が n だけ。詳細には使わない */
  full: boolean;
  data: Record<string, unknown> | null;
};

const gameDocCache = new Map<string, GameCacheEntry>();
const gameDocInflight = new Map<
  string,
  Promise<{ exists: boolean; data: Record<string, unknown> | null }>
>();

/** 一覧の market/PK バッチ取得結果を詳細用キャッシュへ載せる */
export function primeGameDocCacheForResult(
  gameId: string,
  data: Record<string, unknown> | null,
  exists: boolean = data != null
): void {
  const safeId = gameId.trim();
  if (!safeId) return;
  gameDocCache.set(safeId, { at: Date.now(), exists, full: false, data });
  primePublicGameDocCache(safeId, data, exists);
}

/** 同期 peek（TTL 内）。一覧カードの名前解決用。未ヒットは null */
export function peekGameDocCacheForResult(
  gameId: string | null | undefined
): Record<string, unknown> | null {
  const safeId = (gameId ?? "").trim();
  if (!safeId) return null;
  const hit = gameDocCache.get(safeId);
  if (!hit || !hit.exists || !hit.data) return null;
  if (Date.now() - hit.at >= GAME_DOC_TTL_MS) return null;
  return hit.data;
}

export async function getCachedGameDocForResult(
  gameId: string,
  _firestore: Firestore,
  apiBaseUrl?: string | null
): Promise<{ exists: boolean; data: Record<string, unknown> | null }> {
  const safeId = gameId.trim();
  if (!safeId) return { exists: false, data: null };

  const hit = gameDocCache.get(safeId);
  const now = Date.now();
  const fullTtl =
    hit?.full && !gameDocIsLive(hit.data)
      ? GAME_DOC_SETTLED_TTL_MS
      : GAME_DOC_TTL_MS;
  if (hit?.full && now - hit.at < fullTtl) {
    return { exists: hit.exists, data: hit.data };
  }

  const pending = gameDocInflight.get(safeId);
  if (pending) return pending;

  const promise = fetchPublicGameDoc({
    gameId: safeId,
    view: "full",
    includePeers: false,
    apiBaseUrl,
  })
    .then(({ exists, game }) => {
      gameDocCache.set(safeId, { at: Date.now(), exists, full: true, data: game });
      return { exists, data: game };
    })
    .finally(() => {
      gameDocInflight.delete(safeId);
    });

  gameDocInflight.set(safeId, promise);
  return promise;
}

export type TeamRecordSnapshot = {
  wins: number;
  losses: number;
  rank?: number;
};

type TeamCacheEntry = { at: number; rec: TeamRecordSnapshot | null };
const teamRecordCache = new Map<string, TeamCacheEntry>();
const teamRecordInflight = new Map<
  string,
  Promise<TeamRecordSnapshot | null>
>();

function teamRecordFromDoc(
  d: NbaTeamRecordFields & { league?: string; rank?: number }
): TeamRecordSnapshot {
  const isNba = String(d.league ?? "") === "nba";
  const wl = isNba
    ? nbaRegularSeasonWinsLosses(d)
    : { wins: Number(d.wins ?? 0), losses: Number(d.losses ?? 0) };
  return {
    wins: wl.wins,
    losses: wl.losses,
    rank: typeof d.rank === "number" ? d.rank : undefined,
  };
}

export async function getCachedTeamRecord(
  teamId: string,
  firestore: Firestore
): Promise<TeamRecordSnapshot | null> {
  const safeId = teamId.trim();
  if (!safeId) return null;

  const hit = teamRecordCache.get(safeId);
  const now = Date.now();
  if (hit && now - hit.at < TEAM_RECORD_TTL_MS) {
    return hit.rec;
  }

  const pending = teamRecordInflight.get(safeId);
  if (pending) return pending;

  const promise = getDoc(doc(firestore, "teams", safeId))
    .then((snap) => {
      if (!snap.exists()) {
        teamRecordCache.set(safeId, { at: Date.now(), rec: null });
        return null;
      }
      const d = snap.data() as NbaTeamRecordFields & {
        league?: string;
        rank?: number;
      };
      const rec = teamRecordFromDoc(d);
      teamRecordCache.set(safeId, { at: Date.now(), rec });
      return rec;
    })
    .finally(() => {
      teamRecordInflight.delete(safeId);
    });

  teamRecordInflight.set(safeId, promise);
  return promise;
}
