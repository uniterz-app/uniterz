/**
 * 共通 teams 一覧 API クライアント（Web / Native）。
 */

import { abortError, sharePublicRequest, waitForPublicRequest, withPublicTimeout } from "./sharedPublicRequest";
import type { League } from "@/lib/leagues";
import { reviveGameDocs } from "@/lib/games/gameDocJson";

export type FetchTeamsByLeagueParams = {
  league: League;
  apiBaseUrl?: string | null;
  signal?: AbortSignal;
};

const pending = new Map<string, Promise<Record<string, unknown>[]>>();

export async function fetchTeamsByLeagueShared(
  params: FetchTeamsByLeagueParams
): Promise<Record<string, unknown>[]> {
  const q = new URLSearchParams({ league: params.league });
  const base = (params.apiBaseUrl ?? "").replace(/\/$/, "");
  const url = `${base}/api/teams?${q.toString()}`;
  if (params.signal?.aborted) throw abortError();
  const request = sharePublicRequest(pending, url, () => withPublicTimeout(signal => loadTeams(url, signal)));
  return waitForPublicRequest(request, params.signal);
}

async function loadTeams(url: string, signal: AbortSignal) {
  const res = await fetch(url, { method: "GET", cache: "default", signal });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    teams?: Record<string, unknown>[];
    error?: string;
  } | null;
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error ?? `teams_http_${res.status}`);
  }
  return reviveGameDocs(json.teams ?? []);
}
