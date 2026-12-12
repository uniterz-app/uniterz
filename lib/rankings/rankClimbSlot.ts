import { dateKeyJST, getYesterdayDateKeyJST } from "@/lib/rankings/rankSnapshotDate";

/** これ未満の順位変動では演出を出さない。着地が上位なら、変動が小さくても出す */
export const RANK_CLIMB_MIN_PLACES = 50;
export const RANK_CLIMB_TOP_PLACES = 20;

export function rankClimbShouldPlay(fromRank: number, toRank: number): boolean {
  if (toRank < 1 || fromRank === toRank) return false;
  if (Math.abs(fromRank - toRank) >= RANK_CLIMB_MIN_PLACES) return true;
  return toRank <= RANK_CLIMB_TOP_PLACES;
}

/**
 * 順位演出の区切り。16:00 JST の集計日。
 * 16時前は、直前の集計日（暦の前日）。
 */
export function rankClimbSlotKey(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  if (jst.getUTCHours() < 16) return getYesterdayDateKeyJST(now);
  return dateKeyJST(now);
}
