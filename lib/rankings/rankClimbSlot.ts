import { dateKeyJST, getYesterdayDateKeyJST } from "@/lib/rankings/rankSnapshotDate";

/**
 * 順位演出の区切り。16:00 JST の集計日。
 * 16時前は、直前の集計日（暦の前日）。
 */
export function rankClimbSlotKey(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  if (jst.getUTCHours() < 16) return getYesterdayDateKeyJST(now);
  return dateKeyJST(now);
}
