import { DECEMBER_2026_MONTH_KEY } from "./december2026Campaign";
import type { EventModalPrizeKind } from "../events/eventModalLayout";

/** 12月月間ランキングの現物。100人リストに出る位だけ。500位は一覧外 */
export function december2026MonthlyPrizeKindForRank(
  rank: number
): EventModalPrizeKind | null {
  if (rank === 1) return "mega-box";
  if (rank === 2) return "ballers";
  if (rank === 3 || rank === 100) return "packs";
  return null;
}

export function shouldShowDecember2026MonthlyRankingPrizes(opts: {
  period: string | null | undefined;
  monthKey: string | null | undefined;
  isDev?: boolean;
}): boolean {
  if (opts.period !== "monthly") return false;
  if (opts.isDev) return true;
  return opts.monthKey === DECEMBER_2026_MONTH_KEY;
}

export function december2026CupPrizeKindForRank(
  rank: number
): EventModalPrizeKind | null {
  if (rank === 1) return "tee";
  if (rank === 2) return "ballers";
  if (rank === 3) return "packs";
  return null;
}

export function december2026ChristmasPrizeKindForRank(
  rank: number
): EventModalPrizeKind | null {
  if (rank === 1) return "ballers";
  return null;
}
