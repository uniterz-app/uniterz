/**
 * NBA ランキング期間: Season（累計）/ Weekly（月曜始まり ET）/ Monthly（暦月 ET）
 * / Cup（ノックアウト試合日のみ・疎な日付）
 * 期間時計は全員共通 America/New_York（US Eastern、DST あり）。
 * functions/src/rankings/nbaPeriod.ts と定義を同期すること。
 */

import {
  addDaysToDateKey,
  rankingPeriodMonthLabel,
  rankingPeriodTodayKey,
  rankingPeriodWeekStartKey,
} from "@/lib/rankings/rankingPeriodClock";
import {
  dateKeyJST,
  subtractDaysFromDateKeyJST,
} from "@/lib/rankings/rankSnapshotDate";
import { nbaSeasonKeyFromDateJST } from "@/lib/rankings/nbaSeason";
import { resolveLocalizedLang } from "@/lib/i18n/localize";
import { TIMEZONE_ET, zonedTimeToUtcMs } from "@/lib/time/zonedTime";
import {
  isNbaCupRankingLabel,
  nbaCupRankingEtGameDatesForLabel,
  nbaCupRankingLabel,
} from "@/lib/rankings/nbaCupRankingPeriod";
import {
  isRankingEventPeriod,
  rankingEventEtGameDates,
  rankingEventSnapshotLabel,
  rankingEventTabLabel,
} from "@/lib/rankings/rankingEvents";

export type RankingPeriod =
  | "season"
  | "weekly"
  | "monthly"
  | "cup"
  | "christmas";

export const RANKING_PERIODS: readonly RankingPeriod[] = [
  "season",
  "weekly",
  "monthly",
  "cup",
  "christmas",
] as const;

export function isRankingPeriod(
  v: string | null | undefined
): v is RankingPeriod {
  return (
    v === "season" ||
    v === "weekly" ||
    v === "monthly" ||
    v === "cup" ||
    v === "christmas"
  );
}

export type RankingPeriodRange = {
  period: Exclude<RankingPeriod, "season">;
  startKey: string;
  endKey: string;
  /** 期間の識別子（weekly: 週初め月曜 / monthly: YYYY-MM / cup: YYYY-MM-ko） */
  labelKey: string;
  /** cup のみ。間のレギュラー日を集計から外す */
  dateKeys?: readonly string[];
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** 今週の開始日（Eastern 直近の月曜・当日が月曜なら当日） */
export function resolveRankingWeekStartDateKey(
  now: Date = new Date()
): string {
  return rankingPeriodWeekStartKey(now);
}

/** 今週（月曜始まり ET）の日付範囲 */
export function resolveWeeklyRankingRange(
  now: Date = new Date()
): RankingPeriodRange {
  const startKey = resolveRankingWeekStartDateKey(now);
  const endKey = rankingPeriodTodayKey(now);
  return {
    period: "weekly",
    startKey,
    endKey,
    labelKey: startKey,
  };
}

/** 今月（Eastern 暦月）の日付範囲 */
export function resolveMonthlyRankingRange(
  now: Date = new Date()
): RankingPeriodRange {
  const endKey = rankingPeriodTodayKey(now);
  const labelKey = rankingPeriodMonthLabel(now);
  const [y, m] = labelKey.split("-").map(Number);
  const startKey = `${y}-${pad2(m)}-01`;
  return {
    period: "monthly",
    startKey,
    endKey,
    labelKey,
  };
}

export function resolveCupRankingRange(now: Date = new Date()): RankingPeriodRange {
  return resolveRankingPeriodRangeForLabel("cup", nbaCupRankingLabel(), now);
}

export function resolveRankingPeriodRange(
  period: Exclude<RankingPeriod, "season">,
  now: Date = new Date()
): RankingPeriodRange {
  if (period === "weekly") return resolveWeeklyRankingRange(now);
  if (isRankingEventPeriod(period)) {
    return resolveRankingPeriodRangeForLabel(
      period,
      rankingEventSnapshotLabel(period),
      now
    );
  }
  return resolveMonthlyRankingRange(now);
}

/** 現在期間の labelKey（weekly: 今週月曜 / monthly: 今月 YYYY-MM） */
export function currentRankingPeriodLabel(
  period: Exclude<RankingPeriod, "season">,
  now: Date = new Date()
): string {
  return resolveRankingPeriodRange(period, now).labelKey;
}

/** 1 つ前の期間 labelKey（weekly: 7 日前の月曜 / monthly: 前月 YYYY-MM / cup: なし＝同じ label） */
export function previousRankingPeriodLabel(
  period: Exclude<RankingPeriod, "season">,
  label: string
): string {
  if (isRankingEventPeriod(period)) return label;
  if (period === "weekly") return addDaysToDateKey(label, -7);
  const [y, m] = label.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  return `${prev.getUTCFullYear()}-${pad2(prev.getUTCMonth() + 1)}`;
}

/**
 * 期間のフル終端（今日で切らない）。
 * weekly: 月曜+6 / monthly: 月末。
 */
export function rankingPeriodFullEndKey(
  period: Exclude<RankingPeriod, "season">,
  label: string
): string {
  if (isRankingEventPeriod(period)) {
    const dates =
      period === "cup"
        ? nbaCupRankingEtGameDatesForLabel(label)
        : rankingEventEtGameDates(period, label);
    return dates[dates.length - 1] ?? label;
  }
  if (period === "weekly") return addDaysToDateKey(label, 6);
  const [y, m] = label.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${pad2(m)}-${pad2(lastDay)}`;
}

/** labelKey の形式チェック（weekly: YYYY-MM-DD / monthly: YYYY-MM / cup: YYYY-MM-ko） */
export function isValidPeriodLabel(
  period: Exclude<RankingPeriod, "season">,
  label: string
): boolean {
  if (period === "cup") return isNbaCupRankingLabel(label);
  if (period === "christmas") return /^\d{4}-\d{2}-\d{2}$/.test(label);
  return period === "weekly"
    ? /^\d{4}-\d{2}-\d{2}$/.test(label)
    : /^\d{4}-\d{2}$/.test(label);
}

/**
 * 過去も含む任意の labelKey から日付範囲を復元する。
 * endKey は「期間終端」と「今日（ET）」の早い方。
 */
export function resolveRankingPeriodRangeForLabel(
  period: Exclude<RankingPeriod, "season">,
  label: string,
  now: Date = new Date()
): RankingPeriodRange {
  const todayKey = rankingPeriodTodayKey(now);
  if (isRankingEventPeriod(period)) {
    const etDates =
      period === "cup"
        ? nbaCupRankingEtGameDatesForLabel(label)
        : rankingEventEtGameDates(period, label);
    const counted = etDates.filter((d) => d <= todayKey);
    const first = etDates[0] ?? label;
    const last = etDates[etDates.length - 1] ?? first;
    const endKey = last < todayKey ? last : todayKey;
    return {
      period,
      startKey: first,
      endKey,
      labelKey: label,
      dateKeys: counted,
    };
  }
  if (period === "weekly") {
    const startKey = label;
    const fullEnd = addDaysToDateKey(startKey, 6);
    return {
      period,
      startKey,
      endKey: fullEnd < todayKey ? fullEnd : todayKey,
      labelKey: label,
    };
  }
  const [y, m] = label.split("-").map(Number);
  const startKey = `${y}-${pad2(m)}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fullEnd = `${y}-${pad2(m)}-${pad2(lastDay)}`;
  return {
    period,
    startKey,
    endKey: fullEnd < todayKey ? fullEnd : todayKey,
    labelKey: label,
  };
}

/** 集計する日付。cup は疎、ほかは start〜end 連続 */
export function rankingPeriodCountedDateKeys(
  range: RankingPeriodRange
): string[] {
  if (range.dateKeys && range.dateKeys.length > 0) {
    return range.dateKeys.filter((d) => d >= range.startKey && d <= range.endKey);
  }
  return enumerateDateKeysInclusive(range.startKey, range.endKey);
}

/** 期間内の最小投稿数（一覧参加） */
export function periodMinPosts(
  period: Exclude<RankingPeriod, "season">
): number {
  if (isRankingEventPeriod(period) || period === "weekly") return 1;
  return 10;
}

const MONTHLY_MIN_POSTS_PICKUP_RATE = 0.65;

/**
 * 月間の一覧参加の最小投稿数。月初・開幕直後に誰も 10 に届かず空になるのを防ぐため、
 * 開始済みピックアップ数 × 65%（切り上げ）まで下げる。上限は periodMinPosts("monthly")。
 * Functions `functions/src/rankings/nbaPeriod.ts` の同名関数と同期。
 */
export function monthlyMinPostsFromStartedPickups(
  startedPickupCount: number
): number {
  const cap = periodMinPosts("monthly");
  if (!Number.isFinite(startedPickupCount) || startedPickupCount <= 0) return cap;
  return Math.min(
    cap,
    Math.max(1, Math.ceil(startedPickupCount * MONTHLY_MIN_POSTS_PICKUP_RATE))
  );
}

/**
 * 勝率タブの最低投稿（固定値フォールバック。PRO LEAGUE と pickup 0 試合時）。
 * standard は週間・月間とも実装側で pickup 65% に差し替える（パターン B）。
 */
export function periodWinRateMinPosts(
  period: Exclude<RankingPeriod, "season">
): number {
  if (isRankingEventPeriod(period)) return 1;
  return period === "weekly" ? 3 : 10;
}

/** 週間・月間の勝率は pickup 参加率ガードを使う。cup は 7 試合なので使わない */
export function periodWinRateUsesPickupParticipation(
  period: Exclude<RankingPeriod, "season">
): boolean {
  return !isRankingEventPeriod(period);
}

/** start〜end の dateKey を列挙（両端含む） */
export function enumerateDateKeysInclusive(
  startKey: string,
  endKey: string
): string[] {
  if (startKey > endKey) return [];
  const out: string[] = [];
  let cur = startKey;
  let guard = 0;
  while (cur <= endKey && guard < 400) {
    out.push(cur);
    if (cur === endKey) break;
    cur = addDaysToDateKey(cur, 1);
    guard += 1;
  }
  return out;
}

/** NBA シーズン開始日（10/1・Eastern 暦のラベル） */
export function nbaSeasonCalendarStartKey(seasonKey: string): string {
  const startYear = Number.parseInt(seasonKey.slice(0, 4), 10);
  if (!Number.isFinite(startYear)) return `${seasonKey}-10-01`;
  return `${startYear}-10-01`;
}

/**
 * プロフィール / ランキング用 — 現シーズン内の選択可能ラベル（新しい順）。
 * weekly: 週初め月曜 / monthly: YYYY-MM
 */
export function listRankingPeriodLabels(
  period: Exclude<RankingPeriod, "season">,
  opts?: { seasonKey?: string; now?: Date; limit?: number }
): string[] {
  const now = opts?.now ?? new Date();
  const seasonKey = opts?.seasonKey ?? nbaSeasonKeyFromDateJST(now);
  const limit = opts?.limit ?? 52;
  const current = currentRankingPeriodLabel(period, now);
  const labels: string[] = [];

  if (isRankingEventPeriod(period)) {
    const label =
      period === "cup"
        ? nbaCupRankingLabel(seasonKey)
        : rankingEventSnapshotLabel(period);
    return [label].filter((l) => l <= current);
  }

  if (period === "monthly") {
    const startYear = Number.parseInt(seasonKey.slice(0, 4), 10);
    let y = startYear;
    let m = 10;
    const [cy, cm] = current.split("-").map(Number);
    while (y < cy || (y === cy && m <= cm)) {
      labels.push(`${y}-${pad2(m)}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      if (labels.length > limit + 4) break;
    }
  } else {
    const seasonStart = nbaSeasonCalendarStartKey(seasonKey);
    const [sy, sm, sd] = seasonStart.split("-").map(Number);
    const seasonNoonMs = zonedTimeToUtcMs({
      year: sy,
      month: sm,
      day: sd,
      hour: 12,
      timeZone: TIMEZONE_ET,
    });
    let weekStart = resolveRankingWeekStartDateKey(new Date(seasonNoonMs));
    if (weekStart < seasonStart) {
      weekStart = addDaysToDateKey(weekStart, 7);
    }
    while (weekStart <= current && labels.length < limit + 4) {
      labels.push(weekStart);
      weekStart = addDaysToDateKey(weekStart, 7);
    }
  }

  const uniq = [...new Set(labels)].filter((l) => l <= current);
  uniq.sort((a, b) => (a < b ? 1 : -1));
  return uniq.slice(0, limit);
}

function weekEndLabelFromStart(startKey: string): string {
  return addDaysToDateKey(startKey, 6);
}

/** プロフィールカード用の期間表示（週次 / 月次） */
export function formatRankingPeriodDisplay(
  period: Exclude<RankingPeriod, "season">,
  label: string,
  language: string | null | undefined
): string {
  const lang = resolveLocalizedLang(language);
  if (isRankingEventPeriod(period)) {
    return rankingEventTabLabel(period);
  }
  if (period === "weekly") {
    const [, m1, d1] = label.split("-");
    const [, m2, d2] = weekEndLabelFromStart(label).split("-");
    return `${Number(m1)}/${Number(d1)} – ${Number(m2)}/${Number(d2)}`;
  }
  const [y, m] = label.split("-").map(Number);
  if (lang !== "ja") {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    return `${months[m - 1]} ${y}`;
  }
  return `${y}年${m}月`;
}

export { subtractDaysFromDateKeyJST, dateKeyJST, addDaysToDateKey };
