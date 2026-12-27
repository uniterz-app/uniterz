/**
 * GET /api/games/live-cards — ライブ中の試合スコアだけ。
 */
import {
  type LiveGameCardPatch,
} from "@/lib/games/liveGameCardPatch";

import { sharePublicRequest, withPublicTimeout } from "./sharedPublicRequest";

const pending = new Map<string, Promise<LiveGameCardPatch[]>>();

export async function fetchLiveGameCardPatches(params: {
  ids: readonly string[];
  apiBaseUrl?: string | null;
}): Promise<LiveGameCardPatch[]> {
  const ids = [...new Set(params.ids.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const base = (params.apiBaseUrl ?? "").replace(/\/$/, "");
  // API は先頭24件を選んでからソートする。上限超過時は選択順を維持する。
  if (ids.length <= 24) ids.sort();
  const qs = new URLSearchParams({ ids: ids.join(",") });
  const url = `${base}/api/games/live-cards?${qs.toString()}`;
  return sharePublicRequest(pending, url, () => withPublicTimeout(signal => loadPatches(url, signal)));
}

async function loadPatches(url: string, signal: AbortSignal): Promise<LiveGameCardPatch[]> {
  const res = await fetch(url, {
    method: "GET",
    cache: "default",
    signal,
  });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    games?: LiveGameCardPatch[];
  } | null;
  if (!res.ok || !json?.ok || !Array.isArray(json.games)) return [];
  return json.games.filter(
    (game) => game && typeof game.id === "string" && game.id.length > 0
  );
}
