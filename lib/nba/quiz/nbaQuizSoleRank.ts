/**
 * 「いちばん / 2 番目」用。表示キーが隣の順位と同じなら同率なので出さない。
 * rankIndex は 0=1位、1=2位。
 */
export function nbaQuizHasSoleDisplayRank<T>(
  rows: readonly T[],
  displayKey: (row: T) => string,
  rankIndex = 0
): boolean {
  if (rows.length <= rankIndex) return false;
  const key = displayKey(rows[rankIndex]!);
  if (rankIndex > 0 && displayKey(rows[rankIndex - 1]!) === key) return false;
  if (rankIndex + 1 < rows.length && displayKey(rows[rankIndex + 1]!) === key) {
    return false;
  }
  return true;
}
