/**
 * GET /api/nba/quiz-career-kit — キャリアキット 1 本。BDL なし。
 */
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import {
  EMPTY_NBA_QUIZ_CAREER_KIT,
  type NbaQuizCareerKit,
} from "./nbaQuizCareerKit";
import type { NbaQuizCareerKitApiPayload } from "./nbaQuizCareerKitSnapshot";

function root(base: string | null | undefined): string {
  return (base ?? "").replace(/\/$/, "");
}

export async function fetchNbaQuizCareerKitSnapshot(options: {
  apiBaseUrl?: string | null;
  season?: string | null;
  signal?: AbortSignal;
}): Promise<NbaQuizCareerKit> {
  const season =
    (options.season ?? "").trim() || CURRENT_NBA_SEASON_KEY;
  const qs = new URLSearchParams({ season });
  const path = `/api/nba/quiz-career-kit?${qs}`;
  const base = root(options.apiBaseUrl);
  const url = base ? `${base}${path}` : path;
  const res = await fetch(url, {
    signal: options.signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return EMPTY_NBA_QUIZ_CAREER_KIT;
  const data = (await res.json()) as NbaQuizCareerKitApiPayload;
  if (!data?.ok) return EMPTY_NBA_QUIZ_CAREER_KIT;
  return {
    paths: Array.isArray(data.paths) ? data.paths : [],
    trails: Array.isArray(data.trails) ? data.trails : [],
    memberships: Array.isArray(data.memberships) ? data.memberships : [],
  };
}
