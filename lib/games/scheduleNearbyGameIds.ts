/** 表示日の全試合を優先。30件の取得枠の余りで前後の試合日を交互に先読みする。 */
export function scheduleNearbyGameIds(
  days: ReadonlyMap<string, readonly string[]>,
  keys: readonly string[],
  selected: string
): string[] {
  const index = keys.indexOf(selected);
  if (index < 0) return [];
  const next = days.get(keys[index + 1] ?? "") ?? [];
  const prev = days.get(keys[index - 1] ?? "") ?? [];
  const available = 30 - (days.get(selected)?.length ?? 0);
  const ids: string[] = [];
  for (let i = 0; ids.length < available && i < Math.max(next.length, prev.length); i++) {
    if (next[i]) ids.push(next[i]!);
    if (prev[i] && ids.length < available) ids.push(prev[i]!);
  }
  return ids;
}
