import type { NbaPlayerStatLeaderRow } from "@/lib/predict/nbaPlayerStatLeadersMocks";
import type { NbaLeagueTeamStatRow } from "@/lib/predict/nbaLeagueTeamStatsMocks";
import type {
  LeagueHubCountRow,
  LeagueHubGameHigh,
  LeagueHubHighStat,
  LeagueHubMilestoneRow,
  LeagueHubPlayer,
  LeagueHubPtsDeltaRow,
  LeagueHubTrendRow,
  LeagueHubValueRow,
  LeagueHubZoneBoard,
} from "@/lib/nba/leagueHub/leagueHubTypes";
import { LEAGUE_HUB_HIGH_STATS } from "@/lib/nba/leagueHub/leagueHubTypes";
import {
  nbaQuizCareerPathsForTeam,
  nbaQuizPlayersOnTeam,
  nbaQuizTeamAbbr,
} from "./nbaQuizTeamScope";
import type {
  NbaQuizPriorMetricId,
  NbaQuizPriorSeasonLeaders,
} from "./fetchNbaQuizPriorSeasonLeaders";
import { NBA_QUIZ_PRIOR_METRICS } from "./fetchNbaQuizPriorSeasonLeaders";
import type { NbaQuizRosterPlayer } from "./nbaQuizRosterPool";
import {
  tryCareerTrailQuiz,
  tryFranchiseQuiz,
  tryGameBoardQuiz,
  tryGuessCareerAchievements,
  tryGuessDraft,
  tryGuessFromStatsChoice,
  tryGuessJersey,
  tryGuessProfile,
  tryOddCountry,
  tryOddDraftClass,
  tryOddNeverChamp,
  tryOddNeverMvp,
  tryOddNeverOnTeam,
  tryOddNotTopPick,
  tryOrderQuiz,
  tryTeammateBothQuiz,
  tryTeammateQuiz,
  type NbaQuizReasoningCtx,
} from "./nbaQuizReasoning";
import { getNbaTeamNicknameById } from "@/lib/nba-team-names";
import {
  nbaQuizCareerPathMatchesHit,
  nbaQuizEnrichCareerPathAliases,
  type NbaQuizCareerPathItem,
} from "./nbaQuizCareerPaths";
import type {
  NbaQuizCareerMembership,
  NbaQuizCareerTrail,
} from "./nbaQuizCareerKit";
import type { NbaQuizGameKit } from "./fetchNbaQuizGameKit";
import {
  NBA_QUIZ_AWARDS,
  type NbaQuizAwardTheme,
} from "./nbaQuizAwards";
import {
  nbaQuizBuildBlockDifficulties,
  type NbaQuizDifficulty,
} from "./nbaQuizDifficulty";
import type { NbaQuizChoice, NbaQuizQuestion } from "./nbaQuizTypes";
import {
  nbaQuizFmtSalaryUsd,
  type NbaQuizSalaryPlayer,
  type NbaQuizTeamPayrollTotal,
} from "./nbaQuizSalaryPool";
import { nbaQuizHasSoleDisplayRank } from "./nbaQuizSoleRank";
import {
  NBA_QUIZ_EASY_ZONES,
  NBA_QUIZ_HARD_ZONES,
  NBA_QUIZ_NORMAL_ZONES,
  nbaQuizZoneFmtFga,
  nbaQuizZoneFmtPct,
  nbaQuizZoneLabel,
} from "./nbaQuizZoneLabels";

export type NbaQuizGeneratePool = {
  /** 指標 id → 降順リーダー行 */
  playerLeaders: Partial<Record<string, readonly NbaPlayerStatLeaderRow[]>>;
  teams: readonly NbaLeagueTeamStatRow[];
  /**
   * キャリア doc + ロスターから自動生成した移籍パス。
   * 手書きパスは使わない。
   */
  careerPaths?: readonly NbaQuizCareerPathItem[];
  /** 今季年俸（ペイロール 1 本から）。降順 */
  salaryPlayers?: readonly NbaQuizSalaryPlayer[];
  /** チーム年俸総額。降順 */
  teamPayrolls?: readonly NbaQuizTeamPayrollTotal[];
  /** league hub のゾーン板 */
  zones?: readonly LeagueHubZoneBoard[];
  /** league hub の年俸×働き（best=お買い得 / worst=高いわりに） */
  value?: {
    best: readonly LeagueHubValueRow[];
    worst: readonly LeagueHubValueRow[];
  } | null;
  /** 今季 1 試合ハイ（PTS/REB/…） */
  highs?: Partial<Record<LeagueHubHighStat, readonly LeagueHubGameHigh[]>>;
  /** 連続記録 */
  streaks?: {
    pts20: readonly LeagueHubCountRow[];
    doubleDouble: readonly LeagueHubCountRow[];
  } | null;
  /** 今季の回数板 */
  counts?: {
    pts30: readonly LeagueHubCountRow[];
    doubleDouble: readonly LeagueHubCountRow[];
    tripleDouble: readonly LeagueHubCountRow[];
  } | null;
  hot?: readonly LeagueHubTrendRow[];
  cold?: readonly LeagueHubTrendRow[];
  ptsDelta?: {
    up: readonly LeagueHubPtsDeltaRow[];
    down: readonly LeagueHubPtsDeltaRow[];
  } | null;
  milestones?: readonly LeagueHubMilestoneRow[] | null;
  /** league hub の選手メトリクス（チーム部門のロスター問題用） */
  hubPlayers?: readonly LeagueHubPlayer[];
  /** セット時はチーム専門部門（そのチームの知識を問う） */
  scopeTeamId?: string | null;
  /** 過去シーズンのリーダー板（得点王など）。キーは `2022-23` */
  priorSeasonLeaders?: NbaQuizPriorSeasonLeaders;
  /** ロスター扁平（背番号・ドラフト・身長） */
  rosterPlayers?: readonly NbaQuizRosterPlayer[];
  /** 直近試合日の得点王・点差・連勝 */
  gameKit?: NbaQuizGameKit | null;
  /** キャリア得点推移（最大 5 季） */
  careerTrails?: readonly NbaQuizCareerTrail[];
  /** 同シーズン同チーム出場キー */
  careerMemberships?: readonly NbaQuizCareerMembership[];
};

export type NbaQuizGenerateState = {
  questionIndex0: number;
  usedKeys: Set<string>;
  usedCareerIds: Set<string>;
  usedAwardIds: Set<string>;
  /** 直近に出したカテゴリ（連発を避ける） */
  recentFamilies: NbaQuizFamily[];
  /**
   * 直近の問題テンプレ（id の先頭2セグメント）。
   * 例: `fr:hc` / `ps:hi` — 同じ型の連発を抑える。
   */
  recentPromptTags: string[];
  /**
   * 直近の出題の型。`leader` は「最も／いちばん／王」。
   * 序盤で順位当てが固まるのを防ぐ。
   */
  recentShapes: NbaQuizQuestionShape[];
  /** 直近のアワード theme（通算1位の連発防止） */
  recentAwardThemes: NbaQuizAwardTheme[];
  /** ブロックごとの難易度列キャッシュ */
  blockDiffs: Map<number, NbaQuizDifficulty[]>;
  rng: () => number;
};

function promptTagOf(questionId: string): string {
  if (questionId.startsWith("hi:pts") || questionId.startsWith("gm:50")) {
    return "high:pts";
  }
  const parts = questionId.split(":");
  if (parts.length >= 2) return `${parts[0]}:${parts[1]}`;
  return parts[0] ?? questionId;
}

type NbaQuizQuestionShape = "leader" | "standings" | "highpts" | "other";

function isLeaderShape(shape: NbaQuizQuestionShape): boolean {
  return shape === "leader" || shape === "standings" || shape === "highpts";
}

function questionShapeOf(questionId: string): NbaQuizQuestionShape {
  if (questionId.startsWith("hi:pts") || questionId.startsWith("gm:50")) {
    return "highpts";
  }
  if (
    questionId.startsWith("tm:winPct") ||
    questionId.startsWith("gm:wins") ||
    questionId.startsWith("gm:stk")
  ) {
    return "standings";
  }
  if (
    questionId.startsWith("ph:") ||
    questionId.startsWith("tm:") ||
    questionId.startsWith("hi:") ||
    questionId.startsWith("cnt:") ||
    questionId.startsWith("prior:") ||
    questionId.startsWith("sal:h") ||
    questionId.startsWith("ptd:") ||
    questionId.startsWith("zn:pct") ||
    questionId.startsWith("zn:fga") ||
    questionId.startsWith("gm:") ||
    questionId.startsWith("form:") ||
    questionId.startsWith("ms:")
  ) {
    return "leader";
  }
  return "other";
}

function shouldDeferVariety(
  state: NbaQuizGenerateState,
  questionId: string
): boolean {
  const shape = questionShapeOf(questionId);
  if (shape === "highpts" && state.usedKeys.has("high:pts:season")) {
    return true;
  }
  if (!isLeaderShape(shape)) return false;

  const last = state.recentShapes[state.recentShapes.length - 1];
  if (last && isLeaderShape(last)) return true;

  const inFirstBlock = state.questionIndex0 < 10;
  const window = inFirstBlock
    ? state.recentShapes
    : state.recentShapes.slice(-9);
  const leaders = window.filter(isLeaderShape).length;
  if (inFirstBlock && leaders >= 2) return true;
  if (!inFirstBlock && leaders >= 3) return true;

  if (shape === "standings" && inFirstBlock) {
    if (state.recentShapes.includes("standings")) return true;
  }
  return false;
}

type NbaQuizFamily =
  | "playerStat"
  | "teamStat"
  | "career"
  | "award"
  | "salary"
  | "shotZone"
  | "seasonBoard"
  | "priorSeason"
  | "guessWho"
  | "order"
  | "oddOne"
  | "franchise"
  | "gameBoard"
  | "visual";

const ALL_FAMILIES: readonly NbaQuizFamily[] = [
  "playerStat",
  "teamStat",
  "career",
  "award",
  "salary",
  "shotZone",
  "seasonBoard",
  "priorSeason",
  "guessWho",
  "order",
  "oddOne",
  "franchise",
  "gameBoard",
  "visual",
];

/** チーム部門はアワード・過去季タイトルを外す */
const TEAM_FAMILIES: readonly NbaQuizFamily[] = [
  "playerStat",
  "teamStat",
  "career",
  "salary",
  "shotZone",
  "seasonBoard",
  "guessWho",
  "order",
  "oddOne",
  "franchise",
  "gameBoard",
  "visual",
];

/**
 * 難易度ごとのカテゴリ複合（リーグ）。
 * easy: 試合結果・有名スタッツ・背番号・短いパス
 * normal: ゾーン・年俸・並び替え・仲間外れ・過去季タイトル
 * hard: スタッツ当て・推移・チームメイト・微妙な差・史実深掘り
 */
const FAMILY_WEIGHTS: Record<
  NbaQuizDifficulty,
  Record<NbaQuizFamily, number>
> = {
  easy: {
    playerStat: 2,
    teamStat: 1,
    career: 3,
    award: 0,
    salary: 0,
    shotZone: 0,
    seasonBoard: 1,
    priorSeason: 1,
    guessWho: 5,
    order: 4,
    oddOne: 4,
    franchise: 2,
    gameBoard: 1,
    visual: 0,
  },
  normal: {
    playerStat: 1,
    teamStat: 1,
    career: 4,
    award: 0,
    salary: 2,
    shotZone: 1,
    seasonBoard: 1,
    priorSeason: 1,
    guessWho: 5,
    order: 4,
    oddOne: 4,
    franchise: 2,
    gameBoard: 1,
    visual: 0,
  },
  hard: {
    playerStat: 1,
    teamStat: 1,
    career: 4,
    award: 0,
    salary: 1,
    shotZone: 2,
    seasonBoard: 1,
    priorSeason: 1,
    guessWho: 4,
    order: 3,
    oddOne: 4,
    franchise: 0,
    gameBoard: 1,
    visual: 0,
  },
};

/** チーム専門部門の重み（アワード・過去季タイトルなし） */
const TEAM_FAMILY_WEIGHTS: Record<
  NbaQuizDifficulty,
  Record<NbaQuizFamily, number>
> = {
  easy: {
    playerStat: 3,
    teamStat: 2,
    career: 2,
    award: 0,
    salary: 0,
    shotZone: 0,
    seasonBoard: 1,
    priorSeason: 0,
    guessWho: 4,
    order: 3,
    oddOne: 2,
    franchise: 3,
    gameBoard: 3,
    visual: 0,
  },
  normal: {
    playerStat: 2,
    teamStat: 1,
    career: 4,
    award: 0,
    salary: 2,
    shotZone: 1,
    seasonBoard: 1,
    priorSeason: 0,
    guessWho: 4,
    order: 4,
    oddOne: 4,
    franchise: 2,
    gameBoard: 1,
    visual: 0,
  },
  hard: {
    playerStat: 1,
    teamStat: 1,
    career: 4,
    award: 0,
    salary: 1,
    shotZone: 2,
    seasonBoard: 1,
    priorSeason: 0,
    guessWho: 4,
    order: 3,
    oddOne: 4,
    franchise: 0,
    gameBoard: 1,
    visual: 0,
  },
};

const TEAM_ROSTER_METRICS = [
  { id: "pts", label: "PPG", fmt: (v: number) => v.toFixed(1) },
  { id: "reb", label: "RPG", fmt: (v: number) => v.toFixed(1) },
  { id: "ast", label: "APG", fmt: (v: number) => v.toFixed(1) },
  { id: "fg3m", label: "3PM", fmt: (v: number) => v.toFixed(1) },
  { id: "stl", label: "SPG", fmt: (v: number) => v.toFixed(1) },
  { id: "blk", label: "BPG", fmt: (v: number) => v.toFixed(1) },
] as const;

const HIGH_STAT_LABEL: Record<LeagueHubHighStat, string> = {
  pts: "得点",
  reb: "リバウンド",
  ast: "アシスト",
  fg3m: "3ポイント成功数",
  stl: "スティール",
  blk: "ブロック",
};

const MILESTONE_STAT_LABEL: Record<string, string> = {
  pts: "通算得点",
  reb: "通算リバウンド",
  ast: "通算アシスト",
  fg3m: "通算3ポイント",
};

const EASY_METRICS = [
  { id: "pts", label: "PPG", fmt: (v: number) => v.toFixed(1) },
  { id: "reb", label: "RPG", fmt: (v: number) => v.toFixed(1) },
  { id: "ast", label: "APG", fmt: (v: number) => v.toFixed(1) },
] as const;

const NORMAL_METRICS = [
  ...EASY_METRICS,
  { id: "fg3m", label: "3PM", fmt: (v: number) => v.toFixed(1) },
  { id: "stl", label: "SPG", fmt: (v: number) => v.toFixed(1) },
  { id: "blk", label: "BPG", fmt: (v: number) => v.toFixed(1) },
] as const;

const HARD_METRICS = [
  ...NORMAL_METRICS,
  { id: "fg_pct", label: "FG%", fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
  { id: "fg3_pct", label: "3P%", fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
  { id: "ft_pct", label: "FT%", fmt: (v: number) => `${(v * 100).toFixed(1)}%` },
  { id: "tov", label: "TOV", fmt: (v: number) => v.toFixed(1) },
] as const;

/** 規律（今季累計・リーグ表 DISCIPLINE と同ソース） */
const DISCIPLINE_METRICS = [
  {
    id: "technical_fouls",
    label: "テクニカル",
    fmt: (v: number) => `${Math.round(v)}`,
  },
  {
    id: "ejections",
    label: "退場",
    fmt: (v: number) => `${Math.round(v)}`,
  },
  {
    id: "fines_usd",
    label: "罰金総額",
    fmt: (v: number) => nbaQuizFmtSalaryUsd(v),
  },
  {
    id: "flagrant_fouls",
    label: "フラグラント",
    fmt: (v: number) => `${Math.round(v)}`,
  },
] as const;

const PRIOR_METRIC_META: Record<
  NbaQuizPriorMetricId,
  { title: string; label: string; fmt: (v: number) => string }
> = {
  pts: {
    title: "得点王",
    label: "PPG",
    fmt: (v) => v.toFixed(1),
  },
  reb: {
    title: "リバウンド王",
    label: "RPG",
    fmt: (v) => v.toFixed(1),
  },
  ast: {
    title: "アシスト王",
    label: "APG",
    fmt: (v) => v.toFixed(1),
  },
  fg3m: {
    title: "3ポイント王",
    label: "3PM",
    fmt: (v) => v.toFixed(1),
  },
  stl: {
    title: "スティール王",
    label: "SPG",
    fmt: (v) => v.toFixed(1),
  },
  blk: {
    title: "ブロック王",
    label: "BPG",
    fmt: (v) => v.toFixed(1),
  },
};

function metricsForDifficulty(difficulty: NbaQuizDifficulty) {
  if (difficulty === "easy") return [...EASY_METRICS];
  if (difficulty === "normal") return [...NORMAL_METRICS, ...DISCIPLINE_METRICS];
  return [...HARD_METRICS, ...DISCIPLINE_METRICS];
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}

function pickOne<T>(arr: readonly T[], rng: () => number): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)] ?? null;
}

const hasSoleDisplayRank = nbaQuizHasSoleDisplayRank;

function playerLabel(row: NbaPlayerStatLeaderRow): string {
  return row.playerName?.trim() || `Player ${row.playerId}`;
}

/** 選択肢の playerId / 表示名の重複を避ける */
function pickUniquePlayerRows<
  T extends { playerId: string; name: string },
>(
  rows: readonly T[],
  n: number,
  rng: () => number,
  excludePlayerId?: string
): T[] {
  const seenId = new Set<string>();
  const seenName = new Set<string>();
  if (excludePlayerId) seenId.add(String(excludePlayerId));
  const out: T[] = [];
  for (const r of shuffle(rows, rng)) {
    const id = String(r.playerId ?? "").trim();
    const name = r.name.trim().toLowerCase();
    if (!id || seenId.has(id)) continue;
    if (name && seenName.has(name)) continue;
    seenId.add(id);
    if (name) seenName.add(name);
    out.push(r);
    if (out.length >= n) break;
  }
  return out;
}

function teamLabel(row: NbaLeagueTeamStatRow): string {
  const nick = getNbaTeamNicknameById(row.teamId);
  if (nick) return nick;
  return row.teamName?.trim() || row.teamId;
}

function difficultyForIndex(
  state: NbaQuizGenerateState,
  questionIndex0: number
): NbaQuizDifficulty {
  const block = Math.floor(questionIndex0 / 10);
  let list = state.blockDiffs.get(block);
  if (!list) {
    list = nbaQuizBuildBlockDifficulties(block, state.rng);
    state.blockDiffs.set(block, list);
  }
  return list[questionIndex0 % 10]!;
}

function board(
  pool: NbaQuizGeneratePool,
  metricId: string
): NbaPlayerStatLeaderRow[] {
  const rows = pool.playerLeaders[metricId] ?? [];
  return rows.filter((r) => Number.isFinite(r.value) && r.playerId);
}

function tryPlayerHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  rankTarget: 1 | 2
): NbaQuizQuestion | null {
  const metrics = metricsForDifficulty(difficulty);
  const metric = pickOne(metrics, state.rng);
  if (!metric) return null;
  const rows = board(pool, metric.id);
  if (rows.length < 8) return null;

  const topN =
    difficulty === "easy" ? 8 : difficulty === "normal" ? 16 : 24;
  const poolRows = rows.slice(0, Math.min(topN, rows.length));
  if (poolRows.length < 4) return null;

  const correctIndex = rankTarget === 1 ? 0 : 1;
  if (poolRows.length <= correctIndex) return null;
  const displayKey = (r: NbaPlayerStatLeaderRow) => metric.fmt(r.value);
  if (!hasSoleDisplayRank(poolRows, displayKey, correctIndex)) return null;
  const correct = poolRows[correctIndex]!;
  if (difficulty === "easy" && !isEasyStatFace(pool, correct.playerId)) {
    return null;
  }
  const key = `ph:${metric.id}:r${rankTarget}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;

  const correctKey = displayKey(correct);
  const distractorPool = poolRows.filter((r) => {
    if (r.playerId === correct.playerId) return false;
    if (displayKey(r) === correctKey) return false;
    if (difficulty === "easy" && !isEasyStatFace(pool, r.playerId)) return false;
    return true;
  });
  const distractors = shuffle(distractorPool, state.rng).slice(0, 3);
  if (distractors.length < 3) return null;

  const choices: NbaQuizChoice[] = shuffle(
    [correct, ...distractors].map((r) => ({
      id: r.playerId,
      label: playerLabel(r),
      teamId: r.teamId,
      detail: metric.fmt(r.value),
    })),
    state.rng
  );

  const isDisciplineCount = DISCIPLINE_METRICS.some(
    (m) => m.id === metric.id && m.id !== "fines_usd"
  );
  const prompt =
    rankTarget === 1
      ? isDisciplineCount
        ? `今季 ${metric.label} がいちばん多いのは？`
        : `今季 ${metric.label} が最も高いのは？`
      : isDisciplineCount
        ? `今季 ${metric.label} が 2 番目に多いのは？`
        : `今季 ${metric.label} が 2 番目に高いのは？`;

  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt,
    choices,
    correctChoiceId: correct.playerId,
    answerLabel: `${playerLabel(correct)}（${metric.fmt(correct.value)}）`,
    hints: [
      `カンファレンス: ${correct.conference === "east" ? "東" : "西"}`,
      `だいたい ${metric.fmt(correct.value)} 前後`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
    ],
  };
}

function rosterPpgGp(
  pool: NbaQuizGeneratePool,
  playerId: string
): { ppg: number; gp: number } | null {
  const r = (pool.rosterPlayers ?? []).find((p) => p.playerId === playerId);
  if (!r) return null;
  return { ppg: r.ppg, gp: r.gp };
}

/** easy 帯: ロール選手同士の二択を避ける（RPG/APG リーダーでも得点で足切り） */
function isEasyStatFace(
  pool: NbaQuizGeneratePool,
  playerId: string
): boolean {
  const s = rosterPpgGp(pool, playerId);
  if (!s) return true;
  return s.ppg >= 12 && s.gp >= 15;
}

function tryPlayerBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const metrics = metricsForDifficulty(difficulty);
  const metric = pickOne(metrics, state.rng);
  if (!metric) return null;
  const rows = board(pool, metric.id);
  if (rows.length < 10) return null;

  const askHigher = state.rng() > 0.35;
  let a: NbaPlayerStatLeaderRow | null = null;
  let b: NbaPlayerStatLeaderRow | null = null;
  const pickCap = difficulty === "easy" ? 16 : 30;

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const i = Math.floor(state.rng() * Math.min(rows.length, pickCap));
    const j = Math.floor(state.rng() * Math.min(rows.length, pickCap));
    if (i === j) continue;
    const x = rows[i]!;
    const y = rows[j]!;
    if (
      difficulty === "easy" &&
      (!isEasyStatFace(pool, x.playerId) || !isEasyStatFace(pool, y.playerId))
    ) {
      continue;
    }
    const gap = Math.abs(x.value - y.value);
    if (gap < 1e-6) continue;
    if (difficulty === "easy" && gap < 1.2) continue;
    if (difficulty === "normal" && (gap < 0.4 || gap > 6)) continue;
    if (difficulty === "hard" && gap > 1.2) continue;
    a = x;
    b = y;
    break;
  }
  if (!a || !b) return null;

  const key = `pb:${metric.id}:${[a.playerId, b.playerId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;

  const higher = a.value >= b.value ? a : b;
  const lower = a.value >= b.value ? b : a;
  const correct = askHigher ? higher : lower;

  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? `今季 ${metric.label} が高いのはどっち？`
      : `今季 ${metric.label} が低いのはどっち？`,
    choices: shuffle(
      [
        {
          id: a.playerId,
          label: playerLabel(a),
          teamId: a.teamId,
          detail: metric.fmt(a.value),
        },
        {
          id: b.playerId,
          label: playerLabel(b),
          teamId: b.teamId,
          detail: metric.fmt(b.value),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${playerLabel(correct)}（${metric.fmt(correct.value)}）`,
    hints: [
      `差はだいたい ${metric.fmt(Math.abs(a.value - b.value))}`,
      `${askHigher ? "高い" : "低い"}方はだいたい ${metric.fmt(correct.value)}`,
      `もう一方はだいたい ${metric.fmt((correct.playerId === a.playerId ? b : a).value)}`,
    ],
  };
}

function tryTeamMetric(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  if (pool.teams.length < 8) return null;
  const basicKinds = [
    {
      id: "winPct",
      label: "勝率",
      get: (t: NbaLeagueTeamStatRow) => t.winPct,
      fmt: (v: number) => `${(v * 100).toFixed(1)}%`,
    },
    {
      id: "ppg",
      label: "平均得点",
      get: (t: NbaLeagueTeamStatRow) => t.ppg,
      fmt: (v: number) => v.toFixed(1),
    },
    {
      id: "netrtg",
      label: "NET",
      get: (t: NbaLeagueTeamStatRow) => t.netrtg,
      fmt: (v: number) => v.toFixed(1),
    },
    {
      id: "pace",
      label: "PACE",
      get: (t: NbaLeagueTeamStatRow) => t.pace,
      fmt: (v: number) => v.toFixed(1),
    },
  ] as const;
  const disciplineKinds = [
    {
      id: "techFouls",
      label: "テクニカル",
      get: (t: NbaLeagueTeamStatRow) => Number(t.techFouls ?? 0),
      fmt: (v: number) => `${Math.round(v)}`,
    },
    {
      id: "ejections",
      label: "退場",
      get: (t: NbaLeagueTeamStatRow) => Number(t.ejections ?? 0),
      fmt: (v: number) => `${Math.round(v)}`,
    },
    {
      id: "finesUsd",
      label: "罰金総額",
      get: (t: NbaLeagueTeamStatRow) => Number(t.finesUsd ?? 0),
      fmt: (v: number) => nbaQuizFmtSalaryUsd(v),
    },
  ] as const;
  const kinds =
    difficulty === "easy"
      ? basicKinds
      : [...basicKinds, ...disciplineKinds];

  const kind =
    difficulty === "easy"
      ? kinds[0]
      : pickOne(kinds, state.rng);
  if (!kind) return null;

  const sorted = [...pool.teams].sort((a, b) => kind.get(b) - kind.get(a));
  const rankTarget: 1 | 2 = difficulty === "hard" && state.rng() > 0.5 ? 2 : 1;
  const displayKey = (t: NbaLeagueTeamStatRow) => kind.fmt(kind.get(t));
  if (!hasSoleDisplayRank(sorted, displayKey, rankTarget - 1)) return null;
  const correct = sorted[rankTarget - 1];
  if (!correct) return null;

  const key = `tm:${kind.id}:r${rankTarget}:${correct.teamId}`;
  if (state.usedKeys.has(key)) return null;

  const correctKey = displayKey(correct);
  const distractors = shuffle(
    sorted
      .filter((t) => t.teamId !== correct.teamId && displayKey(t) !== correctKey)
      .slice(0, 12),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;

  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      rankTarget === 1
        ? `今季 ${kind.label} が最も高いチームは？`
        : `今季 ${kind.label} が 2 番目に高いチームは？`,
    choices: shuffle(
      [correct, ...distractors].map((t) => ({
        id: t.teamId,
        label: teamLabel(t),
        teamId: t.teamId,
        detail: kind.fmt(kind.get(t)),
      })),
      state.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamLabel(correct)}（${kind.fmt(kind.get(correct))}）`,
    hints: [
      `カンファレンス: ${correct.conference === "east" ? "東" : "西"}`,
      `成績 ${correct.wins}-${correct.losses}`,
      `だいたい ${kind.fmt(kind.get(correct))}`,
    ],
  };
}

function tryTeamBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  if (pool.teams.length < 6) return null;
  const metric = pickOne(
    [
      {
        id: "winPct",
        label: "勝率",
        get: (t: NbaLeagueTeamStatRow) => t.winPct,
        fmt: (v: number) => `${(v * 100).toFixed(1)}%`,
      },
      {
        id: "ppg",
        label: "平均得点",
        get: (t: NbaLeagueTeamStatRow) => t.ppg,
        fmt: (v: number) => v.toFixed(1),
      },
      {
        id: "netrtg",
        label: "NET",
        get: (t: NbaLeagueTeamStatRow) => t.netrtg,
        fmt: (v: number) => v.toFixed(1),
      },
    ] as const,
    state.rng
  );
  if (!metric) return null;

  let a: NbaLeagueTeamStatRow | null = null;
  let b: NbaLeagueTeamStatRow | null = null;
  for (let i = 0; i < 20; i += 1) {
    const x = pickOne(pool.teams, state.rng);
    const y = pickOne(pool.teams, state.rng);
    if (!x || !y || x.teamId === y.teamId) continue;
    const gap = Math.abs(metric.get(x) - metric.get(y));
    if (gap < 1e-6) continue;
    if (difficulty === "easy" && gap < 0.05 && metric.id === "winPct") continue;
    if (difficulty === "hard" && metric.id === "winPct" && gap > 0.12) continue;
    a = x;
    b = y;
    break;
  }
  if (!a || !b) return null;

  const askHigher = state.rng() > 0.3;
  const higher = metric.get(a) >= metric.get(b) ? a : b;
  const lower = metric.get(a) >= metric.get(b) ? b : a;
  const correct = askHigher ? higher : lower;
  const key = `tb:${metric.id}:${[a.teamId, b.teamId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;

  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? `今季 ${metric.label} が高いのはどっち？`
      : `今季 ${metric.label} が低いのはどっち？`,
    choices: shuffle(
      [
        {
          id: a.teamId,
          label: teamLabel(a),
          teamId: a.teamId,
          detail: metric.fmt(metric.get(a)),
        },
        {
          id: b.teamId,
          label: teamLabel(b),
          teamId: b.teamId,
          detail: metric.fmt(metric.get(b)),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamLabel(correct)}（${metric.fmt(metric.get(correct))}）`,
    hints: [
      `差はだいたい ${metric.fmt(Math.abs(metric.get(a) - metric.get(b)))}`,
      `${askHigher ? "高い" : "低い"}方はだいたい ${metric.fmt(metric.get(correct))}`,
      `もう一方はだいたい ${metric.fmt(metric.get(correct.teamId === a.teamId ? b : a))}`,
    ],
  };
}

/** 移籍パス問題のヒント（パスに書いてあることは出さない） */
function careerPathHints(
  item: NbaQuizCareerPathItem,
  roster: readonly NbaQuizRosterPlayer[]
): string[] {
  const id = String(item.playerIds?.[0] ?? "").trim();
  const p = id
    ? roster.find((r) => r.playerId === id) ?? null
    : null;
  const out: string[] = [];
  if (p) {
    if (p.draftYear != null && p.draftNumber != null && p.draftNumber > 0) {
      out.push(`${p.draftYear} 年ドラフト全体 ${p.draftNumber} 位`);
    } else if (p.draftYear != null) {
      out.push(`${p.draftYear} 年ドラフト`);
    }
    if (p.height) out.push(`身長 ${p.height}`);
    if (p.country) out.push(`出身: ${p.country}`);
    if (out.length < 3 && p.ppg >= 8) {
      out.push(`今季だいたい ${Math.round(p.ppg)} 点前後`);
    } else if (out.length < 3 && p.college) {
      out.push(p.college);
    }
  }
  const useless = /チーム$|^最初は|^いま（または最後）は/;
  for (const h of item.hints) {
    if (out.length >= 3) break;
    if (!h.trim() || useless.test(h)) continue;
    if (out.includes(h)) continue;
    out.push(h);
  }
  while (out.length < 3) out.push("名前の頭文字を思い出す");
  return out.slice(0, 3);
}

/**
 * キャリア doc のパス末尾が今のロスターとズレることがある（今季途中移籍で gp がまだ無い等）。
 * ロスターにあれば末尾に今の所属を足す。
 */
function withRosterTeamTail(
  item: NbaQuizCareerPathItem,
  roster: readonly NbaQuizRosterPlayer[] | undefined
): NbaQuizCareerPathItem {
  const pid = String(item.playerIds?.[0] ?? "").trim();
  if (!pid || !roster?.length) return item;
  const row = roster.find((r) => r.playerId === pid);
  if (!row) return item;
  const abbr = nbaQuizTeamAbbr(row.teamId);
  if (!abbr) return item;
  const hops = item.path
    .split("→")
    .map((s) => s.trim())
    .filter(Boolean);
  const lastRaw = hops[hops.length - 1] ?? "";
  // SEA/OKC のような複合略号は末尾側で比較
  const last = lastRaw.includes("/")
    ? lastRaw.split("/").pop()!.trim()
    : lastRaw;
  if (last.toUpperCase() === abbr.toUpperCase()) return item;
  const nick = getNbaTeamNicknameById(row.teamId) ?? abbr;
  const hints = [
    ...item.hints.filter(
      (h) =>
        h.trim() &&
        !/いま|ヒート|レイカーズ|サンズ|ネッツ|クリッパーズ|バックス|ブレイザーズ/.test(
          h
        )
    ),
    `いま ${nick}`,
  ].slice(0, 3);
  return {
    ...item,
    path: `${item.path} → ${abbr}`,
    hints: hints.length > 0 ? hints : item.hints,
  };
}

/**
 * アプリ既存データだけ: キャリア doc のライブ path + 今のロスター末尾 + 日本語 aliases。
 */
function mergedCareerPaths(
  pool: NbaQuizGeneratePool
): readonly NbaQuizCareerPathItem[] {
  const roster = pool.rosterPlayers ?? [];
  const seen = new Set<string>();
  const out: NbaQuizCareerPathItem[] = [];
  for (const raw of pool.careerPaths ?? []) {
    const p = nbaQuizEnrichCareerPathAliases(
      withRosterTeamTail(raw, roster)
    );
    if (!p.path.trim() || p.path.split("→").length < 2) continue;
    const pid = String(p.playerIds?.[0] ?? p.id).trim();
    const key = `${p.path}::${pid}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

function careerPathKey(path: string): string {
  return path
    .split("→")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .join("→");
}

function tryCareerPath(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  // TEAM 部門は tryScopedCareer が絞った path だけ使う
  const source = scopeTeamIdOf(pool)
    ? (pool.careerPaths ?? []).map((p) =>
        nbaQuizEnrichCareerPathAliases(
          withRosterTeamTail(p, pool.rosterPlayers)
        )
      )
    : mergedCareerPaths(pool);
  // easy=有名な移籍パス / normal=中〜長め / hard=長いパス寄り
  const avail = source.filter((p) => {
    if (state.usedCareerIds.has(p.id)) return false;
    const hops = p.path.split("→").length;
    if (hops < 2) return false;
    if (difficulty === "easy") return hops >= 2 && hops <= 4;
    if (difficulty === "normal") return hops >= 2 && hops <= 5;
    return hops >= 3;
  });
  // 同じパス文字列の選手をまとめる（NYK→TOR = Quickley と Barrett など）
  const peersByPath = new Map<string, NbaQuizCareerPathItem[]>();
  for (const p of source) {
    if (!p.path.trim()) continue;
    const k = careerPathKey(p.path);
    const list = peersByPath.get(k) ?? [];
    list.push(p);
    peersByPath.set(k, list);
  }
  const prefer =
    difficulty === "easy"
      ? avail.filter((p) => {
          const hops = p.path.split("→").length;
          return hops >= 3 && hops <= 4;
        })
      : avail;
  // 一意なパスを優先（曖昧な2チーム移籍を減らす）
  const uniqueOf = (list: readonly NbaQuizCareerPathItem[]) =>
    list.filter(
      (p) => (peersByPath.get(careerPathKey(p.path))?.length ?? 0) === 1
    );
  const pickPool =
    uniqueOf(prefer).length > 0
      ? uniqueOf(prefer)
      : prefer.length > 0
        ? prefer
        : uniqueOf(avail).length > 0
          ? uniqueOf(avail)
          : avail;
  const item = pickOne(pickPool, state.rng);
  if (!item) return null;
  const peers = peersByPath.get(careerPathKey(item.path)) ?? [item];
  for (const p of peers) state.usedCareerIds.add(p.id);
  const key = `cp:${item.id}`;
  state.usedKeys.add(key);
  const labels = [
    ...new Set(
      peers.map((p) => p.aliases[0]?.trim()).filter((s): s is string => Boolean(s))
    ),
  ];
  return {
    id: key,
    difficulty,
    kind: "playerSearch",
    prompt: `${item.path}\nこの選手は誰？（名前を入力）`,
    checkPlayerHit: (hit) =>
      peers.some((p) => nbaQuizCareerPathMatchesHit(p, hit)),
    answerLabel: labels.join(" / ") || item.id,
    hints: careerPathHints(item, pool.rosterPlayers ?? []),
  };
}

/** 難易度ごとのアワード theme（複合） */
function awardThemesForDifficulty(
  difficulty: NbaQuizDifficulty
): readonly NbaQuizAwardTheme[] {
  if (difficulty === "easy") {
    // 年度もの・マニアックは出さない
    return ["rings", "awardCount"];
  }
  if (difficulty === "normal") {
    return ["careerRank", "awardCount", "seasonAward", "rings", "draft"];
  }
  return ["retired", "oddHistory", "trivia", "careerRank", "awardCount"];
}

function tryAward(
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const allowed = new Set(awardThemesForDifficulty(difficulty));
  const recentThemes = new Set(state.recentAwardThemes.slice(-3));
  const unused = NBA_QUIZ_AWARDS.filter(
    (a) => !state.usedAwardIds.has(a.id) && allowed.has(a.theme)
  );
  // 直近と同じ theme は後回し
  const freshTheme = unused.filter((a) => !recentThemes.has(a.theme));
  const candidates = freshTheme.length > 0 ? freshTheme : unused;
  if (candidates.length === 0) return null;

  const item = pickOne(candidates, state.rng);
  if (!item) return null;
  state.usedAwardIds.add(item.id);
  state.recentAwardThemes.push(item.theme);
  if (state.recentAwardThemes.length > 8) {
    state.recentAwardThemes.splice(0, state.recentAwardThemes.length - 8);
  }
  const key = `aw:${item.id}`;
  state.usedKeys.add(key);

  const choices: NbaQuizChoice[] = shuffle(
    [
      { id: "ans", label: item.answer },
      ...item.distractors.map((d, i) => ({ id: `d${i}`, label: d })),
    ],
    state.rng
  );

  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: item.prompt,
    choices,
    correctChoiceId: "ans",
    answerLabel: item.answer,
    hints: [...item.hints],
  };
}

function tryTeamWinsBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  if (pool.teams.length < 6) return null;
  let a: NbaLeagueTeamStatRow | null = null;
  let b: NbaLeagueTeamStatRow | null = null;
  for (let i = 0; i < 24; i += 1) {
    const x = pickOne(pool.teams, state.rng);
    const y = pickOne(pool.teams, state.rng);
    if (!x || !y || x.teamId === y.teamId) continue;
    const gap = Math.abs(x.wins - y.wins);
    if (gap < 1) continue;
    if (difficulty === "easy" && gap < 5) continue;
    if (difficulty === "hard" && gap > 8) continue;
    a = x;
    b = y;
    break;
  }
  if (!a || !b) return null;
  const askMore = state.rng() > 0.35;
  const more = a.wins >= b.wins ? a : b;
  const less = a.wins >= b.wins ? b : a;
  const correct = askMore ? more : less;
  const key = `tw:${[a.teamId, b.teamId].sort().join(":")}:${askMore ? "m" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askMore
      ? "今季の勝利数が多いのはどっち？"
      : "今季の勝利数が少ないのはどっち？",
    choices: shuffle(
      [
        {
          id: a.teamId,
          label: teamLabel(a),
          teamId: a.teamId,
          detail: `${a.wins}-${a.losses}`,
        },
        {
          id: b.teamId,
          label: teamLabel(b),
          teamId: b.teamId,
          detail: `${b.wins}-${b.losses}`,
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamLabel(correct)}（${correct.wins}-${correct.losses}）`,
    hints: [
      `差は ${Math.abs(a.wins - b.wins)} 勝`,
      `${askMore ? "多い" : "少ない"}方はだいたい ${correct.wins} 勝`,
      `もう一方はだいたい ${(correct.teamId === a.teamId ? b : a).wins} 勝`,
    ],
  };
}

function trySalaryHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  rankTarget: 1 | 2
): NbaQuizQuestion | null {
  const rows = pool.salaryPlayers ?? [];
  if (rows.length < 8) return null;
  const topN =
    difficulty === "easy" ? 8 : difficulty === "normal" ? 16 : 24;
  const slice = rows.slice(0, Math.min(topN, rows.length));
  const correctIndex = rankTarget === 1 ? 0 : 1;
  if (slice.length <= correctIndex) return null;
  const displayKey = (r: (typeof slice)[number]) =>
    nbaQuizFmtSalaryUsd(r.salary);
  if (!hasSoleDisplayRank(slice, displayKey, correctIndex)) return null;
  const correct = slice[correctIndex]!;
  const key = `sal:h:r${rankTarget}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const correctKey = displayKey(correct);
  const distractors = shuffle(
    slice.filter(
      (r) => r.playerId !== correct.playerId && displayKey(r) !== correctKey
    ),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      rankTarget === 1
        ? "今季の年俸が最も高いのは？"
        : "今季の年俸が 2 番目に高いのは？",
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: nbaQuizFmtSalaryUsd(r.salary),
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${nbaQuizFmtSalaryUsd(correct.salary)}）`,
    hints: [
      `だいたい ${nbaQuizFmtSalaryUsd(correct.salary)}`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
      "キャップヒット（Two-Way 除く）",
    ],
  };
}

function trySalaryBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const rows = pool.salaryPlayers ?? [];
  if (rows.length < 10) return null;
  const askHigher = state.rng() > 0.3;
  let a: NbaQuizSalaryPlayer | null = null;
  let b: NbaQuizSalaryPlayer | null = null;
  for (let attempt = 0; attempt < 28; attempt += 1) {
    const i = Math.floor(state.rng() * Math.min(rows.length, 40));
    const j = Math.floor(state.rng() * Math.min(rows.length, 40));
    if (i === j) continue;
    const x = rows[i]!;
    const y = rows[j]!;
    const gap = Math.abs(x.salary - y.salary);
    if (gap < 500_000) continue;
    if (difficulty === "easy" && gap < 4_000_000) continue;
    if (difficulty === "hard" && gap > 8_000_000) continue;
    a = x;
    b = y;
    break;
  }
  if (!a || !b) return null;
  const key = `sal:b:${[a.playerId, b.playerId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  const higher = a.salary >= b.salary ? a : b;
  const lower = a.salary >= b.salary ? b : a;
  const correct = askHigher ? higher : lower;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? "今季の年俸が高いのはどっち？"
      : "今季の年俸が低いのはどっち？",
    choices: shuffle(
      [
        {
          id: a.playerId,
          label: a.name,
          teamId: a.teamId,
          detail: nbaQuizFmtSalaryUsd(a.salary),
        },
        {
          id: b.playerId,
          label: b.name,
          teamId: b.teamId,
          detail: nbaQuizFmtSalaryUsd(b.salary),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${nbaQuizFmtSalaryUsd(correct.salary)}）`,
    hints: [
      `${a.name} は ${getNbaTeamNicknameById(a.teamId) ?? a.teamId}`,
      `${b.name} は ${getNbaTeamNicknameById(b.teamId) ?? b.teamId}`,
      "キャップヒット（Two-Way 除く）",
    ],
  };
}

function tryTeamPayrollBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const rows = pool.teamPayrolls ?? [];
  if (rows.length < 8) return null;
  const askHigher = state.rng() > 0.3;
  const scoped = scopeTeamIdOf(pool);
  let a: NbaQuizTeamPayrollTotal | null = null;
  let b: NbaQuizTeamPayrollTotal | null = null;
  if (scoped) {
    const self = rows.find((r) => r.teamId === scoped);
    if (!self) return null;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const opp = rows[Math.floor(state.rng() * rows.length)]!;
      if (opp.teamId === scoped) continue;
      const gap = Math.abs(self.totalSalary - opp.totalSalary);
      if (gap < 2_000_000) continue;
      a = self;
      b = opp;
      break;
    }
  } else {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const i = Math.floor(state.rng() * rows.length);
      const j = Math.floor(state.rng() * rows.length);
      if (i === j) continue;
      const x = rows[i]!;
      const y = rows[j]!;
      const gap = Math.abs(x.totalSalary - y.totalSalary);
      if (gap < 2_000_000) continue;
      if (difficulty === "easy" && gap < 15_000_000) continue;
      if (difficulty === "hard" && gap > 40_000_000) continue;
      a = x;
      b = y;
      break;
    }
  }
  if (!a || !b) return null;
  const key = `sal:t:${[a.teamId, b.teamId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  const higher = a.totalSalary >= b.totalSalary ? a : b;
  const lower = a.totalSalary >= b.totalSalary ? b : a;
  const correct = askHigher ? higher : lower;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? "今季の年俸総額が高いのはどっち？"
      : "今季の年俸総額が低いのはどっち？",
    choices: shuffle(
      [
        {
          id: a.teamId,
          label: getNbaTeamNicknameById(a.teamId) ?? a.teamId,
          teamId: a.teamId,
          detail: nbaQuizFmtSalaryUsd(a.totalSalary),
        },
        {
          id: b.teamId,
          label: getNbaTeamNicknameById(b.teamId) ?? b.teamId,
          teamId: b.teamId,
          detail: nbaQuizFmtSalaryUsd(b.totalSalary),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}（${nbaQuizFmtSalaryUsd(correct.totalSalary)}）`,
    hints: [
      `${getNbaTeamNicknameById(a.teamId) ?? a.teamId} はだいたい ${nbaQuizFmtSalaryUsd(a.totalSalary)}`,
      `${getNbaTeamNicknameById(b.teamId) ?? b.teamId} はだいたい ${nbaQuizFmtSalaryUsd(b.totalSalary)}`,
      `差はだいたい ${nbaQuizFmtSalaryUsd(Math.abs(a.totalSalary - b.totalSalary))}`,
    ],
  };
}

function salaryValueGap(r: {
  salaryRank: number;
  gameScoreRank: number;
}): number {
  return r.salaryRank - r.gameScoreRank;
}

function trySalaryValue(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  side: "best" | "worst"
): NbaQuizQuestion | null {
  if (difficulty === "easy") return null;
  const best = pool.value?.best ?? [];
  const worst = pool.value?.worst ?? [];
  const list = side === "best" ? best : worst;
  // 同側の上位ばかり並べると「全員お買い得／全員割高」になる → 反対側からダミーを取る
  const opposite = side === "best" ? worst : best;
  if (list.length < 1 || opposite.length < 3) return null;
  if (!hasSoleDisplayRank(list, (r) => String(salaryValueGap(r)), 0)) {
    return null;
  }
  const correct = list[0]!;
  const key = `sal:v:${side}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    opposite.filter((r) => r.playerId !== correct.playerId),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      side === "best"
        ? "今季、年俸のわりにいちばんお買い得なのは？"
        : "今季、年俸のわりにいちばん割高なのは？",
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: `${r.salaryM.toFixed(1)}M / GS ${r.gameScore.toFixed(1)}`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（年俸順位 ${correct.salaryRank} / GS順位 ${correct.gameScoreRank}）`,
    hints: [
      `年俸 約 $${correct.salaryM.toFixed(1)}M`,
      `Game Score 平均 ${correct.gameScore.toFixed(1)}`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
    ],
  };
}

function zoneBoardsForDifficulty(
  pool: NbaQuizGeneratePool,
  difficulty: NbaQuizDifficulty
): LeagueHubZoneBoard[] {
  const ids =
    difficulty === "easy"
      ? NBA_QUIZ_EASY_ZONES
      : difficulty === "normal"
        ? NBA_QUIZ_NORMAL_ZONES
        : NBA_QUIZ_HARD_ZONES;
  const idSet = new Set(ids);
  return (pool.zones ?? []).filter(
    (z) => idSet.has(z.id) && (z.byPct?.length ?? 0) >= 4
  );
}

function tryZoneHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  mode: "pct" | "fga"
): NbaQuizQuestion | null {
  const boards = zoneBoardsForDifficulty(pool, difficulty).filter((z) =>
    mode === "pct" ? z.byPct.length >= 4 : z.byFga.length >= 4
  );
  const board = pickOne(boards, state.rng);
  if (!board) return null;
  const rows = mode === "pct" ? board.byPct : board.byFga;
  const topN =
    difficulty === "easy" ? 6 : difficulty === "normal" ? 10 : 14;
  const slice = rows.slice(0, Math.min(topN, rows.length));
  if (slice.length < 4) return null;
  const displayKey = (r: (typeof slice)[number]) =>
    mode === "pct" ? nbaQuizZoneFmtPct(r.fgPct) : nbaQuizZoneFmtFga(r.fga);
  if (!hasSoleDisplayRank(slice, displayKey, 0)) return null;
  const correct = slice[0]!;
  const key = `zn:${mode}:${board.id}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const correctKey = displayKey(correct);
  const distractors = shuffle(
    slice.filter(
      (r) => r.playerId !== correct.playerId && displayKey(r) !== correctKey
    ),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const zoneName = nbaQuizZoneLabel(board.id);
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      mode === "pct"
        ? `今季 ${zoneName} の成功率がいちばん高いのは？`
        : `今季 ${zoneName} の試投がいちばん多いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail:
          mode === "pct"
            ? nbaQuizZoneFmtPct(r.fgPct)
            : `${nbaQuizZoneFmtFga(r.fga)} FGA`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel:
      mode === "pct"
        ? `${correct.name}（${nbaQuizZoneFmtPct(correct.fgPct)}）`
        : `${correct.name}（${nbaQuizZoneFmtFga(correct.fga)} FGA）`,
    hints: [
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
      mode === "pct"
        ? `だいたい ${nbaQuizZoneFmtPct(correct.fgPct)}`
        : `だいたい ${nbaQuizZoneFmtFga(correct.fga)} 本/試合`,
      board.leagueFgPct != null
        ? `リーグ平均成功率 ${nbaQuizZoneFmtPct(board.leagueFgPct)}`
        : "試投が多い選手ほど候補になりやすい",
    ],
  };
}

function tryZoneBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const boards = zoneBoardsForDifficulty(pool, difficulty).filter(
    (z) => z.byPct.length >= 8
  );
  const board = pickOne(boards, state.rng);
  if (!board) return null;
  const rows = board.byPct;
  const askHigher = state.rng() > 0.3;
  let a = rows[0]!;
  let b = rows[1]!;
  let found = false;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const i = Math.floor(state.rng() * Math.min(rows.length, 20));
    const j = Math.floor(state.rng() * Math.min(rows.length, 20));
    if (i === j) continue;
    const x = rows[i]!;
    const y = rows[j]!;
    const gap = Math.abs(x.fgPct - y.fgPct);
    if (gap < 0.02) continue;
    if (difficulty === "easy" && gap < 0.06) continue;
    if (difficulty === "hard" && gap > 0.12) continue;
    a = x;
    b = y;
    found = true;
    break;
  }
  if (!found) return null;
  const key = `zn:b:${board.id}:${[a.playerId, b.playerId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  const higher = a.fgPct >= b.fgPct ? a : b;
  const lower = a.fgPct >= b.fgPct ? b : a;
  const correct = askHigher ? higher : lower;
  const zoneName = nbaQuizZoneLabel(board.id);
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? `今季 ${zoneName} の成功率が高いのはどっち？`
      : `今季 ${zoneName} の成功率が低いのはどっち？`,
    choices: shuffle(
      [
        {
          id: a.playerId,
          label: a.name,
          teamId: a.teamId,
          detail: nbaQuizZoneFmtPct(a.fgPct),
        },
        {
          id: b.playerId,
          label: b.name,
          teamId: b.teamId,
          detail: nbaQuizZoneFmtPct(b.fgPct),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${nbaQuizZoneFmtPct(correct.fgPct)}）`,
    hints: [
      board.leagueFgPct != null
        ? `リーグ平均成功率 ${nbaQuizZoneFmtPct(board.leagueFgPct)}`
        : "成功率の差を見る",
      `差はだいたい ${nbaQuizZoneFmtPct(Math.abs(a.fgPct - b.fgPct))}`,
      `${askHigher ? "高い" : "低い"}方はだいたい ${nbaQuizZoneFmtPct(correct.fgPct)}`,
    ],
  };
}

function trySeasonHigh(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const stats =
    difficulty === "easy"
      ? (["pts", "reb", "ast"] as const)
      : difficulty === "normal"
        ? (["pts", "reb", "ast", "fg3m"] as const)
        : LEAGUE_HUB_HIGH_STATS;
  const stat = pickOne([...stats], state.rng);
  if (!stat) return null;
  const rows = pool.highs?.[stat] ?? [];
  if (rows.length < 4) return null;
  const topN =
    difficulty === "easy" ? 6 : difficulty === "normal" ? 10 : 14;
  const slice = rows.slice(0, Math.min(topN, rows.length));
  const displayKey = (r: (typeof slice)[number]) => String(r.value);
  if (!hasSoleDisplayRank(slice, displayKey, 0)) return null;
  const correct = slice[0]!;
  const key = `hi:${stat}:${correct.playerId}:${correct.gameId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = pickUniquePlayerRows(
    slice.filter(
      (r) =>
        r.playerId !== correct.playerId && displayKey(r) !== displayKey(correct)
    ),
    3,
    state.rng,
    correct.playerId
  );
  if (distractors.length < 3) return null;
  const label = HIGH_STAT_LABEL[stat];
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `今季、1試合の${label}がいちばん多いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: `${r.value} vs ${r.oppAbbr}（${r.dateLabel}）`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${correct.value} vs ${correct.oppAbbr}・${correct.dateLabel}）`,
    hints: [
      `だいたい ${correct.value}`,
      `相手: ${correct.oppAbbr}`,
      `日付: ${correct.dateLabel}`,
    ],
  };
}

function tryCountBoard(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  kind: "pts30" | "doubleDouble" | "tripleDouble" | "pts20streak" | "ddStreak"
): NbaQuizQuestion | null {
  let rows: readonly LeagueHubCountRow[] = [];
  let prompt = "";
  let unit = "回";
  if (kind === "pts30") {
    rows = pool.counts?.pts30 ?? [];
    prompt = "今季、30得点以上の試合がいちばん多いのは？";
  } else if (kind === "doubleDouble") {
    rows = pool.counts?.doubleDouble ?? [];
    prompt = "今季、ダブルダブルがいちばん多いのは？";
  } else if (kind === "tripleDouble") {
    if (difficulty === "easy") return null;
    rows = pool.counts?.tripleDouble ?? [];
    prompt = "今季、トリプルダブルがいちばん多いのは？";
  } else if (kind === "pts20streak") {
    rows = pool.streaks?.pts20 ?? [];
    prompt = "今季、20得点以上の連続試合がいちばん長いのは？";
    unit = "試合";
  } else {
    if (difficulty === "easy") return null;
    rows = pool.streaks?.doubleDouble ?? [];
    prompt = "今季、ダブルダブル連続がいちばん長いのは？";
    unit = "試合";
  }
  if (rows.length < 4) return null;
  const topN =
    difficulty === "easy" ? 6 : difficulty === "normal" ? 10 : 14;
  const slice = rows.slice(0, Math.min(topN, rows.length));
  const correct = slice[0]!;
  const key = `cnt:${kind}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    slice.filter((r) => r.playerId !== correct.playerId),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: `${r.count}${unit}`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${correct.count}${unit}）`,
    hints: [
      `だいたい ${correct.count}${unit}`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
      "今季のレギュラー集計",
    ],
  };
}

function tryFormTrend(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  side: "hot" | "cold"
): NbaQuizQuestion | null {
  if (difficulty === "easy") return null;
  const rows = side === "hot" ? pool.hot ?? [] : pool.cold ?? [];
  if (rows.length < 4) return null;
  const slice = rows.slice(0, Math.min(8, rows.length));
  const correct = slice[0]!;
  const key = `form:${side}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    slice.filter((r) => r.playerId !== correct.playerId),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  const sign = correct.diff >= 0 ? "+" : "";
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      side === "hot"
        ? "直近5試合の得点が、それ以前よりいちばん伸びているのは？"
        : "直近5試合の得点が、それ以前よりいちばん落ちているのは？",
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: `${r.recent.toFixed(1)}（${r.diff >= 0 ? "+" : ""}${r.diff.toFixed(1)}）`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（直近 ${correct.recent.toFixed(1)} / 差 ${sign}${correct.diff.toFixed(1)}）`,
    hints: [
      `直近平均 だいたい ${correct.recent.toFixed(1)}`,
      `それ以前 だいたい ${correct.before.toFixed(1)}`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
    ],
  };
}

function tryPtsDelta(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty,
  side: "up" | "down"
): NbaQuizQuestion | null {
  if (difficulty === "easy") return null;
  const rows =
    side === "up" ? pool.ptsDelta?.up ?? [] : pool.ptsDelta?.down ?? [];
  if (rows.length < 4) return null;
  const slice = rows.slice(0, Math.min(8, rows.length));
  const correct = slice[0]!;
  const key = `ptd:${side}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    slice.filter((r) => r.playerId !== correct.playerId),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt:
      side === "up"
        ? "前季比で平均得点がいちばん上がったのは？"
        : "前季比で平均得点がいちばん下がったのは？",
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: `${r.prevPts.toFixed(1)} → ${r.pts.toFixed(1)}`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${correct.prevPts.toFixed(1)} → ${correct.pts.toFixed(1)}）`,
    hints: [
      `今季 だいたい ${correct.pts.toFixed(1)} PPG`,
      `前季 だいたい ${correct.prevPts.toFixed(1)} PPG`,
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
    ],
  };
}

function tryMilestone(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  if (difficulty === "easy") return null;
  const rows = (pool.milestones ?? []).filter((r) => r.gamesAway <= 25);
  if (rows.length < 4) return null;
  // 同じ節目に近い選手を集める
  const byTarget = new Map<string, LeagueHubMilestoneRow[]>();
  for (const r of rows) {
    const k = `${r.stat}:${r.target}`;
    const list = byTarget.get(k) ?? [];
    list.push(r);
    byTarget.set(k, list);
  }
  const groups = [...byTarget.values()].filter((g) => g.length >= 4);
  const group =
    groups.length > 0
      ? pickOne(groups, state.rng)
      : rows.slice(0, 8);
  if (!group || group.length < 4) return null;
  const sorted = [...group].sort((a, b) => a.gamesAway - b.gamesAway);
  const correct = sorted[0]!;
  const key = `ms:${correct.stat}:${correct.target}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    sorted.filter((r) => r.playerId !== correct.playerId),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const statLabel =
    MILESTONE_STAT_LABEL[correct.stat] ?? String(correct.stat);
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${statLabel} ${correct.target.toLocaleString()} にいちばん近いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: r.approx
          ? `あと約 ${r.remaining.toLocaleString()}`
          : `あと ${r.remaining.toLocaleString()}`,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（あと ${correct.remaining.toLocaleString()}・約 ${correct.gamesAway} 試合）`,
    hints: [
      `所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
      `残り だいたい ${correct.remaining.toLocaleString()}`,
      `あと約 ${correct.gamesAway} 試合ペース`,
    ],
  };
}

function scopeTeamIdOf(pool: NbaQuizGeneratePool): string | null {
  const id = (pool.scopeTeamId ?? "").trim();
  return id || null;
}

function teamNick(teamId: string): string {
  return getNbaTeamNicknameById(teamId) ?? nbaQuizTeamAbbr(teamId);
}

function tryScopedRosterHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const metrics =
    difficulty === "easy"
      ? TEAM_ROSTER_METRICS.slice(0, 3)
      : TEAM_ROSTER_METRICS;
  const metric = pickOne(metrics, state.rng);
  if (!metric) return null;
  const roster = nbaQuizPlayersOnTeam(pool.hubPlayers, teamId)
    .map((p) => ({
      p,
      value: p.m[metric.id],
    }))
    .filter(
      (x): x is { p: LeagueHubPlayer; value: number } =>
        typeof x.value === "number" && Number.isFinite(x.value)
    )
    .sort((a, b) => b.value - a.value);
  if (roster.length < 4) return null;
  const displayKey = (x: (typeof roster)[number]) => metric.fmt(x.value);
  if (!hasSoleDisplayRank(roster, displayKey, 0)) return null;
  const correct = roster[0]!;
  const key = `tm:ph:${teamId}:${metric.id}:${correct.p.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const correctKey = displayKey(correct);
  const distractors = shuffle(
    roster.slice(1).filter((x) => displayKey(x) !== correctKey),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${teamNick(teamId)} で今季 ${metric.label} がいちばん高いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((x) => ({
        id: x.p.playerId,
        label: x.p.name,
        teamId: x.p.teamId,
        detail: metric.fmt(x.value),
      })),
      state.rng
    ),
    correctChoiceId: correct.p.playerId,
    answerLabel: `${correct.p.name}（${metric.fmt(correct.value)}）`,
    hints: [
      `だいたい ${metric.fmt(correct.value)}`,
      `出場 ${correct.p.gp} 試合`,
      correct.p.name.split(" ")[0]
        ? `名前の頭: ${correct.p.name.split(" ")[0]!.slice(0, 1)}.`
        : "ロスター上位",
    ],
  };
}

function tryScopedRosterBinary(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const metrics =
    difficulty === "easy"
      ? TEAM_ROSTER_METRICS.slice(0, 3)
      : TEAM_ROSTER_METRICS;
  const metric = pickOne(metrics, state.rng);
  if (!metric) return null;
  const roster = nbaQuizPlayersOnTeam(pool.hubPlayers, teamId)
    .map((p) => ({
      p,
      value: p.m[metric.id],
    }))
    .filter(
      (x): x is { p: LeagueHubPlayer; value: number } =>
        typeof x.value === "number" && Number.isFinite(x.value)
    )
    .sort((a, b) => b.value - a.value);
  if (roster.length < 4) return null;
  const askHigher = state.rng() > 0.3;
  let a = roster[0]!;
  let b = roster[1]!;
  let found = false;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const i = Math.floor(state.rng() * Math.min(roster.length, 10));
    const j = Math.floor(state.rng() * Math.min(roster.length, 10));
    if (i === j) continue;
    const x = roster[i]!;
    const y = roster[j]!;
    const gap = Math.abs(x.value - y.value);
    if (gap < 0.3) continue;
    a = x;
    b = y;
    found = true;
    break;
  }
  if (!found) return null;
  const key = `tm:pb:${teamId}:${metric.id}:${[a.p.playerId, b.p.playerId].sort().join(":")}:${askHigher ? "h" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  const higher = a.value >= b.value ? a : b;
  const lower = a.value >= b.value ? b : a;
  const correct = askHigher ? higher : lower;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askHigher
      ? `${teamNick(teamId)} で今季 ${metric.label} が高いのはどっち？`
      : `${teamNick(teamId)} で今季 ${metric.label} が低いのはどっち？`,
    choices: shuffle(
      [
        {
          id: a.p.playerId,
          label: a.p.name,
          teamId: a.p.teamId,
          detail: metric.fmt(a.value),
        },
        {
          id: b.p.playerId,
          label: b.p.name,
          teamId: b.p.teamId,
          detail: metric.fmt(b.value),
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.p.playerId,
    answerLabel: `${correct.p.name}（${metric.fmt(correct.value)}）`,
    hints: [
      `${a.p.name} は出場 ${a.p.gp} 試合`,
      `${b.p.name} は出場 ${b.p.gp} 試合`,
      `差はだいたい ${metric.fmt(Math.abs(a.value - b.value))}`,
    ],
  };
}

function tryScopedTeamVs(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const self = pool.teams.find((t) => t.teamId === teamId);
  if (!self) return null;
  const others = pool.teams.filter((t) => t.teamId !== teamId);
  if (others.length < 3) return null;
  const askMore = state.rng() > 0.35;
  const opp = pickOne(
    others.filter((t) => t.wins !== self.wins),
    state.rng
  );
  if (!opp) return null;
  const key = `tm:tw:${teamId}:${opp.teamId}:${askMore ? "m" : "l"}`;
  if (state.usedKeys.has(key)) return null;
  const higher = self.wins > opp.wins ? self : opp;
  const lower = self.wins > opp.wins ? opp : self;
  const correct = askMore ? higher : lower;
  state.usedKeys.add(key);
  const selfName = teamLabel(self);
  const oppName = teamLabel(opp);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: askMore
      ? `${selfName} と ${oppName}、今季の勝利数が多いのはどっち？`
      : `${selfName} と ${oppName}、今季の勝利数が少ないのはどっち？`,
    choices: shuffle(
      [
        {
          id: self.teamId,
          label: selfName,
          teamId: self.teamId,
          detail: `${self.wins}-${self.losses}`,
        },
        {
          id: opp.teamId,
          label: oppName,
          teamId: opp.teamId,
          detail: `${opp.wins}-${opp.losses}`,
        },
      ],
      state.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamLabel(correct)}（${correct.wins}-${correct.losses}）`,
    hints: [
      `差は ${Math.abs(self.wins - opp.wins)} 勝`,
      `${askMore ? "多い" : "少ない"}方はだいたい ${correct.wins} 勝`,
      `もう一方はだいたい ${(correct.teamId === self.teamId ? opp : self).wins} 勝`,
    ],
  };
}

function tryScopedSalaryHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const rows = (pool.salaryPlayers ?? [])
    .filter((r) => r.teamId === teamId)
    .sort((a, b) => b.salary - a.salary);
  if (rows.length < 4) return null;
  const displayKey = (r: (typeof rows)[number]) =>
    nbaQuizFmtSalaryUsd(r.salary);
  if (!hasSoleDisplayRank(rows, displayKey, 0)) return null;
  const correct = rows[0]!;
  const key = `tm:sal:${teamId}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const correctKey = displayKey(correct);
  const distractors = shuffle(
    rows.slice(1).filter((r) => displayKey(r) !== correctKey),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${teamNick(teamId)} で今季の年俸がいちばん高いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: nbaQuizFmtSalaryUsd(r.salary),
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${nbaQuizFmtSalaryUsd(correct.salary)}）`,
    hints: [
      `だいたい ${nbaQuizFmtSalaryUsd(correct.salary)}`,
      correct.name.includes(" ")
        ? `姓の頭: ${correct.name.split(" ").slice(-1)[0]!.slice(0, 1)}.`
        : "ロスター上位の契約",
      "キャップヒット（Two-Way 除く）",
    ],
  };
}

function tryScopedZoneHighest(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const boards = zoneBoardsForDifficulty(pool, difficulty);
  const board = pickOne(boards, state.rng);
  if (!board) return null;
  const rows = board.byPct.filter((r) => r.teamId === teamId);
  if (rows.length < 3) return null;
  // 足りなければ byFga 側から補完せず、3 択でも可にするのは避けて 3 人+リーグ distractor 1
  let slice = [...rows].sort((a, b) => b.fgPct - a.fgPct);
  const pctKey = (r: (typeof slice)[number]) => nbaQuizZoneFmtPct(r.fgPct);
  if (slice.length >= 2 && !hasSoleDisplayRank(slice, pctKey, 0)) return null;
  if (slice.length < 4) {
    const fillers = board.byPct
      .filter((r) => r.teamId !== teamId)
      .slice(0, 4 - slice.length);
    if (slice.length + fillers.length < 4) return null;
    const correct = slice[0]!;
    const key = `tm:zn:${teamId}:${board.id}:${correct.playerId}`;
    if (state.usedKeys.has(key)) return null;
    const correctKey = pctKey(correct);
    const distractors = shuffle(
      [...slice.slice(1), ...fillers].filter(
        (r) => r.playerId !== correct.playerId && pctKey(r) !== correctKey
      ),
      state.rng
    ).slice(0, 3);
    if (distractors.length < 3) return null;
    const zoneName = nbaQuizZoneLabel(board.id);
    state.usedKeys.add(key);
    return {
      id: key,
      difficulty,
      kind: "choice",
      prompt: `${teamNick(teamId)} で ${zoneName} 成功率がいちばん高いのは？`,
      choices: shuffle(
        [correct, ...distractors].map((r) => ({
          id: r.playerId,
          label: r.name,
          teamId: r.teamId,
          detail: nbaQuizZoneFmtPct(r.fgPct),
        })),
        state.rng
      ),
      correctChoiceId: correct.playerId,
      answerLabel: `${correct.name}（${nbaQuizZoneFmtPct(correct.fgPct)}）`,
      hints: [
        `だいたい ${nbaQuizZoneFmtPct(correct.fgPct)}`,
        `試投 ${nbaQuizZoneFmtFga(correct.fga)} FGA/試合`,
        correct.name.includes(" ")
          ? `姓の頭: ${correct.name.split(" ").slice(-1)[0]!.slice(0, 1)}.`
          : "チーム内の上位",
      ],
    };
  }
  if (!hasSoleDisplayRank(slice, pctKey, 0)) return null;
  const correct = slice[0]!;
  const key = `tm:zn:${teamId}:${board.id}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const correctKey = pctKey(correct);
  const distractors = shuffle(
    slice.slice(1).filter((r) => pctKey(r) !== correctKey),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const zoneName = nbaQuizZoneLabel(board.id);
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${teamNick(teamId)} で ${zoneName} 成功率がいちばん高いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: nbaQuizZoneFmtPct(r.fgPct),
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${nbaQuizZoneFmtPct(correct.fgPct)}）`,
    hints: [
      `だいたい ${nbaQuizZoneFmtPct(correct.fgPct)}`,
      `試投 ${nbaQuizZoneFmtFga(correct.fga)} FGA/試合`,
      correct.name.includes(" ")
        ? `姓の頭: ${correct.name.split(" ").slice(-1)[0]!.slice(0, 1)}.`
        : "チーム内の上位",
    ],
  };
}

function tryScopedSeasonHigh(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const stats =
    difficulty === "easy"
      ? (["pts", "reb", "ast"] as const)
      : LEAGUE_HUB_HIGH_STATS;
  const stat = pickOne([...stats], state.rng);
  if (!stat) return null;
  const league = pool.highs?.[stat] ?? [];
  const onTeam = [...league.filter((r) => r.teamId === teamId)].sort(
    (a, b) => b.value - a.value
  );
  if (onTeam.length === 0) return null;
  const hiKey = (r: (typeof onTeam)[number]) => String(r.value);
  if (!hasSoleDisplayRank(onTeam, hiKey, 0)) return null;
  const correct = onTeam[0]!;
  const fromHighs = onTeam.filter(
    (r) => r.playerId !== correct.playerId && hiKey(r) !== hiKey(correct)
  );
  const seen = new Set(fromHighs.map((r) => r.playerId));
  const roster = (pool.rosterPlayers ?? []).filter(
    (p) => p.teamId === teamId && p.playerId !== correct.playerId && !seen.has(p.playerId)
  );
  const distractors = shuffle(
    [
      ...fromHighs,
      ...roster.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        teamId: p.teamId,
        value: 0,
        gameId: "",
        oppAbbr: "",
        dateLabel: "",
        pts: 0,
        reb: 0,
        ast: 0,
      })),
    ],
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const key = `tm:hi:${teamId}:${stat}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const label = HIGH_STAT_LABEL[stat];
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${teamNick(teamId)} で、今季1試合${label}がいちばん多いのは？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: r.value > 0 ? `${r.value}` : undefined,
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${correct.value}）`,
    hints: [
      `だいたい ${correct.value}`,
      correct.oppAbbr ? `vs ${correct.oppAbbr}` : "今季ハイ",
      correct.dateLabel ? `日付: ${correct.dateLabel}` : "1試合のピーク",
    ],
  };
}

function tryScopedCareer(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const teamId = scopeTeamIdOf(pool);
  if (!teamId) return null;
  const scopedPaths = nbaQuizCareerPathsForTeam(
    mergedCareerPaths(pool),
    teamId
  );
  if (scopedPaths.length === 0) return null;
  return tryCareerPath({ ...pool, careerPaths: scopedPaths }, state, difficulty);
}

function tryPriorSeasonTitle(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizQuestion | null {
  const prior = pool.priorSeasonLeaders ?? {};
  const seasons = Object.keys(prior).filter((s) => {
    const board = prior[s];
    return board && Object.keys(board).length > 0;
  });
  if (seasons.length === 0) return null;

  // 易しい帯は比較的近い季・PTS/REB/AST だけ
  const seasonPool =
    difficulty === "easy"
      ? seasons.slice(0, Math.min(3, seasons.length))
      : seasons;
  const season = pickOne(seasonPool, state.rng);
  if (!season) return null;
  const board = prior[season];
  if (!board) return null;

  const metricIds =
    difficulty === "easy"
      ? (["pts"] as const)
      : difficulty === "normal"
        ? (["pts", "reb", "ast"] as const)
        : NBA_QUIZ_PRIOR_METRICS;
  const available = metricIds.filter((id) => (board[id]?.length ?? 0) >= 4);
  const metricId = pickOne([...available], state.rng) as NbaQuizPriorMetricId | null;
  if (!metricId) return null;
  const rows = board[metricId]!;
  const meta = PRIOR_METRIC_META[metricId];
  const correct = rows[0]!;
  const key = `prior:${season}:${metricId}:${correct.playerId}`;
  if (state.usedKeys.has(key)) return null;
  const distractors = shuffle(
    rows.filter((r) => r.playerId !== correct.playerId).slice(0, 12),
    state.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  state.usedKeys.add(key);
  return {
    id: key,
    difficulty,
    kind: "choice",
    prompt: `${season} シーズンの${meta.title}（${meta.label}）は誰？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: playerLabel(r),
        teamId: r.teamId,
        detail: meta.fmt(r.value),
      })),
      state.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${playerLabel(correct)}（${meta.fmt(correct.value)}）`,
    hints: [
      `だいたい ${meta.fmt(correct.value)} ${meta.label}`,
      `当時の所属: ${getNbaTeamNicknameById(correct.teamId) ?? correct.teamId}`,
      correct.conference === "east"
        ? "当時は東"
        : correct.conference === "west"
          ? "当時は西"
          : "レギュラーシーズン集計",
    ],
  };
}

function pickFamily(
  difficulty: NbaQuizDifficulty,
  state: NbaQuizGenerateState,
  scoped: boolean
): NbaQuizFamily {
  const weights = {
    ...(scoped ? TEAM_FAMILY_WEIGHTS[difficulty] : FAMILY_WEIGHTS[difficulty]),
  };
  const recent = state.recentFamilies;
  // 直前と同じカテゴリは出さない
  const last = recent[recent.length - 1];
  if (last && weights[last] > 0) weights[last] = 0;
  // 直近2〜3個前は大きく下げる
  for (const fam of recent.slice(-3, -1)) {
    if (weights[fam] <= 0) continue;
    weights[fam] = Math.max(0, Math.floor(weights[fam] * 0.25));
  }
  const entries = (
    Object.entries(weights) as [NbaQuizFamily, number][]
  ).filter(([, w]) => w > 0);
  if (entries.length === 0) {
    return scoped ? "playerStat" : "guessWho";
  }
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = state.rng() * total;
  for (const [fam, w] of entries) {
    r -= w;
    if (r <= 0) return fam;
  }
  return entries[0]![0];
}

function reasoningCtx(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): NbaQuizReasoningCtx {
  return {
    difficulty,
    rng: state.rng,
    usedKeys: state.usedKeys,
    roster: pool.rosterPlayers ?? [],
    salaryPlayers: pool.salaryPlayers ?? [],
    careerPaths: mergedCareerPaths(pool),
    careerTrails: pool.careerTrails ?? [],
    careerMemberships: pool.careerMemberships ?? [],
    teams: pool.teams,
    highs: pool.highs,
    streaks: pool.streaks
      ? { pts20: pool.streaks.pts20 }
      : null,
    gameKit: pool.gameKit ?? null,
    scopeTeamId: pool.scopeTeamId,
  };
}

function generatorsForFamily(
  family: NbaQuizFamily,
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  difficulty: NbaQuizDifficulty
): Array<() => NbaQuizQuestion | null> {
  const scoped = Boolean(scopeTeamIdOf(pool));
  const rctx = () => reasoningCtx(pool, state, difficulty);
  if (scoped) {
    switch (family) {
      case "playerStat":
        return difficulty === "hard"
          ? [
              () => tryScopedRosterBinary(pool, state, difficulty),
              () => tryScopedRosterHighest(pool, state, difficulty),
            ]
          : [
              () => tryScopedRosterHighest(pool, state, difficulty),
              () => tryScopedRosterBinary(pool, state, difficulty),
            ];
      case "teamStat":
        return [() => tryScopedTeamVs(pool, state, difficulty)];
      case "career":
        if (difficulty === "easy") {
          return [() => tryScopedCareer(pool, state, difficulty)];
        }
        if (difficulty === "normal") {
          return [
            () => tryScopedCareer(pool, state, difficulty),
            () => tryCareerTrailQuiz(rctx()),
          ];
        }
        return [
          () => tryTeammateBothQuiz(rctx()),
          () => tryTeammateQuiz(rctx()),
          () => tryCareerTrailQuiz(rctx()),
          () => tryScopedCareer(pool, state, difficulty),
        ];
      case "award":
        return [];
      case "salary":
        if (difficulty === "easy") return [];
        return [
          () => tryScopedSalaryHighest(pool, state, difficulty),
          () => tryTeamPayrollBinary(pool, state, difficulty),
        ];
      case "shotZone":
        if (difficulty === "easy") return [];
        return [() => tryScopedZoneHighest(pool, state, difficulty)];
      case "seasonBoard":
        return [() => tryScopedSeasonHigh(pool, state, difficulty)];
      case "priorSeason":
        return [];
      case "guessWho":
        if (difficulty === "easy") {
          return [
          () => tryGuessFromStatsChoice(rctx()),
          () => tryGuessJersey(rctx()),
          () => tryGuessDraft(rctx()),
          () => tryGuessProfile(rctx()),
          () => tryGuessCareerAchievements(rctx()),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => tryGuessFromStatsChoice(rctx()),
          () => tryGuessDraft(rctx()),
          () => tryGuessProfile(rctx()),
          () => tryGuessJersey(rctx()),
          () => tryGuessCareerAchievements(rctx()),
        ];
      }
      return [
        () => tryGuessFromStatsChoice(rctx()),
        () => tryGuessDraft(rctx()),
        () => tryGuessProfile(rctx()),
        () => tryGuessCareerAchievements(rctx()),
      ];
    case "order":
      return [() => tryOrderQuiz(rctx())];
    case "oddOne":
      if (difficulty === "easy") {
        return [
          () => tryOddDraftClass(rctx()),
          () => tryOddCountry(rctx()),
          () => tryOddNotTopPick(rctx()),
          () => tryOddNeverMvp(rctx()),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => tryOddDraftClass(rctx()),
          () => tryOddCountry(rctx()),
          () => tryOddNotTopPick(rctx()),
          () => tryOddNeverOnTeam(rctx()),
          () => tryOddNeverMvp(rctx()),
          () => tryOddNeverChamp(rctx()),
        ];
      }
      return [
        () => tryOddNeverOnTeam(rctx()),
        () => tryOddDraftClass(rctx()),
        () => tryOddNotTopPick(rctx()),
        () => tryOddCountry(rctx()),
        () => tryOddNeverMvp(rctx()),
        () => tryOddNeverChamp(rctx()),
      ];
    case "franchise":
      if (difficulty === "hard") return [];
      return [() => tryFranchiseQuiz(rctx())];
    case "gameBoard":
      return [() => tryGameBoardQuiz(rctx())];
    case "visual":
      return [];
  }
  }
  switch (family) {
    case "playerStat":
      if (difficulty === "easy") {
        return [
          () => tryPlayerHighest(pool, state, difficulty, 1),
          () => tryPlayerBinary(pool, state, difficulty),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => tryPlayerBinary(pool, state, difficulty),
          () => tryPlayerHighest(pool, state, difficulty, 1),
          () => tryPlayerHighest(pool, state, difficulty, 2),
        ];
      }
      return [
        () => tryPlayerBinary(pool, state, difficulty),
        () => tryPlayerHighest(pool, state, difficulty, 2),
      ];
    case "teamStat":
      return [
        () => tryTeamBinary(pool, state, difficulty),
        () => tryTeamMetric(pool, state, difficulty),
        () => tryTeamWinsBinary(pool, state, difficulty),
      ];
    case "career":
      if (difficulty === "easy") {
        return [() => tryCareerPath(pool, state, difficulty)];
      }
      if (difficulty === "normal") {
        return [
          () => tryCareerPath(pool, state, difficulty),
          () => tryCareerTrailQuiz(rctx()),
        ];
      }
      return [
        () => tryTeammateBothQuiz(rctx()),
        () => tryTeammateQuiz(rctx()),
        () => tryCareerTrailQuiz(rctx()),
        () => tryCareerPath(pool, state, difficulty),
      ];
    case "award":
      // 歴代リング／通算1位／永久欠番などは出さない
      return [];
    case "salary":
      if (difficulty === "easy") return [];
      if (difficulty === "normal") {
        return [
          () => trySalaryBinary(pool, state, difficulty),
          () => trySalaryHighest(pool, state, difficulty, 1),
          () => tryTeamPayrollBinary(pool, state, difficulty),
        ];
      }
      return [
        () => trySalaryBinary(pool, state, difficulty),
        () => trySalaryHighest(pool, state, difficulty, 2),
        () => trySalaryValue(pool, state, difficulty, "best"),
        () => trySalaryValue(pool, state, difficulty, "worst"),
        () => tryTeamPayrollBinary(pool, state, difficulty),
      ];
    case "shotZone":
      if (difficulty === "easy") return [];
      return [
        () => tryZoneHighest(pool, state, difficulty, "pct"),
        () => tryZoneHighest(pool, state, difficulty, "fga"),
        () => tryZoneBinary(pool, state, difficulty),
      ];
    case "seasonBoard":
      if (difficulty === "easy") {
        return [
          () => trySeasonHigh(pool, state, difficulty),
          () => tryCountBoard(pool, state, difficulty, "pts30"),
          () => tryCountBoard(pool, state, difficulty, "doubleDouble"),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => trySeasonHigh(pool, state, difficulty),
          () => tryCountBoard(pool, state, difficulty, "pts30"),
          () => tryCountBoard(pool, state, difficulty, "doubleDouble"),
          () => tryCountBoard(pool, state, difficulty, "pts20streak"),
          () => tryPtsDelta(pool, state, difficulty, "up"),
          () => tryPtsDelta(pool, state, difficulty, "down"),
        ];
      }
      return [
        () => tryCountBoard(pool, state, difficulty, "tripleDouble"),
        () => tryCountBoard(pool, state, difficulty, "ddStreak"),
        () => tryFormTrend(pool, state, difficulty, "hot"),
        () => tryFormTrend(pool, state, difficulty, "cold"),
        () => tryMilestone(pool, state, difficulty),
        () => tryPtsDelta(pool, state, difficulty, "up"),
        () => tryPtsDelta(pool, state, difficulty, "down"),
      ];
    case "priorSeason":
      return [() => tryPriorSeasonTitle(pool, state, difficulty)];
    case "guessWho":
      if (difficulty === "easy") {
        return [
          () => tryGuessFromStatsChoice(rctx()),
          () => tryGuessJersey(rctx()),
          () => tryGuessDraft(rctx()),
          () => tryGuessProfile(rctx()),
          () => tryGuessCareerAchievements(rctx()),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => tryGuessFromStatsChoice(rctx()),
          () => tryGuessDraft(rctx()),
          () => tryGuessProfile(rctx()),
          () => tryGuessJersey(rctx()),
          () => tryGuessCareerAchievements(rctx()),
        ];
      }
      return [
        () => tryGuessFromStatsChoice(rctx()),
        () => tryGuessDraft(rctx()),
        () => tryGuessProfile(rctx()),
        () => tryGuessCareerAchievements(rctx()),
      ];
    case "order":
      return [() => tryOrderQuiz(rctx())];
    case "oddOne":
      if (difficulty === "easy") {
        return [
          () => tryOddDraftClass(rctx()),
          () => tryOddCountry(rctx()),
          () => tryOddNotTopPick(rctx()),
          () => tryOddNeverMvp(rctx()),
        ];
      }
      if (difficulty === "normal") {
        return [
          () => tryOddDraftClass(rctx()),
          () => tryOddCountry(rctx()),
          () => tryOddNotTopPick(rctx()),
          () => tryOddNeverOnTeam(rctx()),
          () => tryOddNeverMvp(rctx()),
          () => tryOddNeverChamp(rctx()),
        ];
      }
      return [
        () => tryOddNeverOnTeam(rctx()),
        () => tryOddDraftClass(rctx()),
        () => tryOddNotTopPick(rctx()),
        () => tryOddCountry(rctx()),
        () => tryOddNeverMvp(rctx()),
        () => tryOddNeverChamp(rctx()),
      ];
    case "franchise":
      if (difficulty === "hard") return [];
      return [() => tryFranchiseQuiz(rctx())];
    case "gameBoard":
      return [() => tryGameBoardQuiz(rctx())];
    case "visual":
      return [];
  }
}

export function createNbaQuizGenerateState(
  rng: () => number = Math.random
): NbaQuizGenerateState {
  return {
    questionIndex0: 0,
    usedKeys: new Set(),
    usedCareerIds: new Set(),
    usedAwardIds: new Set(),
    recentFamilies: [],
    recentPromptTags: [],
    recentShapes: [],
    recentAwardThemes: [],
    blockDiffs: new Map(),
    rng,
  };
}

/**
 * 次の1問を生成。失敗したら null（プール不足）。
 * 成功時は state.questionIndex0 を +1 する。
 */
function nbaQuizGenerateNextPass(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState,
  respectVariety: boolean
): NbaQuizQuestion | null {
  const difficulty = difficultyForIndex(state, state.questionIndex0);
  const scoped = Boolean(scopeTeamIdOf(pool));
  const catalog = scoped ? TEAM_FAMILIES : ALL_FAMILIES;

  const primary = pickFamily(difficulty, state, scoped);
  const rest = shuffle(
    catalog.filter((f) => f !== primary),
    state.rng
  );
  const families: NbaQuizFamily[] = [primary, ...rest];

  const recentTags = new Set(state.recentPromptTags.slice(-8));

  for (const family of families) {
    const gens = shuffle(
      generatorsForFamily(family, pool, state, difficulty),
      state.rng
    );
    for (const gen of gens) {
      for (let i = 0; i < 8; i += 1) {
        const q = gen();
        if (!q) continue;
        const tag = promptTagOf(q.id);
        // 直近と同じテンプレは避ける。種類が足りない最終手段だけ許す
        if (recentTags.has(tag) && (respectVariety || i < 6)) {
          state.usedKeys.delete(q.id);
          continue;
        }
        if (respectVariety && shouldDeferVariety(state, q.id)) {
          state.usedKeys.delete(q.id);
          continue;
        }
        const shape = questionShapeOf(q.id);
        state.questionIndex0 += 1;
        state.recentFamilies.push(family);
        if (state.recentFamilies.length > 8) {
          state.recentFamilies.splice(0, state.recentFamilies.length - 8);
        }
        state.recentPromptTags.push(tag);
        if (state.recentPromptTags.length > 12) {
          state.recentPromptTags.splice(0, state.recentPromptTags.length - 12);
        }
        state.recentShapes.push(shape);
        if (state.recentShapes.length > 12) {
          state.recentShapes.splice(0, state.recentShapes.length - 12);
        }
        if (shape === "highpts") state.usedKeys.add("high:pts:season");
        return q;
      }
    }
  }
  return null;
}

export function nbaQuizGenerateNext(
  pool: NbaQuizGeneratePool,
  state: NbaQuizGenerateState
): NbaQuizQuestion | null {
  return (
    nbaQuizGenerateNextPass(pool, state, true) ??
    nbaQuizGenerateNextPass(pool, state, false)
  );
}
