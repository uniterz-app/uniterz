/** 長期キャッシュは確定済みの試合詳細だけに使う。 */
export function gameDocFreshness(game: Record<string, unknown> | null, full: boolean) {
  const status = String(game?.status ?? "").trim().toLowerCase();
  if (status === "live" || status.includes("progress")) return 30;
  if (full && game?.final === true) return 86400;
  return 120;
}
