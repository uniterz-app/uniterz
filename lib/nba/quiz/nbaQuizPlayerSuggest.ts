/**
 * クイズ用の選手名サジェスト（予測変換）。
 * 「検索」ではなく、入力先頭に続く名前を出す。
 */
import { formatNbaPlayerListName } from "@/lib/nba/formatNbaPlayerListName";
import { listNbaPlayerSearchIndex } from "@/lib/nba/nbaStatsSearch";
import type { NbaStatsSearchBundles, NbaStatsSearchHit } from "@/lib/nba/nbaStatsSearch";

function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

type Scored = { hit: NbaStatsSearchHit; score: number };

/**
 * 1 文字目から候補を出す。先頭一致を優先（L → L で始まる選手）。
 */
export function suggestNbaQuizPlayers(
  query: string,
  bundles: Pick<NbaStatsSearchBundles, "player" | "rosters"> | undefined,
  limit = 8
): NbaStatsSearchHit[] {
  const q = normalize(query);
  if (!q) return [];

  const index = listNbaPlayerSearchIndex(bundles?.player, bundles?.rosters);
  const scored: Scored[] = [];

  for (const hit of index) {
    const full = normalize(hit.matchText || hit.name);
    const display = normalize(hit.name);
    const parts = full.split(/\s+/).filter(Boolean);
    const first = parts[0] ?? "";
    const last = parts.length > 1 ? parts[parts.length - 1]! : "";

    let score = 0;
    if (full.startsWith(q) || display.startsWith(q)) score = 100;
    else if (first.startsWith(q)) score = 90;
    else if (last.startsWith(q)) score = 85;
    else if (parts.some((p) => p.startsWith(q))) score = 70;
    // 2 文字以上なら途中一致も弱く拾う（Cur → Curry）
    else if (q.length >= 2 && (full.includes(q) || display.includes(q))) score = 40;
    else continue;

    scored.push({
      hit: {
        ...hit,
        name: formatNbaPlayerListName(hit.matchText || hit.name, hit.id),
      },
      score,
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (a.hit.matchText || a.hit.name).localeCompare(b.hit.matchText || b.hit.name)
  );

  const seen = new Set<string>();
  const out: NbaStatsSearchHit[] = [];
  for (const row of scored) {
    if (seen.has(row.hit.id)) continue;
    seen.add(row.hit.id);
    out.push(row.hit);
    if (out.length >= limit) break;
  }
  return out;
}
