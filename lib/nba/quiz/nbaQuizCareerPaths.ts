/**
 * キャリアパス入力問題の型 + 手書きフォールバック。
 * 本番の正は `nbaQuizCareerPathFromSeasons`（キャリア doc 自動生成）。
 * `pool.careerPaths` が空のときだけこのシードを使う。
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

export const NBA_QUIZ_CAREER_PATHS: readonly NbaQuizCareerPathItem[] = [
  {
    id: "harden",
    path: "OKC → HOU → BKN → PHI → LAC",
    playerIds: ["192"],
    aliases: [
      "james harden",
      "harden",
      "ジェイムス・ハーデン",
      "ジェームズ・ハーデン",
      "ハーデン",
    ],
    hints: ["ガード", "ヒゲがトレードマーク", "MVP 経験あり"],
  },
  {
    id: "lebron",
    path: "CLE → MIA → CLE → LAL",
    playerIds: ["237"],
    aliases: [
      "lebron james",
      "lebron",
      "lbj",
      "レブロン・ジェームズ",
      "レブロン",
    ],
    hints: ["フォワード", "通算得点歴代1位級", "キング"],
  },
  {
    id: "kd",
    path: "SEA/OKC → GSW → BKN → PHX",
    playerIds: ["140"],
    aliases: [
      "kevin durant",
      "durant",
      "kd",
      "\u30b1\u30d3\u30f3\u30fb\u30c0\u30e9\u30f3\u30c8",
      "\u30c0\u30e9\u30f3\u30c8",
    ],
    hints: ["フォワード", "身長 208cm 級の得点屋", "KD"],
  },
  {
    id: "cp3",
    path: "NOP → LAC → HOU → OKC → PHX → GSW → SAS",
    aliases: [
      "chris paul",
      "cp3",
      "クリス・ポール",
      "クリスポール",
    ],
    hints: ["ポイントガード", "背番号 3 で知られる", "CP3"],
  },
  {
    id: "kawhi",
    path: "SAS → TOR → LAC",
    playerIds: ["274"],
    aliases: [
      "kawhi leonard",
      "kawhi",
      "leonard",
      "カワイ・レナード",
      "カワイ",
      "レナード",
    ],
    hints: ["フォワード", "ファイナル MVP 複数", "爪が長い"],
  },
  {
    id: "kyrie",
    path: "CLE → BOS → BKN → DAL",
    playerIds: ["228"],
    aliases: [
      "kyrie irving",
      "kyrie",
      "irving",
      "カイリー・アービング",
      "カイリー",
      "アービング",
    ],
    hints: ["ガード", "ハンドルの魔術師", "CLE で優勝"],
  },
  {
    id: "pg13",
    path: "IND → OKC → LAC → PHI",
    playerIds: ["172"],
    aliases: [
      "paul george",
      "pg13",
      "ポール・ジョージ",
      "ポールジョージ",
    ],
    hints: ["フォワード", "PG-13", "インディアナ出身枠"],
  },
  {
    id: "westbrook",
    path: "OKC → HOU → WAS → LAL → LAC → DEN",
    aliases: [
      "russell westbrook",
      "westbrook",
      "russ",
      "ラッセル・ウェストブルック",
      "ウェストブルック",
    ],
    hints: ["ガード", "トリプルダブル王", "MVP 経験"],
  },
  {
    id: "ad",
    path: "NOP → LAL",
    aliases: [
      "anthony davis",
      "davis",
      "ad",
      "アンソニー・デイビス",
      "デイビス",
    ],
    hints: ["ビッグマン", "ザ・ブラウ", "レイカーズ"],
  },
  {
    id: "lillard",
    path: "POR → MIL → POR",
    aliases: [
      "damian lillard",
      "lillard",
      "dame",
      "デイミアン・リラード",
      "リラード",
    ],
    hints: ["ガード", "デイムタイム", "一度バックスへ"],
  },
  {
    id: "butler",
    path: "CHI → MIN → PHI → MIA",
    aliases: [
      "jimmy butler",
      "butler",
      "ジミー・バトラー",
      "バトラー",
    ],
    hints: ["フォワード", "プレーオフ・ジミー", "ヒート"],
  },
];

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
