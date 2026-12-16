/**
 * キャリアパス問題の型・照合 + 候補ブートストラップ。
 *
 * パス文字列の正はアプリ既存データだけ:
 * `nbaQuizCareerPathFromSeasons`（キャリア doc）+ 今のロスター末尾補正。
 * 手書きの移籍パスは持たない。
 *
 * 下の候補は「誰のキャリアを先に取るか」と日本語 aliases 用。
 */

export type NbaQuizCareerPathItem = {
  id: string;
  path: string;
  /** BDL player id（分かっているもの） */
  playerIds?: readonly string[];
  /** 氏名の表記ゆれ（検索ヒット名のフォールバック） */
  aliases: readonly string[];
  hints: readonly string[];
};

/** 移籍が多い選手を先に取得するための ID + 日本語 aliases（path は持たない） */
export type NbaQuizCareerPathCandidate = {
  id: string;
  playerIds: readonly string[];
  aliases: readonly string[];
};

export const NBA_QUIZ_CAREER_PATH_CANDIDATES: readonly NbaQuizCareerPathCandidate[] =
  [
    {
      id: "harden",
      playerIds: ["192"],
      aliases: [
        "james harden",
        "harden",
        "ジェイムス・ハーデン",
        "ジェームズ・ハーデン",
        "ハーデン",
      ],
    },
    {
      id: "lebron",
      playerIds: ["237"],
      aliases: [
        "lebron james",
        "lebron",
        "lbj",
        "レブロン・ジェームズ",
        "レブロン",
      ],
    },
    {
      id: "kd",
      playerIds: ["140"],
      aliases: [
        "kevin durant",
        "durant",
        "kd",
        "ケビン・ダラント",
        "ダラント",
      ],
    },
    {
      id: "kawhi",
      playerIds: ["274"],
      aliases: [
        "kawhi leonard",
        "kawhi",
        "leonard",
        "カワイ・レナード",
        "カワイ",
        "レナード",
      ],
    },
    {
      id: "kyrie",
      playerIds: ["228"],
      aliases: [
        "kyrie irving",
        "kyrie",
        "irving",
        "カイリー・アービング",
        "カイリー",
        "アービング",
      ],
    },
    {
      id: "pg13",
      playerIds: ["172"],
      aliases: [
        "paul george",
        "pg13",
        "ポール・ジョージ",
        "ポールジョージ",
      ],
    },
    {
      id: "ad",
      playerIds: ["117"],
      aliases: [
        "anthony davis",
        "davis",
        "ad",
        "アンソニー・デイビス",
        "デイビス",
      ],
    },
    {
      id: "lillard",
      playerIds: ["278"],
      aliases: [
        "damian lillard",
        "lillard",
        "dame",
        "デイミアン・リラード",
        "リラード",
      ],
    },
    {
      id: "butler",
      playerIds: ["79"],
      aliases: [
        "jimmy butler",
        "butler",
        "ジミー・バトラー",
        "バトラー",
      ],
    },
  ];

/** ライブ path に候補の日本語 aliases を足す */
export function nbaQuizEnrichCareerPathAliases(
  item: NbaQuizCareerPathItem
): NbaQuizCareerPathItem {
  const pid = String(item.playerIds?.[0] ?? "").trim();
  if (!pid) return item;
  const cand = NBA_QUIZ_CAREER_PATH_CANDIDATES.find((c) =>
    c.playerIds.some((id) => id === pid)
  );
  if (!cand) return item;
  const aliases = [...new Set([...item.aliases, ...cand.aliases])];
  return aliases.length === item.aliases.length
    ? item
    : { ...item, aliases };
}

/** 入力照合用に軽く正規化 */
export function nbaQuizNormalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[・･.\s_-]+/g, "")
    .replace(/[’']/g, "");
}

export function nbaQuizCareerPathMatches(
  item: NbaQuizCareerPathItem,
  raw: string
): boolean {
  const n = nbaQuizNormalizeAnswer(raw);
  if (!n) return false;
  return item.aliases.some((a) => {
    const alias = nbaQuizNormalizeAnswer(a);
    return alias === n || n.includes(alias) || alias.includes(n);
  });
}

export type NbaQuizPlayerHitLike = {
  id: string;
  name: string;
  matchText?: string;
};

/** STATS 検索ヒットがこのパス問題の正解か */
export function nbaQuizCareerPathMatchesHit(
  item: NbaQuizCareerPathItem,
  hit: NbaQuizPlayerHitLike
): boolean {
  if (item.playerIds?.some((id) => id === hit.id)) return true;
  const texts = [hit.name, hit.matchText].filter(
    (t): t is string => typeof t === "string" && t.trim().length > 0
  );
  return texts.some((t) => nbaQuizCareerPathMatches(item, t));
}
