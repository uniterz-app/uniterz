/**
 * 推理・並べ替え・仲間外れ・フランチャイズ・試合結果系。
 * 既存スナップショットのみ（ビジュアル／手入力史は別）。
 */
import { getNbaTeamNicknameById } from "@/lib/nba-team-names";
import { championshipTeamForSeasonKey } from "@/lib/nba/playerAwards/nbaChampionshipTeams";
import { NBA_MVP_SEASON_WINNERS } from "@/lib/nba/playerAwards/nbaPlayerAwardSeasonWinners";
import { getNbaTeamFranchiseInfo } from "@/lib/nba/teamFranchise/nbaTeamFranchiseInfo";
import type { LeagueHubGameHigh } from "@/lib/nba/leagueHub/leagueHubTypes";
import type { NbaLeagueTeamStatRow } from "@/lib/predict/nbaLeagueTeamStatsMocks";
import { teamColorsNBA } from "@/lib/teams-nba";
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";
import { nbaQuizCareerPathMatchesHit } from "./nbaQuizCareerPaths";
import type {
  NbaQuizCareerMembership,
  NbaQuizCareerTrail,
} from "./nbaQuizCareerKit";
import type { NbaQuizDifficulty } from "./nbaQuizDifficulty";
import type { NbaQuizGameKit } from "./fetchNbaQuizGameKit";
import type { NbaQuizChoice, NbaQuizQuestion } from "./nbaQuizTypes";
import {
  nbaQuizFmtSalaryUsd,
  type NbaQuizSalaryPlayer,
} from "./nbaQuizSalaryPool";
import {
  nbaQuizRosterNameAliases,
  type NbaQuizRosterPlayer,
} from "./nbaQuizRosterPool";
import { nbaQuizTeamAbbr } from "./nbaQuizTeamScope";
import { nbaQuizHasSoleDisplayRank } from "./nbaQuizSoleRank";

type Rng = () => number;

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}

function pickOne<T>(arr: readonly T[], rng: Rng): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)] ?? null;
}

/** 選択肢の playerId / 表示名の重複を避ける */
function pickUniqueNamedPlayers<
  T extends { playerId: string; name: string },
>(
  rows: readonly T[],
  n: number,
  rng: Rng,
  excludePlayerId?: string,
  excludeName?: string
): T[] {
  const seenId = new Set<string>();
  const seenName = new Set<string>();
  if (excludePlayerId) seenId.add(String(excludePlayerId));
  const exName = excludeName?.trim().toLowerCase();
  if (exName) seenName.add(exName);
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

function pickUniqueRosterPlayers(
  rows: readonly NbaQuizRosterPlayer[],
  n: number,
  rng: Rng
): NbaQuizRosterPlayer[] {
  return pickUniqueNamedPlayers(rows, n, rng);
}

function teamNick(teamId: string): string {
  return getNbaTeamNicknameById(teamId) ?? nbaQuizTeamAbbr(teamId);
}

export type NbaQuizReasoningCtx = {
  difficulty: NbaQuizDifficulty;
  rng: Rng;
  usedKeys: Set<string>;
  roster: readonly NbaQuizRosterPlayer[];
  salaryPlayers: readonly NbaQuizSalaryPlayer[];
  careerPaths: readonly NbaQuizCareerPathItem[];
  careerTrails?: readonly NbaQuizCareerTrail[];
  careerMemberships?: readonly NbaQuizCareerMembership[];
  teams: readonly NbaLeagueTeamStatRow[];
  highs?: Partial<Record<"pts" | "reb" | "ast", readonly LeagueHubGameHigh[]>>;
  streaks?: {
    pts20: readonly { playerId: string; name: string; teamId: string; count: number }[];
  } | null;
  gameKit?: NbaQuizGameKit | null;
  scopeTeamId?: string | null;
};

function mark(
  ctx: NbaQuizReasoningCtx,
  key: string
): boolean {
  if (ctx.usedKeys.has(key)) return false;
  ctx.usedKeys.add(key);
  return true;
}

/** TEAM 部門は対象チームのロスターだけ */
function rosterForScope(
  ctx: NbaQuizReasoningCtx
): NbaQuizRosterPlayer[] {
  const tid = ctx.scopeTeamId?.trim() || null;
  if (!tid) return [...ctx.roster];
  return ctx.roster.filter((p) => p.teamId === tid);
}

function statsGuessPool(ctx: NbaQuizReasoningCtx): NbaQuizRosterPlayer[] {
  // easy は有名どころだけ（低得点ロール選手を出さない）
  const minGp =
    ctx.difficulty === "easy" ? 20 : ctx.difficulty === "normal" ? 12 : 8;
  const minPts =
    ctx.difficulty === "easy" ? 18 : ctx.difficulty === "normal" ? 12 : 8;
  return rosterForScope(ctx).filter(
    (p) => p.gp >= minGp && p.ppg >= minPts && (p.rpg >= 2 || p.apg >= 2)
  );
}

/** easy 向け: 知名度フィルタ（出場＋得点） */
function isRecognizable(
  p: NbaQuizRosterPlayer,
  difficulty: NbaQuizDifficulty
): boolean {
  if (difficulty === "easy") return p.gp >= 20 && p.ppg >= 15;
  if (difficulty === "normal") return p.gp >= 10 && p.ppg >= 8;
  return p.gp >= 5;
}

function uniqueStatsSig(p: NbaQuizRosterPlayer): string {
  return `${p.ppg.toFixed(1)}/${p.rpg.toFixed(1)}/${p.apg.toFixed(1)}`;
}

/** 問題文に既にある情報はヒントにしない */
function statsGuessHints(p: NbaQuizRosterPlayer): string[] {
  const out: string[] = [`所属: ${teamNick(p.teamId)}`];
  if (p.country) out.push(`出身: ${p.country}`);
  else if (p.draftYear != null) out.push(`${p.draftYear} 年ドラフト`);
  if (out.length < 3 && p.height) out.push(`身長 ${p.height}`);
  if (out.length < 3) out.push(`出場 ${p.gp} 試合`);
  return out.slice(0, 3);
}

function profileGuessHints(p: NbaQuizRosterPlayer): string[] {
  const out: string[] = [`今の所属: ${teamNick(p.teamId)}`];
  if (p.jerseyNumber) out.push(`背番号 ${p.jerseyNumber}`);
  if (out.length < 3 && p.ppg >= 1) {
    out.push(`今季だいたい ${p.ppg.toFixed(0)} PPG`);
  }
  if (out.length < 3 && p.draftNumber != null) {
    out.push(`全体 ${p.draftNumber} 位`);
  }
  if (out.length < 3 && p.college) out.push(p.college);
  if (out.length < 3) out.push(`出場 ${p.gp} 試合`);
  return out.slice(0, 3);
}

/** スタッツから選手当て（4択）— 易〜普通向け */
export function tryGuessFromStatsChoice(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const pool = statsGuessPool(ctx);
  const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
  if (pool.length < minN) return null;
  const correct = pickOne(pool, ctx.rng);
  if (!correct) return null;
  const sig = uniqueStatsSig(correct);
  if (pool.filter((p) => uniqueStatsSig(p) === sig).length > 1) return null;
  const key = `gw:statc:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    pool.filter((p) => p.playerId !== correct.playerId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${correct.ppg.toFixed(1)} PTS / ${correct.rpg.toFixed(1)} REB / ${correct.apg.toFixed(1)} AST\nこの選手は誰？（今季平均）`,
    choices: shuffle(
      [correct, ...distractors].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        // 出題中は非表示。終了レビュー用
        detail: `${p.ppg.toFixed(1)}/${p.rpg.toFixed(1)}/${p.apg.toFixed(1)}`,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: correct.name,
    hints: statsGuessHints(correct),
  };
}

/** スタッツから選手当て（名前入力）— 難向け */
export function tryGuessFromStats(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty === "easy") return null;
  const pool = statsGuessPool(ctx);
  if (pool.length < 8) return null;
  const correct = pickOne(pool, ctx.rng);
  if (!correct) return null;
  const sig = uniqueStatsSig(correct);
  if (pool.filter((p) => uniqueStatsSig(p) === sig).length > 1) return null;
  const key = `gw:stat:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const item = {
    id: key,
    path: "",
    playerIds: [correct.playerId],
    aliases: nbaQuizRosterNameAliases(correct),
    hints: statsGuessHints(correct),
  };
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "playerSearch",
    prompt: `${correct.ppg.toFixed(1)} PTS / ${correct.rpg.toFixed(1)} REB / ${correct.apg.toFixed(1)} AST\nこの選手は誰？（今季平均）`,
    checkPlayerHit: (hit) => nbaQuizCareerPathMatchesHit(item, hit),
    answerLabel: correct.name,
    hints: item.hints,
  };
}

/** 背番号当て */
export function tryGuessJersey(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  const teamId = ctx.scopeTeamId?.trim() || null;
  // 同チーム・同じ背番号の重複は捨てる（トレード直後の二重登録など）
  const uniqueOnTeamJersey = (
    rows: readonly NbaQuizRosterPlayer[]
  ): NbaQuizRosterPlayer[] => {
    const byKey = new Map<string, NbaQuizRosterPlayer[]>();
    for (const p of rows) {
      if (!p.jerseyNumber) continue;
      const k = `${p.teamId}:${p.jerseyNumber}`;
      const list = byKey.get(k) ?? [];
      list.push(p);
      byKey.set(k, list);
    }
    return [...byKey.values()]
      .filter((list) => list.length === 1)
      .map((list) => list[0]!);
  };

  let candidates = uniqueOnTeamJersey(
    ctx.roster.filter(
      (p) =>
        p.jerseyNumber &&
        isRecognizable(p, ctx.difficulty) &&
        (!teamId || p.teamId === teamId)
    )
  );
  if (candidates.length < 1) return null;
  const correct = pickOne(candidates, ctx.rng);
  if (!correct || !correct.jerseyNumber) return null;
  const key = `gw:jer:${correct.teamId}:${correct.jerseyNumber}`;
  if (!mark(ctx, key)) return null;

  // A: 同チーム・別背番号（「このチームの #N は誰」）
  // B: 他チーム・同じ背番号（「#N を着けているのはどのチームの誰」ではなく、チーム名付き設問のまま）
  // ※他チームの別番号を混ぜると、バッジだけ見れば正解が分かる／設問と矛盾する
  const sameTeamOthers = uniqueOnTeamJersey(
    ctx.roster.filter(
      (p) =>
        p.teamId === correct.teamId &&
        p.playerId !== correct.playerId &&
        p.jerseyNumber &&
        p.jerseyNumber !== correct.jerseyNumber
    )
  ).filter((p) => isRecognizable(p, ctx.difficulty) || ctx.difficulty === "hard");

  const sameNumberOthers = uniqueOnTeamJersey(
    ctx.roster.filter(
      (p) =>
        p.playerId !== correct.playerId &&
        p.teamId !== correct.teamId &&
        p.jerseyNumber === correct.jerseyNumber &&
        isRecognizable(p, ctx.difficulty)
    )
  );

  let distractors: NbaQuizRosterPlayer[] = [];
  let mode: "sameTeam" | "sameNumber" = "sameTeam";
  if (sameTeamOthers.length >= 3) {
    distractors = shuffle(sameTeamOthers, ctx.rng).slice(0, 3);
    mode = "sameTeam";
  } else if (!teamId && sameNumberOthers.length >= 3) {
    // リーグ部門だけ: 同じ番号の他チーム選手
    distractors = shuffle(sameNumberOthers, ctx.rng).slice(0, 3);
    mode = "sameNumber";
  } else {
    // 知名度を緩めて同チームから埋める（他チームの別番号は絶対に混ぜない）
    const relaxed = uniqueOnTeamJersey(
      ctx.roster.filter(
        (p) =>
          p.teamId === correct.teamId &&
          p.playerId !== correct.playerId &&
          p.jerseyNumber &&
          p.jerseyNumber !== correct.jerseyNumber
      )
    );
    distractors = shuffle(relaxed, ctx.rng).slice(0, 3);
    mode = "sameTeam";
  }
  if (distractors.length < 3) return null;

  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${teamNick(correct.teamId)} で背番号 ${correct.jerseyNumber} を着けているのは？`,
    choices: shuffle(
      [correct, ...distractors].map((p) => ({
        id: p.playerId,
        label: p.name,
        // 同チーム並べはバッジが全部同じでノイズ。番号違いモードは所属を出す
        teamId: mode === "sameNumber" ? p.teamId : undefined,
        detail:
          mode === "sameTeam"
            ? `#${p.jerseyNumber ?? "?"}`
            : `${teamNick(p.teamId)} #${p.jerseyNumber ?? "?"}`,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（#${correct.jerseyNumber}）`,
    hints: [
      correct.country
        ? `出身: ${correct.country}`
        : correct.draftYear != null
          ? `${correct.draftYear} 年ドラフト`
          : `出場 ${correct.gp} 試合`,
      correct.ppg >= 1
        ? `今季だいたい ${correct.ppg.toFixed(0)} PPG`
        : correct.height
          ? `身長 ${correct.height}`
          : `出場 ${correct.gp} 試合`,
      correct.height && correct.ppg >= 1
        ? `身長 ${correct.height}`
        : correct.draftNumber != null
          ? `ドラフト全体 ${correct.draftNumber} 位`
          : `出場 ${correct.gp} 試合`,
    ],
  };
}

/** ドラフト全体順位当て */
export function tryGuessDraft(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
  const maxPick =
    ctx.difficulty === "easy" ? 10 : ctx.difficulty === "normal" ? 30 : 60;
  // easy は新人が難しすぎるので少し前のドラフト年まで
  const maxYear =
    ctx.difficulty === "easy" ? 2022 : ctx.difficulty === "normal" ? 2024 : 2030;
  const minYear = ctx.difficulty === "easy" ? 2014 : 2012;
  const candidates = rosterForScope(ctx).filter(
    (p) =>
      p.draftYear != null &&
      p.draftNumber != null &&
      p.draftNumber >= 1 &&
      p.draftNumber <= maxPick &&
      p.draftYear >= minYear &&
      p.draftYear <= maxYear &&
      isRecognizable(p, ctx.difficulty)
  );
  if (candidates.length < minN) return null;
  const correct = pickOne(candidates, ctx.rng);
  if (!correct || correct.draftYear == null || correct.draftNumber == null) {
    return null;
  }
  // 同じ年・同じ全体順位は1人のはず
  const twins = candidates.filter(
    (p) =>
      p.draftYear === correct.draftYear &&
      p.draftNumber === correct.draftNumber
  );
  if (twins.length > 1) return null;
  const key = `gw:dr:${correct.draftYear}:${correct.draftNumber}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    candidates.filter((p) => p.playerId !== correct.playerId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const round =
    correct.draftRound != null ? `${correct.draftRound}巡目・` : "";
  const draftDetail = (p: NbaQuizRosterPlayer) => {
    if (p.draftYear == null || p.draftNumber == null) return undefined;
    return `${p.draftYear} · 全体 ${p.draftNumber} 位`;
  };
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${correct.draftYear} 年ドラフト ${round}全体 ${correct.draftNumber} 位は誰？`,
    choices: shuffle(
      [correct, ...distractors].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail: draftDetail(p),
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（全体 ${correct.draftNumber} 位）`,
    hints: [
      `今の所属: ${teamNick(correct.teamId)}`,
      correct.country
        ? `出身: ${correct.country}`
        : correct.height
          ? `身長 ${correct.height}`
          : `出場 ${correct.gp} 試合`,
      correct.ppg >= 1
        ? `今季だいたい ${correct.ppg.toFixed(0)} PPG`
        : correct.height
          ? `身長 ${correct.height}`
          : `出場 ${correct.gp} 試合`,
    ],
  };
}

/** プロフィールから当てる */
export function tryGuessProfile(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
  const candidates = rosterForScope(ctx).filter(
    (p) =>
      p.height &&
      p.country &&
      p.draftYear != null &&
      isRecognizable(p, ctx.difficulty)
  );
  if (candidates.length < minN) return null;
  const correct = pickOne(candidates, ctx.rng);
  if (!correct) return null;
  const key = `gw:pf:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    candidates.filter((p) => p.playerId !== correct.playerId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const draft =
    correct.draftYear != null
      ? `${correct.draftYear} 年ドラフト`
      : "ドラフト情報あり";
  const profileDetail = (p: NbaQuizRosterPlayer) => {
    const parts: string[] = [];
    if (p.height) parts.push(p.height);
    if (p.draftYear != null && p.draftNumber != null) {
      parts.push(`${p.draftYear} #${p.draftNumber}`);
    } else if (p.draftYear != null) {
      parts.push(`${p.draftYear}`);
    }
    return parts.length > 0 ? parts.join(" · ") : undefined;
  };
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `身長 ${correct.height} · ${draft} · ${correct.country} 出身\nこの選手は誰？`,
    choices: shuffle(
      [correct, ...distractors].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail: profileDetail(p),
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: correct.name,
    hints: profileGuessHints(correct),
  };
}

type OrderKind = "draft" | "salary" | "ppg" | "height" | "rings";

/**
 * 4人を値の大きい順に並べたとき、隣同士の差が minGap 以上になる組を探す。
 * easy は有名どころ＋差がはっきりしたものだけ出す。
 */
function pickFourOrderedByDesc<T>(
  pool: readonly T[],
  valueOf: (x: T) => number,
  minGap: number,
  rng: Rng,
  attempts = 40
): T[] | null {
  if (pool.length < 4) return null;
  for (let a = 0; a < attempts; a += 1) {
    const four = shuffle([...pool], rng).slice(0, 4);
    if (four.length < 4) return null;
    const sorted = [...four].sort((x, y) => valueOf(y) - valueOf(x));
    let ok = true;
    for (let i = 0; i < 3; i += 1) {
      if (valueOf(sorted[i]!) - valueOf(sorted[i + 1]!) < minGap - 1e-9) {
        ok = false;
        break;
      }
    }
    if (ok) return sorted;
  }
  // ランダムでダメなら、上位から間引き
  const ranked = [...pool].sort((x, y) => valueOf(y) - valueOf(x));
  for (let a = 0; a < attempts; a += 1) {
    const picks: T[] = [];
    let last = Number.POSITIVE_INFINITY;
    for (const p of shuffle(ranked, rng)) {
      const v = valueOf(p);
      if (last === Number.POSITIVE_INFINITY || last - v >= minGap - 1e-9) {
        picks.push(p);
        last = v;
        if (picks.length >= 4) break;
      }
    }
    if (picks.length >= 4) {
      return picks
        .slice(0, 4)
        .sort((x, y) => valueOf(y) - valueOf(x));
    }
  }
  return null;
}

/** 並べ替え（タップ順） */
export function tryOrderQuiz(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  // easy は身長・ドラフトを優先（PPG はスター級だけ通す）
  const kinds: OrderKind[] =
    ctx.difficulty === "easy"
      ? ["height", "draft", "ppg"]
      : ctx.difficulty === "normal"
        ? ["ppg", "height", "salary", "draft", "rings"]
        : ["draft", "salary", "ppg", "height", "rings"];
  const order = shuffle(kinds, ctx.rng);
  for (const kind of order) {
    const q = tryOrderKind(ctx, kind);
    if (q) return q;
  }
  return null;
}

function tryOrderKind(
  ctx: NbaQuizReasoningCtx,
  kind: OrderKind
): NbaQuizQuestion | null {
  let prompt = "";

  type Item = {
    id: string;
    label: string;
    teamId?: string;
    /** 表示用の1位ヒント */
    valueHint: string;
  };
  let items: Item[] = [];
  let yearForDraft: number | null = null;

  const scoped = Boolean(ctx.scopeTeamId?.trim());
  const scopedRoster = rosterForScope(ctx);
  const scopedSalary = (() => {
    const tid = ctx.scopeTeamId?.trim() || null;
    if (!tid) return [...ctx.salaryPlayers];
    return ctx.salaryPlayers.filter((p) => p.teamId === tid);
  })();

  if (kind === "draft") {
    const maxPick =
      ctx.difficulty === "easy" ? 10 : ctx.difficulty === "normal" ? 30 : 60;
    const minGap =
      ctx.difficulty === "easy" ? 4 : ctx.difficulty === "normal" ? 2 : 1;
    const maxYear =
      ctx.difficulty === "easy" ? 2022 : ctx.difficulty === "normal" ? 2024 : 2030;
    const minYear = ctx.difficulty === "easy" ? 2014 : 2012;
    const pool = scopedRoster.filter(
      (p) =>
        p.draftYear != null &&
        p.draftNumber != null &&
        p.draftYear >= minYear &&
        p.draftYear <= maxYear &&
        p.draftNumber >= 1 &&
        p.draftNumber <= maxPick &&
        isRecognizable(p, ctx.difficulty)
    );
    const years = shuffle(
      [...new Set(pool.map((p) => p.draftYear!))],
      ctx.rng
    );
    let four: NbaQuizRosterPlayer[] | null = null;
    for (const year of years) {
      const same = pool.filter((p) => p.draftYear === year);
      // value = -全体順位 → 大きいほど指名が早い。返り値は早い順
      const picked = pickFourOrderedByDesc(
        same,
        (p) => -(p.draftNumber ?? 99),
        minGap,
        ctx.rng
      );
      if (picked) {
        four = picked;
        yearForDraft = year;
        break;
      }
    }
    if (!four || four.length < 4) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      valueHint: `全体 ${p.draftNumber!} 位`,
    }));
    prompt = `${yearForDraft} 年ドラフト組を、指名が早い順にタップして並べろ`;
  } else if (kind === "salary") {
    const minSal =
      ctx.difficulty === "easy"
        ? 20_000_000
        : ctx.difficulty === "normal"
          ? scoped
            ? 5_000_000
            : 12_000_000
          : scoped
            ? 1_000_000
            : 5_000_000;
    const minGap =
      ctx.difficulty === "easy"
        ? 4_000_000
        : ctx.difficulty === "normal"
          ? 2_000_000
          : 500_000;
    const ranked = [...scopedSalary]
      .filter((p) => p.salary >= minSal)
      .sort((a, b) => b.salary - a.salary);
    const topN =
      ctx.difficulty === "easy" ? 20 : ctx.difficulty === "normal" ? 40 : 80;
    const pool = ranked.slice(0, Math.min(topN, ranked.length));
    const four = pickFourOrderedByDesc(
      pool,
      (p) => p.salary,
      minGap,
      ctx.rng
    );
    if (!four) return null;
    items = four.map((p) => {
      // ペイロール行の team は移籍・デッドマネーでズレることがある → 今のロスター優先
      const rosterTeam = scopedRoster.find(
        (r) => r.playerId === p.playerId
      )?.teamId;
      return {
        id: p.playerId,
        label: p.name,
        teamId: rosterTeam ?? p.teamId,
        valueHint: nbaQuizFmtSalaryUsd(p.salary),
      };
    });
    prompt = "次の選手を、今季年俸が高い順にタップして並べろ";
  } else if (kind === "ppg") {
    // easy: 得点上位だけ・隣同士 3.0+ 差。ロール選手の並べ替えは出さない
    const minPpg =
      ctx.difficulty === "easy"
        ? scoped
          ? 14
          : 20
        : ctx.difficulty === "normal"
          ? scoped
            ? 8
            : 14
          : scoped
            ? 3
            : 10;
    const minGp =
      ctx.difficulty === "easy" ? (scoped ? 10 : 20) : scoped ? 3 : 10;
    const minGap =
      ctx.difficulty === "easy" ? 3.5 : ctx.difficulty === "normal" ? 1.5 : 0.6;
    const ranked = scopedRoster
      .filter((p) => p.gp >= minGp && p.ppg >= minPpg)
      .sort((a, b) => b.ppg - a.ppg);
    const topN =
      ctx.difficulty === "easy" ? 25 : ctx.difficulty === "normal" ? 50 : 100;
    const pool = ranked.slice(0, Math.min(topN, ranked.length));
    const four = pickFourOrderedByDesc(pool, (p) => p.ppg, minGap, ctx.rng);
    if (!four) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      valueHint: `${p.ppg.toFixed(1)} PPG`,
    }));
    prompt = "次の選手を、今季 PPG が高い順にタップして並べろ";
  } else if (kind === "height") {
    // 身長: 知名度のある選手（出場＋得点）＋ cm 差
    const minGp =
      ctx.difficulty === "easy" ? (scoped ? 5 : 20) : scoped ? 1 : 10;
    const minPpg =
      ctx.difficulty === "easy" ? (scoped ? 6 : 12) : scoped ? 0 : 5;
    const minGapCm =
      ctx.difficulty === "easy" ? 5 : ctx.difficulty === "normal" ? 3 : 2;
    const ranked = scopedRoster
      .filter(
        (p) =>
          p.heightCm != null && p.gp >= minGp && p.ppg >= minPpg
      )
      .sort((a, b) => (b.heightCm ?? 0) - (a.heightCm ?? 0));
    const topN =
      ctx.difficulty === "easy" ? 40 : ctx.difficulty === "normal" ? 80 : 120;
    const pool = ranked.slice(0, Math.min(topN, ranked.length));
    const four = pickFourOrderedByDesc(
      pool,
      (p) => p.heightCm ?? 0,
      minGapCm,
      ctx.rng
    );
    if (!four) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      valueHint: p.height ?? `${p.heightCm}cm`,
    }));
    prompt = "次の選手を、身長が高い順にタップして並べろ";
  } else if (kind === "rings") {
    const rows = careerRingRows(ctx).filter((r) => r.rings != null);
    const byRings = new Map<number, typeof rows>();
    for (const r of rows) {
      const n = r.rings!;
      const list = byRings.get(n) ?? [];
      list.push(r);
      byRings.set(n, list);
    }
    const distinct = [...byRings.keys()].sort((a, b) => b - a);
    if (distinct.length < 4) return null;
    const pickedCounts = shuffle(distinct, ctx.rng).slice(0, 4).sort((a, b) => b - a);
    const four = pickedCounts
      .map((n) => pickOne(byRings.get(n) ?? [], ctx.rng))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    if (four.length < 4) return null;
    items = four.map((r) => ({
      id: r.playerId,
      label: r.name,
      teamId: r.teamId,
      valueHint: `${r.rings} 回`,
    }));
    prompt = "次の選手を、優勝回数が多い順にタップして並べろ";
  } else {
    return null;
  }

  const correctIds = items.map((i) => i.id);
  const correctKey = correctIds.join(">");
  const key = `ord:${kind}:${correctKey}`;
  if (!mark(ctx, key)) return null;
  const first = items[0]!;
  const last = items[3]!;
  const firstTeam = first.teamId ? teamNick(first.teamId) : null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "order",
    prompt,
    choices: shuffle(
      items.map((i) => ({
        id: i.id,
        label: i.label,
        teamId: i.teamId,
        // 出題中の並び替え UI は detail を出さない。終了レビュー用（年俸・PPG 等）
        detail: i.valueHint,
      })),
      ctx.rng
    ),
    correctOrderIds: correctIds,
    answerLabel: items
      .map((i) => `${i.label}（${i.valueHint}）`)
      .join(" → "),
    hints: [
      firstTeam
        ? `1位の所属は ${firstTeam}`
        : kind === "draft" && yearForDraft != null
          ? `${yearForDraft} 年組`
          : `4位は ${last.valueHint}`,
      `1位は ${first.valueHint}`,
      `先頭は ${first.label}`,
    ],
  };
}

/** 全体1位指名ではない仲間外れ */
export function tryOddNotTopPick(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const withDraft = rosterForScope(ctx).filter(
    (p) => p.draftNumber != null && isRecognizable(p, ctx.difficulty)
  );
  const tops = withDraft.filter((p) => p.draftNumber === 1);
  const others = withDraft.filter((p) => {
    if (p.draftNumber == null || p.draftNumber === 1) return false;
    // easy は「全体2〜10位の有名選手」を外れに（37位などは出さない）
    if (ctx.difficulty === "easy") return p.draftNumber >= 2 && p.draftNumber <= 10;
    if (ctx.difficulty === "normal") return p.draftNumber <= 30;
    return true;
  });
  if (tops.length < 3 || others.length < 1) return null;
  const three = shuffle(tops, ctx.rng).slice(0, 3);
  const odd = pickOne(others, ctx.rng);
  if (!odd) return null;
  const key = `odd:top1:${odd.playerId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: "次のうち、ドラフト全体1位ではない選手は？",
    choices: shuffle(
      [...three, odd].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail:
          p.draftNumber != null
            ? `全体 ${p.draftNumber} 位`
            : undefined,
      })),
      ctx.rng
    ),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（全体 ${odd.draftNumber} 位）`,
    hints: [
      `外れの所属: ${teamNick(odd.teamId)}`,
      odd.draftYear != null
        ? `外れは ${odd.draftYear} 年ドラフト`
        : odd.country
          ? `外れの出身: ${odd.country}`
          : `外れは全体 ${odd.draftNumber} 位級`,
      `外れは全体 ${odd.draftNumber} 位`,
    ],
  };
}

/** 出身国の仲間外れ */
export function tryOddCountry(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const withCountry = rosterForScope(ctx).filter(
    (p) => p.country && isRecognizable(p, ctx.difficulty)
  );
  const byCountry = new Map<string, NbaQuizRosterPlayer[]>();
  for (const p of withCountry) {
    const c = p.country!;
    const list = byCountry.get(c) ?? [];
    list.push(p);
    byCountry.set(c, list);
  }
  const majors = [...byCountry.entries()].filter(([, list]) => list.length >= 3);
  if (majors.length < 1) return null;
  const [country, classmates] = pickOne(majors, ctx.rng)!;
  const three = shuffle(classmates, ctx.rng).slice(0, 3);
  const outsiders = withCountry.filter((p) => p.country !== country);
  const odd = pickOne(outsiders, ctx.rng);
  if (!odd || three.length < 3) return null;
  const key = `odd:cty:${country}:${odd.playerId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `次のうち、${country} 出身ではない選手は？`,
    choices: shuffle(
      [...three, odd].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail: p.country ?? undefined,
      })),
      ctx.rng
    ),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（${odd.country}）`,
    hints: [
      `外れの所属: ${teamNick(odd.teamId)}`,
      odd.draftYear != null
        ? `外れは ${odd.draftYear} 年ドラフト`
        : odd.ppg >= 1
          ? `外れはだいたい ${odd.ppg.toFixed(0)} PPG`
          : "出身国が1人だけ違う",
      `外れの出身: ${odd.country}`,
    ],
  };
}

/** 同じドラフトクラスの仲間外れ */
export function tryOddDraftClass(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const maxYear =
    ctx.difficulty === "easy" ? 2022 : ctx.difficulty === "normal" ? 2024 : 2030;
  const minYear = ctx.difficulty === "easy" ? 2014 : 2012;
  const withDraft = rosterForScope(ctx).filter(
    (p) =>
      p.draftYear != null &&
      p.draftYear >= minYear &&
      p.draftYear <= maxYear &&
      isRecognizable(p, ctx.difficulty)
  );
  const byYear = new Map<number, NbaQuizRosterPlayer[]>();
  for (const p of withDraft) {
    const y = p.draftYear!;
    const list = byYear.get(y) ?? [];
    list.push(p);
    byYear.set(y, list);
  }
  const years = [...byYear.entries()].filter(([, list]) => list.length >= 3);
  if (years.length < 2) return null;
  const [year, classmates] = pickOne(years, ctx.rng)!;
  const three = pickUniqueRosterPlayers(classmates, 3, ctx.rng);
  if (three.length < 3) return null;
  const usedIds = new Set(three.map((p) => p.playerId));
  const usedNames = new Set(three.map((p) => p.name.trim().toLowerCase()));
  const outsiders = withDraft.filter((p) => {
    if (p.draftYear === year) return false;
    if (usedIds.has(p.playerId)) return false;
    const n = p.name.trim().toLowerCase();
    if (n && usedNames.has(n)) return false;
    return true;
  });
  const odd = pickOne(outsiders, ctx.rng);
  if (!odd) return null;
  const key = `odd:dy:${year}:${odd.playerId}`;
  if (!mark(ctx, key)) return null;
  const four = shuffle([...three, odd], ctx.rng);
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: "次のうち、同じドラフト年ではない選手は？",
    choices: four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      detail: p.draftYear != null ? `${p.draftYear} 年` : undefined,
    })),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（${odd.draftYear} 年）ほかは ${year} 年`,
    hints: [
      `多数派は ${year} 年ドラフト`,
      `外れの所属: ${teamNick(odd.teamId)}`,
      odd.draftYear != null
        ? `外れは ${odd.draftYear} 年`
        : odd.country
          ? `外れの出身: ${odd.country}`
          : "1人だけ別クラス",
    ],
  };
}

/** そのチームに所属したことがない（移籍パス） */
export function tryOddNeverOnTeam(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const abbrTarget = ctx.scopeTeamId
    ? nbaQuizTeamAbbr(ctx.scopeTeamId)
    : pickOne(
        ["LAL", "BOS", "GSW", "MIA", "CHI", "NYK", "PHI", "MIL"],
        ctx.rng
      );
  if (!abbrTarget) return null;
  const paths = ctx.careerPaths;
  if (paths.length < 8) return null;
  const been = paths.filter((p) =>
    p.path.split("→").some((x) => x.trim().toUpperCase() === abbrTarget)
  );
  const never = paths.filter(
    (p) =>
      !p.path.split("→").some((x) => x.trim().toUpperCase() === abbrTarget)
  );
  if (been.length < 3 || never.length < 1) return null;
  const three = shuffle(been, ctx.rng).slice(0, 3);
  const odd = pickOne(never, ctx.rng);
  if (!odd) return null;
  const key = `odd:tm:${abbrTarget}:${odd.id}`;
  if (!mark(ctx, key)) return null;
  const four = shuffle([...three, odd], ctx.rng);
  const label = (p: NbaQuizCareerPathItem) => p.aliases[0] ?? p.id;
  return {
    id: key,
    difficulty: ctx.difficulty === "easy" ? "normal" : ctx.difficulty,
    kind: "choice",
    prompt: `次のうち、${abbrTarget} に所属したことがない選手は？`,
    choices: four.map((p) => ({
      id: p.id,
      label: label(p),
      detail: p.path,
    })),
    correctChoiceId: odd.id,
    answerLabel: `${label(odd)}（${odd.path}）`,
    hints: (() => {
      const hops = odd.path
        .split("→")
        .map((x) => x.trim())
        .filter(Boolean);
      const first = hops[0] ?? "?";
      const last = hops[hops.length - 1] ?? first;
      return [
        hops.length >= 2
          ? `外れのパスは ${first} → …`
          : `外れの主な所属は ${first}`,
        last !== first ? `いま（または最後）は ${last}` : `パス: ${odd.path}`,
        itemHintsFromCareer(odd),
      ];
    })(),
  };
}

function itemHintsFromCareer(item: NbaQuizCareerPathItem): string {
  const h = item.hints.find(
    (x) => x.trim() && !/チーム$|^最初は|^いま（または最後）は/.test(x)
  );
  return h ?? "名前の頭文字を思い出す";
}

type FranchiseInfo = NonNullable<ReturnType<typeof getNbaTeamFranchiseInfo>>;

/** フランチャイズ：HC / アリーナ / 優勝回数（TEAM は対象チーム固定） */
export function tryFranchiseQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const teamIds = ctx.scopeTeamId
    ? [ctx.scopeTeamId]
    : ctx.teams.map((t) => t.teamId);
  const infos = teamIds
    .map((id) => getNbaTeamFranchiseInfo(id))
    .filter((x): x is FranchiseInfo => Boolean(x));
  if (infos.length < 1) return null;

  const modes = ["hc", "arena", "titles"] as const;
  const order = shuffle([...modes], ctx.rng);

  for (const mode of order) {
    const q =
      mode === "hc"
        ? franchiseHc(ctx, infos)
        : mode === "arena"
          ? franchiseArena(ctx, infos)
          : franchiseTitles(ctx, infos);
    if (q) return q;
  }
  return null;
}

function franchiseHc(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const byCoach = new Map<string, FranchiseInfo>();
  for (const i of infos) {
    const name = i.headCoach.trim();
    if (!name || byCoach.has(name)) continue;
    byCoach.set(name, i);
  }
  const unique = [...byCoach.values()];
  if (unique.length < 4 && !ctx.scopeTeamId) return null;
  if (ctx.scopeTeamId) {
    const correct = infos[0];
    if (!correct) return null;
    // リーグ全体から distractor HC
    const all = [
      ...new Map(
        (ctx.teams ?? [])
          .map((t) => getNbaTeamFranchiseInfo(t.teamId))
          .filter((x): x is FranchiseInfo => Boolean(x))
          .map((i) => [i.headCoach, i] as const)
      ).values(),
    ];
    const distractors = shuffle(
      all.filter((i) => i.teamId !== correct.teamId),
      ctx.rng
    ).slice(0, 3);
    if (distractors.length < 3) return null;
    const key = `fr:hc:${correct.teamId}`;
    if (!mark(ctx, key)) return null;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: `${teamNick(correct.teamId)} の現ヘッドコーチは？`,
      choices: shuffle(
        [correct, ...distractors].map((i) => ({
          id: i.headCoach,
          label: i.headCoach,
        })),
        ctx.rng
      ),
      correctChoiceId: correct.headCoach,
      answerLabel: correct.headCoach,
      hints: franchiseHcHints(correct),
    };
  }
  const correct = pickOne(unique, ctx.rng)!;
  const key = `fr:hc:${correct.teamId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    unique.filter((i) => i.teamId !== correct.teamId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${teamNick(correct.teamId)} の現ヘッドコーチは？`,
    choices: shuffle(
      [correct, ...distractors].map((i) => ({
        id: i.headCoach,
        label: i.headCoach,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.headCoach,
    answerLabel: correct.headCoach,
    hints: franchiseHcHints(correct),
  };
}

function franchiseHcHints(info: FranchiseInfo): string[] {
  return [
    `就任 ${info.headCoachSinceYear} 年〜`,
    `本拠: ${info.city}`,
    info.arena ? `アリーナ: ${info.arena}` : `優勝 ${info.championships} 回`,
  ];
}

function franchiseArena(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const pool = infos.filter((i) => i.arena.trim());
  if (ctx.scopeTeamId) {
    const correct = pool[0];
    if (!correct) return null;
    const all = (ctx.teams ?? [])
      .map((t) => getNbaTeamFranchiseInfo(t.teamId))
      .filter((x): x is FranchiseInfo => Boolean(x?.arena?.trim()));
    const byArena = new Map(all.map((i) => [i.arena, i] as const));
    const distractors = shuffle(
      [...byArena.values()].filter((i) => i.teamId !== correct.teamId),
      ctx.rng
    ).slice(0, 3);
    if (distractors.length < 3) return null;
    const key = `fr:arena:${correct.teamId}`;
    if (!mark(ctx, key)) return null;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: `${teamNick(correct.teamId)} の本拠アリーナは？`,
      choices: shuffle(
        [correct, ...distractors].map((i) => ({
          id: i.arena,
          label: i.arena,
        })),
        ctx.rng
      ),
      correctChoiceId: correct.arena,
      answerLabel: correct.arena,
      hints: franchiseArenaHints(correct),
    };
  }
  if (pool.length < 4) return null;
  const byArena = new Map<string, FranchiseInfo>();
  for (const i of pool) {
    if (!byArena.has(i.arena)) byArena.set(i.arena, i);
  }
  const unique = [...byArena.values()];
  if (unique.length < 4) return null;
  const correct = pickOne(unique, ctx.rng)!;
  const key = `fr:arena:${correct.teamId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    unique.filter((i) => i.teamId !== correct.teamId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${teamNick(correct.teamId)} の本拠アリーナは？`,
    choices: shuffle(
      [correct, ...distractors].map((i) => ({
        id: i.arena,
        label: i.arena,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.arena,
    answerLabel: correct.arena,
    hints: franchiseArenaHints(correct),
  };
}

function franchiseArenaHints(info: FranchiseInfo): string[] {
  return [
    `都市: ${info.city}`,
    `HC: ${info.headCoach}`,
    info.championships > 0
      ? `優勝 ${info.championships} 回`
      : `就任HC ${info.headCoachSinceYear} 年〜`,
  ];
}

function franchiseTitles(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  if (ctx.scopeTeamId) {
    const correct = infos[0];
    if (!correct) return null;
    const n = correct.championships;
    const opts = new Set<number>([n]);
    // 近い回数を distractor に
    for (const d of [n - 2, n - 1, n + 1, n + 2, n + 3, 0, 1, 2, 3, 5, 6, 17, 18]) {
      if (d >= 0 && d !== n) opts.add(d);
      if (opts.size >= 4) break;
    }
    const choices = shuffle([...opts].slice(0, 4), ctx.rng);
    if (choices.length < 4 || !choices.includes(n)) return null;
    const key = `fr:titles:${correct.teamId}`;
    if (!mark(ctx, key)) return null;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: `${teamNick(correct.teamId)} の NBA 優勝回数は？`,
      choices: choices.map((c) => ({
        id: String(c),
        label: `${c} 回`,
      })),
      correctChoiceId: String(n),
      answerLabel: `${n} 回`,
      hints: franchiseTitleCountHints(correct),
    };
  }
  // 「いちばん多い」は毎回同じ答えになるので出さない
  const modes = ["count", "eq", "never", "order"] as const;
  for (const mode of shuffle([...modes], ctx.rng)) {
    const q =
      mode === "count"
        ? franchiseTitleCount(ctx, infos)
        : mode === "eq"
          ? franchiseTitleEq(ctx, infos)
          : mode === "never"
            ? franchiseTitleNever(ctx, infos)
            : franchiseTitleOrder(ctx, infos);
    if (q) return q;
  }
  return null;
}

/** 回数当て: チーム名は問題文にあるので、都市・HC ではなく優勝の手がかり */
function franchiseTitleCountHints(info: FranchiseInfo): string[] {
  const hints: string[] = [];
  if (info.formerNames.length > 0) {
    hints.push("移転・改名前の優勝も含むフランチャイズ通算");
  }
  if (info.lastChampionshipSeasonKey) {
    hints.push(`直近優勝: ${info.lastChampionshipSeasonKey}`);
  } else {
    hints.push(`創設は ${info.foundedYear} 年`);
  }
  const n = info.championships;
  if (n >= 10) hints.push("優勝は 10 回以上");
  else if (n >= 6) hints.push("優勝は 6 回以上");
  else if (n >= 3) hints.push("優勝は 3 回以上");
  else if (n >= 1) hints.push("優勝は 3 回未満");
  if (hints.length < 3) {
    hints.push(info.conference === "east" ? "東のチーム" : "西のチーム");
  }
  if (hints.length < 3) {
    hints.push(`${info.divisionLabel.ja}地区`);
  }
  return hints.slice(0, 3);
}

/** 回数からチーム当て: 都市は答えそのものになりやすい */
function franchiseTitleEqHints(info: FranchiseInfo): string[] {
  return [
    info.conference === "east" ? "東のチーム" : "西のチーム",
    `${info.divisionLabel.ja}地区`,
    info.lastChampionshipSeasonKey
      ? `直近優勝: ${info.lastChampionshipSeasonKey}`
      : `創設は ${info.foundedYear} 年`,
  ];
}

function franchiseTitleCount(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const withTitles = infos.filter((i) => i.championships > 0);
  const pool = withTitles.length >= 1 ? withTitles : infos;
  const correct = pickOne(pool, ctx.rng);
  if (!correct) return null;
  const n = correct.championships;
  const opts = new Set<number>([n]);
  for (const d of [n - 2, n - 1, n + 1, n + 2, n + 3, 0, 1, 2, 3, 5, 6, 7, 17, 18]) {
    if (d >= 0 && d !== n) opts.add(d);
    if (opts.size >= 4) break;
  }
  const choices = shuffle([...opts].slice(0, 4), ctx.rng);
  if (choices.length < 4 || !choices.includes(n)) return null;
  const key = `fr:tcnt:${correct.teamId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${teamNick(correct.teamId)} の NBA 優勝回数は？`,
    choices: choices.map((c) => ({
      id: String(c),
      label: `${c} 回`,
    })),
    correctChoiceId: String(n),
    answerLabel: `${n} 回`,
    hints: franchiseTitleCountHints(correct),
  };
}

function franchiseTitleEq(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const byN = new Map<number, FranchiseInfo[]>();
  for (const info of infos) {
    if (info.championships <= 0) continue;
    const list = byN.get(info.championships) ?? [];
    list.push(info);
    byN.set(info.championships, list);
  }
  const unique = [...byN.entries()].filter(([, list]) => list.length === 1);
  if (unique.length < 1) return null;
  const [n, withN] = pickOne(unique, ctx.rng)!;
  const correct = withN[0]!;
  const without = infos.filter((i) => i.teamId !== correct.teamId);
  if (without.length < 3) return null;
  const key = `fr:teq:${n}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(without, ctx.rng).slice(0, 3);
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `NBA 優勝が ${n} 回のフランチャイズは？`,
    choices: shuffle(
      [correct, ...distractors].map((i) => ({
        id: i.teamId,
        label: teamNick(i.teamId),
        teamId: i.teamId,
        detail: `${i.championships} 回`,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamNick(correct.teamId)}（${n} 回）`,
    hints: franchiseTitleEqHints(correct),
  };
}

function franchiseTitleNever(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const won = infos.filter((i) => i.championships > 0);
  const never = infos.filter((i) => i.championships === 0);
  if (won.length < 3 || never.length < 1) return null;
  const three = shuffle(won, ctx.rng).slice(0, 3);
  const odd = pickOne(never, ctx.rng);
  if (!odd) return null;
  const key = `fr:tnever:${odd.teamId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: "次のうち、NBA 優勝したことがないフランチャイズは？",
    choices: shuffle(
      [...three, odd].map((i) => ({
        id: i.teamId,
        label: teamNick(i.teamId),
        teamId: i.teamId,
        detail: `${i.championships} 回`,
      })),
      ctx.rng
    ),
    correctChoiceId: odd.teamId,
    answerLabel: `${teamNick(odd.teamId)}（0 回）`,
    hints: [
      odd.conference === "east" ? "東のチーム" : "西のチーム",
      `${odd.divisionLabel.ja}地区`,
      `創設は ${odd.foundedYear} 年`,
    ],
  };
}

function franchiseTitleOrder(
  ctx: NbaQuizReasoningCtx,
  infos: FranchiseInfo[]
): NbaQuizQuestion | null {
  const byN = new Map<number, FranchiseInfo[]>();
  for (const info of infos) {
    const list = byN.get(info.championships) ?? [];
    list.push(info);
    byN.set(info.championships, list);
  }
  const distinct = [...byN.keys()].sort((a, b) => b - a);
  if (distinct.length < 4) return null;
  const picked = shuffle(distinct, ctx.rng).slice(0, 4).sort((a, b) => b - a);
  const four = picked
    .map((n) => pickOne(byN.get(n) ?? [], ctx.rng))
    .filter((i): i is FranchiseInfo => Boolean(i));
  if (four.length < 4) return null;
  const key = `fr:tord:${four.map((i) => i.teamId).join(">")}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "order",
    prompt: "次のフランチャイズを、優勝回数が多い順にタップして並べろ",
    choices: shuffle(
      four.map((i) => ({
        id: i.teamId,
        label: teamNick(i.teamId),
        teamId: i.teamId,
        detail: `${i.championships} 回`,
      })),
      ctx.rng
    ),
    correctOrderIds: four.map((i) => i.teamId),
    answerLabel: four
      .map((i) => `${teamNick(i.teamId)}（${i.championships} 回）`)
      .join(" → "),
    hints: [
      `1位は ${four[0]!.championships} 回`,
      `最下位は ${four[3]!.championships} 回`,
      `2位は ${four[1]!.championships} 回`,
    ],
  };
}

function scorerName(row: {
  firstName: string;
  lastName: string;
}): string {
  return `${row.firstName} ${row.lastName}`.trim();
}

/** TEAM 部門: そのチーム内の今季1試合ハイだけ（リーグ全体の得点王などは出さない） */
function tryScopedGameBoardQuiz(
  ctx: NbaQuizReasoningCtx,
  teamId: string
): NbaQuizQuestion | null {
  const stats =
    ctx.difficulty === "easy"
      ? (["pts"] as const)
      : (["pts", "reb", "ast"] as const);
  const stat = pickOne([...stats], ctx.rng);
  if (!stat) return null;
  const label =
    stat === "pts" ? "得点" : stat === "reb" ? "リバウンド" : "アシスト";
  const onTeam = [...(ctx.highs?.[stat] ?? [])]
    .filter((r) => r.teamId === teamId)
    .sort((a, b) => b.value - a.value);
  if (onTeam.length < 1) return null;
  if (onTeam.length >= 2 && onTeam[0]!.value === onTeam[1]!.value) return null;
  const correct = onTeam[0]!;
  const key = `gm:tmhi:${teamId}:${stat}:${correct.playerId}`;
  if (!mark(ctx, key)) return null;

  const fromHighs = onTeam.filter(
    (r) => r.playerId !== correct.playerId && r.value !== correct.value
  );
  const seen = new Set(fromHighs.map((r) => r.playerId));
  const fromRoster = rosterForScope(ctx)
    .filter((p) => p.playerId !== correct.playerId && !seen.has(p.playerId))
    .map(
      (p): LeagueHubGameHigh => ({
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
      })
    );
  const distractors = shuffle([...fromHighs, ...fromRoster], ctx.rng).slice(
    0,
    3
  );
  if (distractors.length < 3) return null;

  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${teamNick(teamId)} で、今季1試合の最高${label}は誰？`,
    choices: shuffle(
      [correct, ...distractors].map((r) => ({
        id: r.playerId,
        label: r.name,
        teamId: r.teamId,
        detail: r.value > 0 ? `${r.value}` : undefined,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（${correct.value}）`,
    hints: [
      correct.oppAbbr ? `vs ${correct.oppAbbr}` : `日付: ${correct.dateLabel || "今季"}`,
      correct.dateLabel ? `日付: ${correct.dateLabel}` : "今季の1試合ハイ",
      `だいたい ${correct.value}`,
    ],
  };
}

/** 直近試合日の得点王・点差・連勝（game kit）。無ければ今季ハイ／勝利数へ */
export function tryGameBoardQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const scopeId = ctx.scopeTeamId?.trim() || null;
  if (scopeId) return tryScopedGameBoardQuiz(ctx, scopeId);

  const kit = ctx.gameKit;
  const modes =
    ctx.difficulty === "easy"
      ? (["dayScorer", "liveStreak", "wins", "high50"] as const)
      : ctx.difficulty === "normal"
        ? (["dayScorer", "margin", "liveStreak", "wins", "high50"] as const)
        : (["margin", "dayScorer", "high50", "wins"] as const);
  const mode = pickOne([...modes], ctx.rng);
  if (!mode) return null;

  if (mode === "dayScorer" && kit && kit.topScorers.length >= 4) {
    const correct = kit.topScorers[0]!;
    const key = `gm:day:${kit.latestDateKey}:${correct.playerId}`;
    if (!mark(ctx, key)) return null;
    const distractors = shuffle(kit.topScorers.slice(1), ctx.rng).slice(0, 3);
    if (distractors.length < 3) return null;
    const dateLabel = kit.latestDateKey ?? "直近";
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: `${dateLabel}（東部）の試合で、いちばん得点したのは誰？`,
      choices: shuffle(
        [correct, ...distractors].map((r) => ({
          id: r.playerId,
          label: scorerName(r),
          teamId: r.teamId,
          detail: `${r.value} pts`,
        })),
        ctx.rng
      ),
      correctChoiceId: correct.playerId,
      answerLabel: `${scorerName(correct)}（${correct.value}）`,
      hints: [
        `vs ${correct.oppAbbr}`,
        correct.teamAbbr,
        `だいたい ${correct.value} 点`,
      ],
    };
  }

  if (mode === "margin" && kit && kit.biggestMargins.length >= 1) {
    const correct = kit.biggestMargins[0]!;
    const key = `gm:mg:${correct.gameId}`;
    if (!mark(ctx, key)) return null;
    const others = kit.biggestMargins.slice(1);
    const teamPool = shuffle(
      ctx.teams.filter((t) => t.teamId !== correct.winnerTeamId),
      ctx.rng
    ).slice(0, 3);
    if (teamPool.length < 3) return null;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt:
        kit.latestDateKey
          ? `${kit.latestDateKey}（東部）で、いちばん大差で勝ったのは？`
          : "直近の試合日で、いちばん大差で勝ったのは？",
      choices: shuffle(
        [
          {
            id: correct.winnerTeamId,
            label: teamNick(correct.winnerTeamId),
            teamId: correct.winnerTeamId,
            detail: `${correct.winnerScore}-${correct.loserScore}`,
          },
          ...teamPool.map((t) => ({
            id: t.teamId,
            label: teamNick(t.teamId),
            teamId: t.teamId,
          })),
        ],
        ctx.rng
      ),
      correctChoiceId: correct.winnerTeamId,
      answerLabel: `${teamNick(correct.winnerTeamId)}（+${correct.margin}）`,
      hints: [
        `相手は ${teamNick(correct.loserTeamId)}`,
        `点差 ${correct.margin}`,
        others[0]
          ? `次点級は ${teamNick(others[0].winnerTeamId)}`
          : "スコア差が大きい",
      ],
    };
  }

  if (mode === "liveStreak" && kit && kit.winStreaks.length >= 4) {
    const correct = kit.winStreaks[0]!;
    const key = `gm:stk:${correct.teamId}:${correct.count}`;
    if (!mark(ctx, key)) return null;
    const distractors = shuffle(kit.winStreaks.slice(1), ctx.rng).slice(0, 3);
    if (distractors.length < 3) return null;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: "いま連勝が最も長いチームは？",
      choices: shuffle(
        [correct, ...distractors].map((t) => ({
          id: t.teamId,
          label: teamNick(t.teamId),
          teamId: t.teamId,
          detail: `${t.count} 連勝`,
        })),
        ctx.rng
      ),
      correctChoiceId: correct.teamId,
      answerLabel: `${teamNick(correct.teamId)}（${correct.count} 連勝）`,
      hints: [
        `だいたい ${correct.count} 連勝`,
        (() => {
          const row = ctx.teams.find((t) => t.teamId === correct.teamId);
          return row
            ? `${row.wins}-${row.losses}`
            : "いま勢いがあるチーム";
        })(),
        (() => {
          const row = ctx.teams.find((t) => t.teamId === correct.teamId);
          return row?.conference === "east"
            ? "東"
            : row?.conference === "west"
              ? "西"
              : "連勝中";
        })(),
      ],
    };
  }

  if (mode === "high50" || (!kit?.topScorers.length && mode === "dayScorer")) {
    const rows = [...(ctx.highs?.pts ?? [])]
      .filter((r) => r.value >= 50)
      .sort((a, b) => b.value - a.value);
    if (rows.length < 1) {
      // fall through to wins
    } else if (rows.length >= 2 && rows[0]!.value === rows[1]!.value) {
      // 表示上同率の最高得点は出さない
    } else {
      const correct = rows[0]!;
      const key = `gm:50:${correct.playerId}:${correct.gameId}`;
      if (!mark(ctx, key)) return null;
      const distractors = pickUniqueNamedPlayers(
        (ctx.highs?.pts ?? []).filter(
          (r) => r.playerId !== correct.playerId && r.value !== correct.value
        ),
        3,
        ctx.rng,
        correct.playerId,
        correct.name
      );
      if (distractors.length < 3) return null;
      return {
        id: key,
        difficulty: ctx.difficulty,
        kind: "choice",
        prompt:
          rows.length === 1
            ? "今季、50 得点以上を記録したのは誰？"
            : "今季、1試合の最高得点を記録したのは誰？",
        choices: shuffle(
          [correct, ...distractors].map((r) => ({
            id: r.playerId,
            label: r.name,
            teamId: r.teamId,
            detail: `${r.value} pts`,
          })),
          ctx.rng
        ),
        correctChoiceId: correct.playerId,
        answerLabel: `${correct.name}（${correct.value}）`,
        hints: [
          `vs ${correct.oppAbbr}`,
          correct.dateLabel,
          `だいたい ${correct.value} 点`,
        ],
      };
    }
  }

  const rows = [...ctx.teams].sort(
    (a, b) => b.wins - a.wins || b.winPct - a.winPct
  );
  if (rows.length < 4) return null;
  const winsKey = (t: (typeof rows)[number]) => String(t.wins);
  const canFirst = nbaQuizHasSoleDisplayRank(rows, winsKey, 0);
  const canSecond = nbaQuizHasSoleDisplayRank(rows, winsKey, 1);
  let wantSecond = mode === "wins" && ctx.rng() > 0.55;
  if (wantSecond && !canSecond) wantSecond = false;
  if (!wantSecond && !canFirst) {
    if (!canSecond) return null;
    wantSecond = true;
  }
  const rankIndex = wantSecond ? 1 : 0;
  const correct = rows[rankIndex]!;
  const key = wantSecond
    ? `gm:wins2:${correct.teamId}`
    : `gm:wins1:${correct.teamId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    rows.filter((t) => t.teamId !== correct.teamId && t.wins !== correct.wins),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: wantSecond
      ? "今季、勝利数が 2 番目に多いチームは？"
      : "今季、勝利数が最も多いチームは？",
    choices: shuffle(
      [correct, ...distractors].map((t) => ({
        id: t.teamId,
        label: teamNick(t.teamId),
        teamId: t.teamId,
        detail: `${t.wins}-${t.losses}`,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.teamId,
    answerLabel: `${teamNick(correct.teamId)}（${correct.wins}-${correct.losses}）`,
    hints: [
      `${correct.wins} 勝前後`,
      correct.conference === "east" ? "東" : "西",
      wantSecond ? "1位の次" : "勝率1位級",
    ],
  };
}

/** チームカラー見本からチーム当て（ロゴ無し・easy 寄り） */
export function tryTeamColorQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty === "hard") return null;
  const teamIds = (
    ctx.scopeTeamId
      ? [ctx.scopeTeamId]
      : ctx.teams.map((t) => t.teamId)
  ).filter((id) => Boolean(teamColorsNBA[id]));
  if (teamIds.length < 4) return null;
  const correctId = pickOne(teamIds, ctx.rng);
  if (!correctId) return null;
  const colors = teamColorsNBA[correctId];
  if (!colors?.primary) return null;
  const key = `vis:col:${correctId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    teamIds.filter((id) => id !== correctId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: "このチームカラーはどのチーム？",
    visual: {
      kind: "teamColors",
      primary: colors.primary,
      secondary: colors.secondary ?? null,
    },
    choices: shuffle(
      [correctId, ...distractors].map((id) => ({
        id,
        label: teamNick(id),
        teamId: id,
      })),
      ctx.rng
    ),
    correctChoiceId: correctId,
    answerLabel: teamNick(correctId),
    hints: [
      (() => {
        const row = ctx.teams.find((t) => t.teamId === correctId);
        return row?.conference === "east"
          ? "東のチーム"
          : row?.conference === "west"
            ? "西のチーム"
            : colors.secondary
              ? "2 色セット"
              : "メインカラーに注目";
      })(),
      `都市っぽいヒント: ${getNbaTeamFranchiseInfo(correctId)?.city ?? teamNick(correctId)}`,
      `頭文字: ${teamNick(correctId).slice(0, 1)}`,
    ],
  };
}

/** 直近シーズンの得点推移バー → 誰？（hard） */
export function tryCareerTrailQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty === "easy") return null;
  const minSeasons = ctx.difficulty === "normal" ? 3 : 4;
  const scopeIds = ctx.scopeTeamId?.trim()
    ? new Set(rosterForScope(ctx).map((p) => p.playerId))
    : null;
  const trails = (ctx.careerTrails ?? []).filter((t) => {
    if (t.pts.length < minSeasons) return false;
    if (!hasRealPlayerName(t.name, t.playerId)) return false;
    if (scopeIds && !scopeIds.has(t.playerId)) return false;
    if (!careerTrailSeasonsConsecutive(t)) return false;
    return true;
  });
  if (trails.length < 4) return null;
  const eligible = trails.filter((t) => {
    if (
      trails.some(
        (other) =>
          other.playerId !== t.playerId && careerTrailsTooClose(t, other)
      )
    ) {
      return false;
    }
    const peak = careerTrailPeak(t);
    const similarN = trails.filter(
      (other) =>
        other.playerId !== t.playerId &&
        Math.abs(careerTrailPeak(other) - peak) <= 4.5
    ).length;
    return similarN >= 3;
  });
  const correct = pickOne(eligible, ctx.rng);
  if (!correct) return null;
  const peak = careerTrailPeak(correct);
  const similar = trails.filter(
    (t) =>
      t.playerId !== correct.playerId &&
      Math.abs(careerTrailPeak(t) - peak) <= 4.5
  );
  const distractors = pickUniqueNamedPlayers(
    similar,
    3,
    ctx.rng,
    correct.playerId,
    correct.name
  );
  if (distractors.length < 3) return null;
  const key = `cr:trail:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const max = Math.max(...correct.pts.map((p) => p.value), 1);
  const firstSeason = correct.pts[0]!.seasonStart;
  const lastSeason = correct.pts[correct.pts.length - 1]!.seasonStart;
  const span = `${seasonShort(firstSeason)}〜${seasonShort(lastSeason)}`;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${span} のレギュラー PPG の推移は誰？`,
    visual: {
      kind: "bars",
      bars: correct.pts.map((p) => ({
        label: seasonShort(p.seasonStart),
        value: p.value,
        ratio: p.value / max,
      })),
    },
    choices: shuffle(
      [correct, ...distractors].map((t) => ({
        id: t.playerId,
        label: t.name,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: correct.name,
    hints: [
      `最新季 ${correct.pts[correct.pts.length - 1]?.value.toFixed(1) ?? "?"} PPG`,
      (() => {
        const first = correct.pts[0]?.value ?? 0;
        const last = correct.pts[correct.pts.length - 1]?.value ?? 0;
        if (last > first + 1.5) return "全体として上昇気味";
        if (first > last + 1.5) return "全体として下降気味";
        return "ほぼ横ばい寄り";
      })(),
      (() => {
        const roster = ctx.roster.find((p) => p.playerId === correct.playerId);
        return roster
          ? `今の所属: ${teamNick(roster.teamId)}`
          : `${correct.pts.length} シーズン分`;
      })(),
    ],
  };
}

function seasonShort(seasonStart: number): string {
  return `${String(seasonStart).slice(2)}-${String(seasonStart + 1).slice(2)}`;
}

function careerTrailSeasonsConsecutive(t: NbaQuizCareerTrail): boolean {
  for (let i = 1; i < t.pts.length; i += 1) {
    if (t.pts[i]!.seasonStart !== t.pts[i - 1]!.seasonStart + 1) return false;
  }
  return t.pts.length > 0;
}

function careerTrailPeak(t: NbaQuizCareerTrail): number {
  return Math.max(...t.pts.map((p) => p.value), 0);
}

function careerTrailsTooClose(
  a: NbaQuizCareerTrail,
  b: NbaQuizCareerTrail
): boolean {
  const bBySeason = new Map(b.pts.map((p) => [p.seasonStart, p.value]));
  let overlap = 0;
  for (const p of a.pts) {
    const other = bBySeason.get(p.seasonStart);
    if (other == null) continue;
    overlap += 1;
    if (Math.abs(p.value - other) > 0.6) return false;
  }
  return overlap >= 3;
}

function hasRealPlayerName(name: string, playerId: string): boolean {
  const n = name.trim();
  if (!n) return false;
  if (/^player\s+\d+$/i.test(n)) return false;
  if (n === playerId) return false;
  return true;
}

/** 一度でも同じチームで同シーズンにプレーしたか（hard） */
export function tryTeammateQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty !== "hard") return null;
  const scopeId = ctx.scopeTeamId?.trim() || null;
  const scopeRosterIds = scopeId
    ? new Set(rosterForScope(ctx).map((p) => p.playerId))
    : null;
  const members = (ctx.careerMemberships ?? []).filter((m) => {
    if (!hasRealPlayerName(m.name, m.playerId)) return false;
    // TEAM 部門: 今のロスター選手を軸にする（リーグ全体の無関係な組を避ける）
    if (scopeRosterIds && !scopeRosterIds.has(m.playerId)) return false;
    return true;
  });
  if (members.length < 8) return null;
  const focal = pickOne(
    members.filter((m) => m.keys.length >= 3),
    ctx.rng
  );
  if (!focal) return null;
  const focalKeys = new Set(focal.keys);
  const teammates = members.filter(
    (m) =>
      m.playerId !== focal.playerId &&
      m.keys.some((k) => focalKeys.has(k))
  );
  const never = members.filter(
    (m) =>
      m.playerId !== focal.playerId &&
      !m.keys.some((k) => focalKeys.has(k))
  );
  if (teammates.length < 1 || never.length < 3) return null;
  const correct = pickOne(teammates, ctx.rng);
  if (!correct) return null;
  const key = `cr:tm:${focal.playerId}:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(never, ctx.rng).slice(0, 3);
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${focal.name} と、同じチーム・同じシーズンでプレーしたことがあるのは？`,
    choices: shuffle(
      [correct, ...distractors].map((m) => ({
        id: m.playerId,
        label: m.name,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: correct.name,
    hints: [
      (() => {
        const shared = correct.keys.find((k) => focalKeys.has(k));
        if (!shared) return `${focal.name} の所属歴を思い出す`;
        // keys = `${seasonStart}:${teamId}`
        const teamId = shared.split(":")[1] ?? "";
        return teamId
          ? `重なったチームは ${teamNick(teamId)} 級`
          : `${focal.name} の所属歴を思い出す`;
      })(),
      (() => {
        const roster = ctx.roster.find((p) => p.playerId === correct.playerId);
        return roster
          ? `正解候補の今の所属: ${teamNick(roster.teamId)}`
          : "一度でも同じチーム・季なら正解";
      })(),
      (() => {
        const roster = ctx.roster.find((p) => p.playerId === focal.playerId);
        return roster
          ? `${focal.name} はいま ${teamNick(roster.teamId)}`
          : "移籍前後も探す";
      })(),
    ],
  };
}

function seasonKeyFromStart(seasonStart: number): string {
  return `${seasonStart}-${String(seasonStart + 1).slice(2)}`;
}

function mvpCountByPlayerId(): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of NBA_MVP_SEASON_WINNERS) {
    const id = String(row.playerId);
    out.set(id, (out.get(id) ?? 0) + 1);
  }
  return out;
}

type CareerRingRow = {
  playerId: string;
  name: string;
  teamId?: string;
  rings: number | null;
};

/** 2005-06 以降の優勝だけ判定できる。それ以前からいてリング0なら不明 */
function ringsFromMembership(keys: readonly string[]): number | null {
  if (keys.length === 0) return null;
  let earliest = Number.POSITIVE_INFINITY;
  const won = new Set<string>();
  for (const key of keys) {
    const [startRaw, teamId] = key.split(":");
    const start = Number(startRaw);
    if (!Number.isFinite(start) || !teamId) continue;
    earliest = Math.min(earliest, start);
    const seasonKey = seasonKeyFromStart(start);
    const champ = championshipTeamForSeasonKey(seasonKey);
    if (champ && champ.teamId === teamId) won.add(seasonKey);
  }
  if (!Number.isFinite(earliest)) return null;
  if (won.size > 0) return won.size;
  if (earliest >= 2005) return 0;
  return null;
}

function careerRingRows(ctx: NbaQuizReasoningCtx): CareerRingRow[] {
  const scopeIds = ctx.scopeTeamId?.trim()
    ? new Set(rosterForScope(ctx).map((p) => p.playerId))
    : null;
  const rosterById = new Map(ctx.roster.map((p) => [p.playerId, p]));
  const out: CareerRingRow[] = [];
  for (const m of ctx.careerMemberships ?? []) {
    if (!hasRealPlayerName(m.name, m.playerId)) continue;
    if (scopeIds && !scopeIds.has(m.playerId)) continue;
    const roster = rosterById.get(m.playerId);
    if (roster && !isRecognizable(roster, ctx.difficulty) && ctx.difficulty !== "hard") {
      continue;
    }
    out.push({
      playerId: m.playerId,
      name: roster?.name ?? m.name,
      teamId: roster?.teamId,
      rings: ringsFromMembership(m.keys),
    });
  }
  return out;
}

/** MVP回数・優勝・ドラフトから選手を当てる */
export function tryGuessCareerAchievements(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const mvp = mvpCountByPlayerId();
  const ringsById = new Map(
    careerRingRows(ctx).map((r) => [r.playerId, r.rings] as const)
  );
  const pool = rosterForScope(ctx).filter((p) => {
    if (!isRecognizable(p, ctx.difficulty)) return false;
    if (p.draftYear == null || p.draftNumber == null) return false;
    const mvpN = mvp.get(p.playerId) ?? 0;
    const rings = ringsById.get(p.playerId);
    return mvpN > 0 || (rings != null && rings > 0);
  });
  if (pool.length < 4) return null;

  const signature = (p: NbaQuizRosterPlayer): string => {
    const mvpN = mvp.get(p.playerId) ?? 0;
    const rings = ringsById.get(p.playerId);
    return `${mvpN}|${rings ?? "x"}|${p.draftYear}|${p.draftNumber}`;
  };
  const unique = pool.filter(
    (p) => pool.filter((o) => signature(o) === signature(p)).length === 1
  );
  const correct = pickOne(unique, ctx.rng);
  if (!correct || correct.draftYear == null || correct.draftNumber == null) {
    return null;
  }
  const key = `gw:ach:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const distractors = pickUniqueRosterPlayers(
    pool.filter((p) => p.playerId !== correct.playerId),
    3,
    ctx.rng
  );
  if (distractors.length < 3) return null;
  const mvpN = mvp.get(correct.playerId) ?? 0;
  const rings = ringsById.get(correct.playerId);
  const bits = [
    mvpN > 0 ? `MVP ${mvpN}回` : "MVPなし",
    rings != null ? `優勝 ${rings}回` : null,
    `${correct.draftYear}年ドラフト全体${correct.draftNumber}位`,
  ].filter((x): x is string => Boolean(x));
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: `${bits.join(" · ")}\nこの選手は誰？`,
    choices: shuffle(
      [correct, ...distractors].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail:
          p.draftYear != null && p.draftNumber != null
            ? `${p.draftYear} · 全体 ${p.draftNumber} 位`
            : undefined,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: correct.name,
    hints: [
      `今の所属: ${teamNick(correct.teamId)}`,
      correct.country ? `出身: ${correct.country}` : `出場 ${correct.gp} 試合`,
      correct.ppg >= 1
        ? `今季だいたい ${correct.ppg.toFixed(0)} PPG`
        : correct.height
          ? `身長 ${correct.height}`
          : `背番号 ${correct.jerseyNumber ?? "?"}`,
    ],
  };
}

/** MVP未受賞の仲間外れ。受賞歴は 2008-09 以降の現行ロスターで足りる */
export function tryOddNeverMvp(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const mvp = mvpCountByPlayerId();
  const roster = rosterForScope(ctx).filter((p) =>
    isRecognizable(p, ctx.difficulty)
  );
  const winners = roster.filter((p) => (mvp.get(p.playerId) ?? 0) > 0);
  const never = roster.filter((p) => (mvp.get(p.playerId) ?? 0) === 0);
  if (winners.length < 3 || never.length < 1) return null;
  const three = pickUniqueRosterPlayers(winners, 3, ctx.rng);
  if (three.length < 3) return null;
  const used = new Set(three.map((p) => p.playerId));
  const odd = pickOne(
    never.filter((p) => !used.has(p.playerId)),
    ctx.rng
  );
  if (!odd) return null;
  const key = `odd:mvp:${odd.playerId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "choice",
    prompt: "次のうち、MVPを獲得したことがない選手は？",
    choices: shuffle(
      [...three, odd].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail:
          (mvp.get(p.playerId) ?? 0) > 0
            ? `MVP ${mvp.get(p.playerId)} 回`
            : "MVPなし",
      })),
      ctx.rng
    ),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（MVPなし）`,
    hints: [
      `外れの所属: ${teamNick(odd.teamId)}`,
      odd.draftYear != null
        ? `外れは ${odd.draftYear} 年ドラフト`
        : odd.country
          ? `外れの出身: ${odd.country}`
          : `出場 ${odd.gp} 試合`,
      odd.ppg >= 1
        ? `外れはだいたい ${odd.ppg.toFixed(0)} PPG`
        : "3人はMVP受賞者",
    ],
  };
}

/** 優勝経験なしの仲間外れ。キャリアキットにいる選手だけ */
export function tryOddNeverChamp(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const rows = careerRingRows(ctx);
  const champs = rows.filter((r) => (r.rings ?? 0) > 0);
  const never = rows.filter((r) => r.rings === 0);
  if (champs.length < 3 || never.length < 1) return null;
  const three = pickUniqueNamedPlayers(champs, 3, ctx.rng);
  if (three.length < 3) return null;
  const used = new Set(three.map((p) => p.playerId));
  const odd = pickOne(
    never.filter((p) => !used.has(p.playerId)),
    ctx.rng
  );
  if (!odd) return null;
  const key = `odd:ring:${odd.playerId}`;
  if (!mark(ctx, key)) return null;
  return {
    id: key,
    difficulty: ctx.difficulty === "easy" ? "normal" : ctx.difficulty,
    kind: "choice",
    prompt: "次のうち、優勝経験がない選手は？",
    choices: shuffle(
      [...three, odd].map((p) => ({
        id: p.playerId,
        label: p.name,
        teamId: p.teamId,
        detail: p.rings != null ? `優勝 ${p.rings} 回` : undefined,
      })),
      ctx.rng
    ),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（優勝なし）`,
    hints: [
      odd.teamId ? `外れの所属: ${teamNick(odd.teamId)}` : "3人は優勝経験あり",
      "同じファイナルに出たかどうかではなく、優勝したか",
      `${three[0]!.name} などは優勝経験あり`,
    ],
  };
}

/** 2人の両方と同じチーム・同じシーズンでプレーした選手（hard） */
export function tryTeammateBothQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty !== "hard") return null;
  const scopeId = ctx.scopeTeamId?.trim() || null;
  const scopeRosterIds = scopeId
    ? new Set(rosterForScope(ctx).map((p) => p.playerId))
    : null;
  const members = (ctx.careerMemberships ?? []).filter((m) => {
    if (!hasRealPlayerName(m.name, m.playerId)) return false;
    if (scopeRosterIds && !scopeRosterIds.has(m.playerId)) return false;
    return m.keys.length >= 4;
  });
  if (members.length < 8) return null;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const pair = shuffle(members, ctx.rng).slice(0, 2);
    if (pair.length < 2) return null;
    const a = pair[0]!;
    const b = pair[1]!;
    const aKeys = new Set(a.keys);
    const bKeys = new Set(b.keys);
    const both = members.filter(
      (m) =>
        m.playerId !== a.playerId &&
        m.playerId !== b.playerId &&
        m.keys.some((k) => aKeys.has(k)) &&
        m.keys.some((k) => bKeys.has(k))
    );
    const neither = members.filter(
      (m) =>
        m.playerId !== a.playerId &&
        m.playerId !== b.playerId &&
        !m.keys.some((k) => aKeys.has(k)) &&
        !m.keys.some((k) => bKeys.has(k))
    );
    if (both.length < 1 || neither.length < 3) continue;
    const correct = pickOne(both, ctx.rng);
    if (!correct) continue;
    const key = `cr:tm2:${a.playerId}:${b.playerId}:${correct.playerId}`;
    if (!mark(ctx, key)) continue;
    const distractors = pickUniqueNamedPlayers(
      neither,
      3,
      ctx.rng,
      correct.playerId,
      correct.name
    );
    if (distractors.length < 3) continue;
    return {
      id: key,
      difficulty: ctx.difficulty,
      kind: "choice",
      prompt: `${a.name} と ${b.name} の両方と、同じチーム・同じシーズンでプレーしたことがあるのは？`,
      choices: shuffle(
        [correct, ...distractors].map((m) => ({
          id: m.playerId,
          label: m.name,
        })),
        ctx.rng
      ),
      correctChoiceId: correct.playerId,
      answerLabel: correct.name,
      hints: [
        (() => {
          const sharedA = correct.keys.find((k) => aKeys.has(k));
          const teamId = sharedA?.split(":")[1] ?? "";
          return teamId
            ? `${a.name} とは ${teamNick(teamId)} で重なった`
            : `${a.name} の所属歴を思い出す`;
        })(),
        (() => {
          const sharedB = correct.keys.find((k) => bKeys.has(k));
          const teamId = sharedB?.split(":")[1] ?? "";
          return teamId
            ? `${b.name} とは ${teamNick(teamId)} で重なった`
            : `${b.name} の所属歴を思い出す`;
        })(),
        "片方だけ一緒だった選手は不正解",
      ],
    };
  }
  return null;
}
