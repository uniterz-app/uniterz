/**
 * クイズ用の選手名サジェスト（予測変換）。
 * 「検索」ではなく、入力先頭に続く名前を出す。
 * 英字 + カタカナ／ひらがな（公開かな辞書）。
 */
import { formatNbaPlayerListName } from "@/lib/nba/formatNbaPlayerListName";
import { hasKana, normalizeKanaName } from "@/lib/nba/ask/nbaAskKana";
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
 * 1 文字目から候補を出す。先頭一致を優先（L → L で始まる選手 / ル → ルカ…）。
 */
export function suggestNbaQuizPlayers(
  query: string,
  bundles: Pick<NbaStatsSearchBundles, "player" | "rosters"> | undefined,
  limit = 8,
  kanaByPlayerId?: ReadonlyMap<string, readonly string[]> | null
): NbaStatsSearchHit[] {
  const raw = query.trim();
  if (!raw) return [];

  const index = listNbaPlayerSearchIndex(bundles?.player, bundles?.rosters);
  const scored: Scored[] = [];
  const qKana = hasKana(raw) ? normalizeKanaName(raw) : "";
  const q = qKana ? "" : normalize(raw);

  for (const hit of index) {
    let score = 0;

    if (qKana) {
      const kanas = kanaByPlayerId?.get(hit.id) ?? [];
      for (const k of kanas) {
        const nk = normalizeKanaName(k);
        if (!nk) continue;
        if (nk === qKana) {
          score = Math.max(score, 100);
        } else if (nk.startsWith(qKana)) {
          score = Math.max(score, 90);
        } else if (qKana.length >= 2 && nk.includes(qKana)) {
          score = Math.max(score, 40);
        }
      }
      if (score === 0) continue;
    } else {
      const full = normalize(hit.matchText || hit.name);
      const display = normalize(hit.name);
      const parts = full.split(/\s+/).filter(Boolean);
      const first = parts[0] ?? "";
      const last = parts.length > 1 ? parts[parts.length - 1]! : "";

      if (full.startsWith(q) || display.startsWith(q)) score = 100;
      else if (first.startsWith(q)) score = 90;
      else if (last.startsWith(q)) score = 85;
      else if (parts.some((p) => p.startsWith(q))) score = 70;
      // 2 文字以上なら途中一致も弱く拾う（Cur → Curry）
      else if (q.length >= 2 && (full.includes(q) || display.includes(q)))
        score = 40;
      else continue;
    }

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
