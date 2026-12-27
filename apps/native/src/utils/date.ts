export const TIMEZONE_JST = "Asia/Tokyo";

export { toDateKeyInTimeZone } from "../../../../lib/time/zonedTime";

export function getDayRangeInTimeZone(
  date: Date,
  _timeZone: string
): { start: Date; end: Date } {
  // native 初期版は端末ローカル基準で日付範囲を作る（JST端末運用を前提）
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}
