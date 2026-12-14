/**
 * NBA Cup ノックアウトのユーザーランキング期間。
 * 対象は東部の試合日だけ（12/6–7・10 のレギュラーは含めない）。
 * スナップショット書き込みは Next の `writeNbaCupRankingSnapshots`（CF では書かない）。
 */
import { GAME_SCHEDULE_SEASON } from "@/lib/games/gameScheduleSeason";
import {
  NBA_CUP_KNOCKOUT_BY_SEASON,
  nbaCupKnockoutEtGameDates,
} from "@/lib/nba/nbaCupKnockoutPeriod";
import {
  addDaysToDateKey,
  rankingPeriodTodayKey,
} from "@/lib/rankings/rankingPeriodClock";

export const NBA_CUP_RANKING_PERIOD = "cup" as const;

/** スナップショット label。例: 2026-12-ko */
export function nbaCupRankingLabel(
  season: string = GAME_SCHEDULE_SEASON
): string {
  const cfg = NBA_CUP_KNOCKOUT_BY_SEASON[season];
  if (!cfg?.etStartDate) return `${season}-ko`;
  return `${cfg.etStartDate.slice(0, 7)}-ko`;
}

export function isNbaCupRankingLabel(label: string): boolean {
  return /^\d{4}-\d{2}-ko$/.test(label);
}

export function nbaCupKnockoutConfigForLabel(label: string): {
  season: string;
  etStartDate: string;
  etEndDate: string;
  etGameDates: readonly string[];
} | null {
  for (const [season, cfg] of Object.entries(NBA_CUP_KNOCKOUT_BY_SEASON)) {
    if (nbaCupRankingLabel(season) === label) {
      return { season, ...cfg };
    }
  }
  return null;
}

export function nbaCupRankingEtGameDatesForLabel(
  label: string
): readonly string[] {
  return (
    nbaCupKnockoutConfigForLabel(label)?.etGameDates ??
    nbaCupKnockoutEtGameDates()
  );
}

/**
 * CUP / Events を出す期間: 初戦の 8 日前〜最終戦の 21 日後（東部）。
 * 7 日前だけだと東部 11/27 0:00 まで隠れ、日本時間の 11/27 朝に出ない。
 * 2026-27 なら東部 11/26〜1/1（日本時間は 11/27 朝から）。
 */
export function isNbaCupRankingTabVisible(now: Date = new Date()): boolean {
  const dates = nbaCupKnockoutEtGameDates();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (!first || !last) return false;
  const today = rankingPeriodTodayKey(now);
  return today >= addDaysToDateKey(first, -8) && today <= addDaysToDateKey(last, 21);
}

/** スナップショットを書く期間（タブと同じ窓） */
export function shouldBuildNbaCupRanking(now: Date = new Date()): boolean {
  return isNbaCupRankingTabVisible(now);
}
