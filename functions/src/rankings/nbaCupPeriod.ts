/**
 * NBA Cup ノックアウトのユーザーランキング期間。
 * Next `lib/rankings/nbaCupRankingPeriod.ts` + `lib/nba/nbaCupKnockoutPeriod.ts` と同期。
 */
import { addDaysToDateKey, dateKeyET } from "./nbaPeriod";

/** 2026-27 ノックアウト試合日（東部）。間のレギュラー日は含めない */
export const NBA_CUP_KNOCKOUT_ET_GAME_DATES_2026_27 = [
  "2026-12-04",
  "2026-12-05",
  "2026-12-08",
  "2026-12-09",
  "2026-12-11",
] as const;

export const NBA_CUP_RANKING_LABEL_2026_27 = "2026-12-ko";

export function nbaCupRankingLabel(): string {
  return NBA_CUP_RANKING_LABEL_2026_27;
}

export function nbaCupKnockoutEtGameDates(): readonly string[] {
  return NBA_CUP_KNOCKOUT_ET_GAME_DATES_2026_27;
}

export function isNbaCupKnockoutEtDate(dateKey: string): boolean {
  return (NBA_CUP_KNOCKOUT_ET_GAME_DATES_2026_27 as readonly string[]).includes(
    dateKey
  );
}

export function isNbaCupRankingTabVisible(now: Date = new Date()): boolean {
  const dates = nbaCupKnockoutEtGameDates();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (!first || !last) return false;
  const today = dateKeyET(now);
  return today >= addDaysToDateKey(first, -8) && today <= addDaysToDateKey(last, 21);
}

export function shouldBuildNbaCupRanking(now: Date = new Date()): boolean {
  return isNbaCupRankingTabVisible(now);
}

export const NBA_CHRISTMAS_ET_DATE_2026 = "2026-12-25";

export function isNbaChristmasEtDate(dateKey: string): boolean {
  return dateKey === NBA_CHRISTMAS_ET_DATE_2026;
}

export function shouldBuildNbaChristmasRanking(now: Date = new Date()): boolean {
  const today = dateKeyET(now);
  return (
    today >= addDaysToDateKey(NBA_CHRISTMAS_ET_DATE_2026, -7) &&
    today <= addDaysToDateKey(NBA_CHRISTMAS_ET_DATE_2026, 14)
  );
}

export function christmasRangeForNow(now: Date = new Date()): {
  period: "christmas";
  startKey: string;
  endKey: string;
  labelKey: string;
  dateKeys: readonly string[];
} {
  const todayKey = dateKeyET(now);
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
  const todayKey = dateKeyET(now);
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
