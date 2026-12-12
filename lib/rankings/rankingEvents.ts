/**
 * ランキングの EVENT 枝。Season / Weekly / Monthly とは別。
 * タブ名はイベント名（日付ではない）。
 */
import { DECEMBER_2026_CHRISTMAS_ET_DATE } from "@/lib/campaigns/december2026Campaign";
import { rawColor } from "@/lib/theme/rawColor";
import { nbaCupKnockoutEtGameDates } from "@/lib/nba/nbaCupKnockoutPeriod";
import {
  isNbaCupRankingTabVisible,
  nbaCupRankingLabel,
} from "@/lib/rankings/nbaCupRankingPeriod";
import {
  addDaysToDateKey,
  rankingPeriodTodayKey,
} from "@/lib/rankings/rankingPeriodClock";

export type RankingEventId = "nba-cup-knockout" | "christmas" | "rival-week";

/** Events タブ（Pick Up シアン / PRO LEAGUE 紫と並べるゴールド） */
export const RANKING_EVENTS_TAB_THEME = {
  accent: rawColor("#F6C344"),
  inactiveText: rawColor("#F6C344"),
  activeText: rawColor("#0A0612"),
  activeShadow: "0 0 10px rgba(246,195,68,0.55), 0 0 22px rgba(246,195,68,0.28)",
  inactiveBorder: rawColor("#F6C344"),
};

/** period_ranking_snapshots の period。rival-week はまだ集計なし */
export type RankingEventPeriod = "cup" | "christmas";

export type RankingEventDef = {
  id: RankingEventId;
  period: RankingEventPeriod | null;
  snapshotLabel: string | null;
  tabLabel: string;
  etGameDates: readonly string[];
};

export const RANKING_EVENTS: readonly RankingEventDef[] = [
  {
    id: "nba-cup-knockout",
    period: "cup",
    snapshotLabel: nbaCupRankingLabel(),
    tabLabel: "NBA CUP",
    etGameDates: nbaCupKnockoutEtGameDates(),
  },
  {
    id: "christmas",
    period: "christmas",
    snapshotLabel: DECEMBER_2026_CHRISTMAS_ET_DATE,
    tabLabel: "CHRISTMAS",
    etGameDates: [DECEMBER_2026_CHRISTMAS_ET_DATE],
  },
  {
    id: "rival-week",
    period: null,
    snapshotLabel: null,
    tabLabel: "RIVAL WEEK",
    etGameDates: [],
  },
];

export function isRankingEventPeriod(
  v: string | null | undefined
): v is RankingEventPeriod {
  return v === "cup" || v === "christmas";
}

export function rankingEventById(id: RankingEventId): RankingEventDef {
  return RANKING_EVENTS.find((e) => e.id === id) ?? RANKING_EVENTS[0]!;
}

export function rankingEventByPeriod(
  period: string
): RankingEventDef | null {
  return RANKING_EVENTS.find((e) => e.period === period) ?? null;
}

export function rankingPeriodForEvent(
  id: RankingEventId
): RankingEventPeriod | null {
  return rankingEventById(id).period;
}

function eventWindowVisible(
  dates: readonly string[],
  now: Date,
  beforeDays: number,
  afterDays: number
): boolean {
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (!first || !last) return false;
  const today = rankingPeriodTodayKey(now);
  return (
    today >= addDaysToDateKey(first, -beforeDays) &&
    today <= addDaysToDateKey(last, afterDays)
  );
}

export function isRankingEventVisible(
  id: RankingEventId,
  now: Date = new Date()
): boolean {
  if (id === "nba-cup-knockout") return isNbaCupRankingTabVisible(now);
  if (id === "christmas") {
    return eventWindowVisible(
      rankingEventById("christmas").etGameDates,
      now,
      7,
      14
    );
  }
  return false;
}

/** サイドメニュー / 区分タブに Events を出す */
export function isRankingEventsBoardVisible(now: Date = new Date()): boolean {
  return (
    isRankingEventVisible("nba-cup-knockout", now) ||
    isRankingEventVisible("christmas", now)
  );
}

export function rankingEventEtGameDates(
  period: RankingEventPeriod,
  _label?: string
): readonly string[] {
  return rankingEventByPeriod(period)?.etGameDates ?? [];
}

export function rankingEventSnapshotLabel(
  period: RankingEventPeriod
): string {
  return rankingEventByPeriod(period)?.snapshotLabel ?? period;
}

export function rankingEventTabLabel(period: RankingEventPeriod): string {
  return rankingEventByPeriod(period)?.tabLabel ?? period.toUpperCase();
}

export function defaultRankingEventId(now: Date = new Date()): RankingEventId {
  if (isRankingEventVisible("nba-cup-knockout", now)) return "nba-cup-knockout";
  if (isRankingEventVisible("christmas", now)) return "christmas";
  return "nba-cup-knockout";
}
