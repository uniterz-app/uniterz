/**
 * PRO PICK とみんなの予想が割れた試合の判定。画面の印と、今季の成績（割れた試合の的中）で同じ決まりを使う。
 * みんなの側は公開の集計から分かるので、試合前に「割れている」と無料の人へ伝えると PRO PICK の側も分かってしまう。
 * そのため、確定前の PRO PICK は Pro にだけ返す（`proPickSidesFor`）。
 */
import { readLiveMarketCounts } from "@/lib/predict/liveGameMarket";
import { finishedNbaScore } from "@/lib/nba/insights/predictKit/proPickReview";

/** これより予想が少ない試合は、みんなの側を決めない */
export const PRO_PICK_SPLIT_MIN_PICKS = 20;

export type CrowdSide = { side: "home" | "away"; pct: number };

/** みんなの多数派。予想が少ない・四捨五入で 50% の試合は null */
export function crowdSideFromPct(homePct: number, total: number | null | undefined): CrowdSide | null {
  if (!Number.isFinite(homePct) || total == null || total < PRO_PICK_SPLIT_MIN_PICKS) return null;
  const side = homePct >= 50 ? "home" : "away";
  const pct = Math.round(side === "home" ? homePct : 100 - homePct);
  return pct > 50 ? { side, pct } : null;
}

export function crowdSideOfGame(game: Record<string, unknown> | null | undefined): CrowdSide | null {
  const counts = readLiveMarketCounts(game);
  const total = counts.home + counts.away;
  return total > 0 ? crowdSideFromPct((counts.home / total) * 100, total) : null;
}

export type ProPickSide = { favoredTeamId: string; winPct: number };
export type ProPickSideEntry = ProPickSide & { gameId: string; final: boolean };

/** 勝つ確率ちょうど 50% は公式の成績でも数えないので、割れたことにもしない */
export function isProPickSplit(pick: ProPickSide, crowd: CrowdSide | null, homeTeamId: string, awayTeamId: string): boolean {
  if (!crowd || pick.winPct === 50) return false;
  if (pick.favoredTeamId !== homeTeamId && pick.favoredTeamId !== awayTeamId) return false;
  return pick.favoredTeamId !== (crowd.side === "home" ? homeTeamId : awayTeamId);
}

export const PRO_PICK_SIDE_GAME_FIELDS = ["league", "status", "final", "homeScore", "awayScore"] as const;
export const PRO_PICK_SIDES_MAX_GAMES = 20;

export function toProPickSideEntry(
  gameId: string,
  game: Record<string, unknown> | null | undefined,
  kit: { favoredTeamId?: unknown; winPct?: unknown } | null | undefined
): ProPickSideEntry | null {
  if (String(game?.league ?? "").toLowerCase() !== "nba") return null;
  if (typeof kit?.favoredTeamId !== "string" || typeof kit.winPct !== "number") return null;
  return { gameId, favoredTeamId: kit.favoredTeamId, winPct: kit.winPct, final: finishedNbaScore(game) != null };
}

/** 無料に返すのは確定した試合だけ。返さなかった試合があることも伝えない */
export function proPickSidesFor(entries: readonly ProPickSideEntry[], isPro: boolean): Record<string, ProPickSide> {
  return Object.fromEntries(
    entries.filter((e) => isPro || e.final).map((e) => [e.gameId, { favoredTeamId: e.favoredTeamId, winPct: e.winPct }])
  );
}

export function sanitizeProPickSides(raw: unknown): Record<string, ProPickSide> {
  const out: Record<string, ProPickSide> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const s = v as { favoredTeamId?: unknown; winPct?: unknown } | null;
    if (typeof s?.favoredTeamId === "string" && typeof s.winPct === "number") {
      out[id] = { favoredTeamId: s.favoredTeamId, winPct: s.winPct };
    }
  }
  return out;
}
