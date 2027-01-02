/**
 * 終わった試合の「PRO PICK の答え合わせ」。無料にも返すので、確定していない試合では必ず null にする。
 * 載せるのは答え合わせに使う数字だけ（理由・内訳・ほかの得点王候補は Pro のまま）。
 */
import { normalizeNbaLeadingScorers, type NbaLeadingScorer } from "@/lib/nba/topScorer";
import {
  sanitizePredictKitRecord,
  sanitizeProInsightPredictKit,
  type ProInsightPredictKitRecord,
} from "./predictKitTypes";

/** `games/{id}` から答え合わせに読む項目 */
export const PRO_PICK_REVIEW_GAME_FIELDS = ["league", "status", "final", "homeScore", "awayScore", "leadingScorers"] as const;

export type ProPickReview = {
  favoredTeamId: string;
  winPct: number;
  score: { home: number; away: number };
  scorer: { playerId: string; teamId: string; name: string } | null;
  result: { home: number; away: number };
  /** 実際の最多得点（同点は全員）。未取得なら空 */
  leaders: NbaLeadingScorer[];
  record: ProInsightPredictKitRecord | null;
};

/** 確定した試合の点。確定前・点が無いときは null */
export function finishedNbaScore(game: Record<string, unknown> | null | undefined): { home: number; away: number } | null {
  if (!game || String(game.league ?? "").toLowerCase() !== "nba") return null;
  if (game.status !== "final" && game.final !== true) return null;
  const home = Number(game.homeScore);
  const away = Number(game.awayScore);
  return home > 0 && away > 0 && home !== away ? { home, away } : null;
}

export function buildProPickReview(game: Record<string, unknown> | null | undefined, rawKit: unknown): ProPickReview | null {
  const result = finishedNbaScore(game);
  const kit = result ? sanitizeProInsightPredictKit(rawKit) : null;
  if (!result || !kit) return null;
  const top = kit.scorers?.[0];
  return {
    favoredTeamId: kit.favoredTeamId,
    winPct: kit.winPct,
    score: { home: kit.score.home, away: kit.score.away },
    scorer: top ? { playerId: top.playerId, teamId: top.teamId, name: top.name } : null,
    result,
    leaders: normalizeNbaLeadingScorers(game?.leadingScorers),
    record: kit.record ?? null,
  };
}

const pair = (raw: unknown) => {
  const s = raw as { home?: unknown; away?: unknown } | null | undefined;
  return typeof s?.home === "number" && typeof s.away === "number" ? { home: s.home, away: s.away } : null;
};

/** API の応答を表示できる形か確かめる */
export function sanitizeProPickReview(raw: unknown): ProPickReview | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const score = pair(r.score);
  const result = pair(r.result);
  if (!score || !result || typeof r.favoredTeamId !== "string" || typeof r.winPct !== "number") return null;
  const s = r.scorer as Record<string, unknown> | null | undefined;
  return {
    favoredTeamId: r.favoredTeamId,
    winPct: r.winPct,
    score,
    scorer:
      s && typeof s.playerId === "string" && typeof s.teamId === "string" && typeof s.name === "string"
        ? { playerId: s.playerId, teamId: s.teamId, name: s.name }
        : null,
    result,
    leaders: normalizeNbaLeadingScorers(r.leaders),
    record: sanitizePredictKitRecord(r.record),
  };
}

/** 予想スコアのずれ（両チームの点の差を足したもの） */
export function scoreGap(pick: { home: number; away: number }, result: { home: number; away: number }): number {
  return Math.abs(pick.home - result.home) + Math.abs(pick.away - result.away);
}
