/**
 * リーグ表左レール幅。
 * 通常 iPhone（≥360）は従来どおり screenW×0.22。
 * Fold カバー等の極狭だけ上限をかけて本文を確保する。
 */
export function leagueStatsRailWidth(screenW: number): number {
  const raw = Math.round(screenW * 0.22);
  if (screenW < 360) return Math.min(raw, 64);
  return raw;
}
