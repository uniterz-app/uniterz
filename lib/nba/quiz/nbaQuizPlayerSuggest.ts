/**
 * クイズ用の選手名サジェスト（予測変換）。
 * 「検索」ではなく、入力先頭に続く名前を出す。
 * 英字（SGA / WEMBY 含む）+ カタカナ／ひらがな（公開かな辞書 + EXTRA）。
 */
import {
  formatNbaPlayerListName,
  nbaPlayerListAliasTokens,
} from "@/lib/nba/formatNbaPlayerListName";
import { hasKana, normalizeKanaName } from "@/lib/nba/ask/nbaAskKana";
import { NBA_PLAYER_KANA_EXTRA } from "@/lib/nba/ask/nbaPlayerKanaExtra";
import { listNbaPlayerSearchIndex } from "@/lib/nba/nbaStatsSearch";
import type {
  NbaStatsSearchBundles,
  NbaStatsSearchHit,
} from "@/lib/nba/nbaStatsSearch";

function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

type Scored = { hit: NbaStatsSearchHit; score: number };

function kanaListForHit(
  hit: NbaStatsSearchHit,
  kanaByPlayerId?: ReadonlyMap<string, readonly string[]> | null
): string[] {
  const fromApi = kanaByPlayerId?.get(hit.id) ?? [];
  const full = (hit.matchText || "").trim();
  const extra = full ? NBA_PLAYER_KANA_EXTRA[full] ?? [] : [];
  return [
    ...new Set(
      [...fromApi, ...extra]
        .map((k) => normalizeKanaName(k))
        .filter((k) => k.length >= 1)
    ),
  ];
}

/**
 * 1 文字目から候補を出す。先頭一致を優先（L → L で始まる選手 / ル → ルカ…）。
 * 略称表示の選手は「シェイ」「ニキール」「sga」「naw」でも出る。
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
    const fullName = hit.matchText || hit.name;

    if (qKana) {
      for (const nk of kanaListForHit(hit, kanaByPlayerId)) {
        if (!nk) continue;
        if (nk === qKana) score = Math.max(score, 100);
        else if (nk.startsWith(qKana)) score = Math.max(score, 90);
        else if (qKana.length >= 2 && nk.includes(qKana))
          score = Math.max(score, 40);
      }
      if (score === 0) continue;
    } else {
      const full = normalize(fullName);
      const display = normalize(hit.name);
      const aliases = nbaPlayerListAliasTokens(fullName, hit.id).map(normalize);
      const parts = full.split(/\s+/).filter(Boolean);
      const first = parts[0] ?? "";
      const last = parts.length > 1 ? parts[parts.length - 1]! : "";

      if (
        full.startsWith(q) ||
        display.startsWith(q) ||
        aliases.some((a) => a === q || a.startsWith(q))
      ) {
        score = 100;
      } else if (first.startsWith(q)) score = 90;
      else if (last.startsWith(q)) score = 85;
      else if (parts.some((p) => p.startsWith(q))) score = 70;
      else if (q.length >= 2 && (full.includes(q) || display.includes(q)))
        score = 40;
      else continue;
    }

    scored.push({
      hit: {
        ...hit,
        name: formatNbaPlayerListName(fullName, hit.id),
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
