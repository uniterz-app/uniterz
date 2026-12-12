/**
 * NBA Cup ノックアウト／クリスマスのユーザーランキング期間。
 * Functions `functions/src/rankings/nbaCupPeriod.ts` と同期。
 */
import { nbaCupKnockoutEtGameDates } from "@/lib/nba/nbaCupKnockoutPeriod";
import {
  addDaysToDateKey,
  rankingPeriodTodayKey,
} from "@/lib/rankings/rankingPeriodClock";

/** 2026-27 ノックアウトの期間ラベル（スナップショット doc と一致） */
export const NBA_CUP_RANKING_LABEL_2026_27 = "2026-12-ko";

export function nbaCupRankingLabel(): string {
  return NBA_CUP_RANKING_LABEL_2026_27;
}

export function isNbaCupKnockoutEtDate(dateKey: string): boolean {
  return nbaCupKnockoutEtGameDates().includes(dateKey);
}

/** サイドメニュー EVENT / Cup タブの表示窓（初戦 −8 日〜最終戦 +21 日・東部暦） */
export function isNbaCupRankingTabVisible(now: Date = new Date()): boolean {
  const dates = nbaCupKnockoutEtGameDates();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (!first || !last) return false;
  const today = rankingPeriodTodayKey(now);
  return (
    today >= addDaysToDateKey(first, -8) && today <= addDaysToDateKey(last, 21)
  );
}

export function shouldBuildNbaCupRanking(now: Date = new Date()): boolean {
  return isNbaCupRankingTabVisible(now);
}

export const NBA_CHRISTMAS_ET_DATE_2026 = "2026-12-25";

export function isNbaChristmasEtDate(dateKey: string): boolean {
  return dateKey === NBA_CHRISTMAS_ET_DATE_2026;
}

/** クリスマス EVENT タブの表示窓（当日 −7 日〜 +14 日・東部暦） */
export function isNbaChristmasRankingTabVisible(
  now: Date = new Date()
): boolean {
  const today = rankingPeriodTodayKey(now);
  return (
    today >= addDaysToDateKey(NBA_CHRISTMAS_ET_DATE_2026, -7) &&
    today <= addDaysToDateKey(NBA_CHRISTMAS_ET_DATE_2026, 14)
  );
}

export function shouldBuildNbaChristmasRanking(now: Date = new Date()): boolean {
  return isNbaChristmasRankingTabVisible(now);
}

/** EVENT メニュー自体を出すか（Cup か Christmas のどちらか） */
export function isNbaEventRankingBoardVisible(now: Date = new Date()): boolean {
  return (
    isNbaCupRankingTabVisible(now) || isNbaChristmasRankingTabVisible(now)
  );
}

export function christmasRangeForNow(now: Date = new Date()): {
  period: "christmas";
  startKey: string;
  endKey: string;
  labelKey: string;
  dateKeys: readonly string[];
} {
  const todayKey = rankingPeriodTodayKey(now);
  const date = NBA_CHRISTMAS_ET_DATE_2026;
  const counted = date <= todayKey ? [date] : [];
  const endKey = date < todayKey ? date : todayKey;
  return {
    period: "christmas",
    startKey: date,
    endKey,
    labelKey: date,
    dateKeys: counted,
  };
}

export function cupRangeForNow(now: Date = new Date()): {
  period: "cup";
  startKey: string;
  endKey: string;
  labelKey: string;
  dateKeys: readonly string[];
} {
  const todayKey = rankingPeriodTodayKey(now);
  const etDates = nbaCupKnockoutEtGameDates();
  const counted = etDates.filter((d) => d <= todayKey);
  const first = etDates[0] ?? nbaCupRankingLabel();
  const last = etDates[etDates.length - 1] ?? first;
  const endKey = last < todayKey ? last : todayKey;
  return {
    period: "cup",
    startKey: first,
    endKey,
    labelKey: nbaCupRankingLabel(),
    dateKeys: counted,
  };
}

/** EVENT ボードで最初に選ぶ期間 */
export function defaultNbaEventRankingPeriod(
  now: Date = new Date()
): "cup" | "christmas" | null {
  if (isNbaCupRankingTabVisible(now)) return "cup";
  if (isNbaChristmasRankingTabVisible(now)) return "christmas";
  return null;
}
