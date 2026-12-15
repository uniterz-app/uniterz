/**
 * 推理・並べ替え・仲間外れ・フランチャイズ・試合結果系。
 * 既存スナップショットのみ（ビジュアル／手入力史は別）。
 */
import { getNbaTeamNicknameById } from "@/lib/nba-team-names";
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
import type { NbaQuizSalaryPlayer } from "./nbaQuizSalaryPool";
import {
  nbaQuizRosterNameAliases,
  type NbaQuizRosterPlayer,
} from "./nbaQuizRosterPool";
import { nbaQuizTeamAbbr } from "./nbaQuizTeamScope";

type Rng = () => number;

function shuffle<T>(arr: T[], rng: Rng): T[] {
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

/** スタッツから選手当て（名前入力） */
export function tryGuessFromStats(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty === "easy") return null;
  const pool = rosterForScope(ctx).filter(
    (p) => p.gp >= 20 && p.ppg >= 12 && (p.rpg >= 3 || p.apg >= 3)
  );
  if (pool.length < 8) return null;
  const correct = pickOne(pool, ctx.rng);
  if (!correct) return null;
  // 同じ丸めスタッツの別人を避ける
  const sig = `${correct.ppg.toFixed(1)}/${correct.rpg.toFixed(1)}/${correct.apg.toFixed(1)}`;
  const twins = pool.filter(
    (p) =>
      `${p.ppg.toFixed(1)}/${p.rpg.toFixed(1)}/${p.apg.toFixed(1)}` === sig
  );
  if (twins.length > 1) return null;
  const key = `gw:stat:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const item = {
    id: key,
    path: "",
    playerIds: [correct.playerId],
    aliases: nbaQuizRosterNameAliases(correct),
    hints: [
      `所属: ${teamNick(correct.teamId)}`,
      `だいたい ${correct.ppg.toFixed(0)} 点前後`,
      `出場 ${correct.gp} 試合`,
    ],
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
  let candidates = ctx.roster.filter(
    (p) => p.jerseyNumber && p.gp >= 5 && (!teamId || p.teamId === teamId)
  );
  // 同チームで同じ背番号は捨てる
  const byKey = new Map<string, NbaQuizRosterPlayer[]>();
  for (const p of candidates) {
    const k = `${p.teamId}:${p.jerseyNumber}`;
    const list = byKey.get(k) ?? [];
    list.push(p);
    byKey.set(k, list);
  }
  candidates = [...byKey.values()]
    .filter((list) => list.length === 1)
    .map((list) => list[0]!);
  if (candidates.length < 4) return null;
  const correct = pickOne(candidates, ctx.rng);
  if (!correct) return null;
  const key = `gw:jer:${correct.teamId}:${correct.jerseyNumber}`;
  if (!mark(ctx, key)) return null;
  const sameTeam = candidates.filter(
    (p) => p.teamId === correct.teamId && p.playerId !== correct.playerId
  );
  const distractors = shuffle(
    (sameTeam.length >= 3
      ? sameTeam
      : candidates.filter((p) => p.playerId !== correct.playerId)
    ).slice(0, 12),
    ctx.rng
  ).slice(0, 3);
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
        teamId: p.teamId,
        detail: `#${p.jerseyNumber ?? "?"}`,
      })),
      ctx.rng
    ),
    correctChoiceId: correct.playerId,
    answerLabel: `${correct.name}（#${correct.jerseyNumber}）`,
    hints: [
      teamNick(correct.teamId),
      `背番号 ${correct.jerseyNumber}`,
      correct.country ? `出身: ${correct.country}` : `出場 ${correct.gp} 試合`,
    ],
  };
}

/** ドラフト全体順位当て */
export function tryGuessDraft(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
  const candidates = rosterForScope(ctx).filter(
    (p) =>
      p.draftYear != null &&
      p.draftNumber != null &&
      p.draftNumber >= 1 &&
      p.draftNumber <= 60 &&
      p.gp >= 10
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
      `${correct.draftYear} 年`,
      `全体 ${correct.draftNumber} 位`,
      correct.country ? `出身: ${correct.country}` : teamNick(correct.teamId),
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
      p.gp >= 15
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
    hints: [
      `身長 ${correct.height}`,
      `${correct.country}`,
      teamNick(correct.teamId),
    ],
  };
}

type OrderKind = "draft" | "salary" | "ppg" | "height";

/** 並べ替え（タップ順）。easy=見やすい指標 / hard=ドラフト・年俸 */
export function tryOrderQuiz(ctx: NbaQuizReasoningCtx): NbaQuizQuestion | null {
  const kinds: OrderKind[] =
    ctx.difficulty === "easy"
      ? ["ppg", "height"]
      : ctx.difficulty === "normal"
        ? ["ppg", "height", "salary"]
        : ["draft", "salary"];
  const kind = pickOne(kinds, ctx.rng);
  if (!kind) return null;

  type Item = { id: string; label: string; teamId?: string; sort: number };
  let items: Item[] = [];
  let prompt = "";

  const scopedRoster = rosterForScope(ctx);
  const scopedSalary = (() => {
    const tid = ctx.scopeTeamId?.trim() || null;
    if (!tid) return [...ctx.salaryPlayers];
    return ctx.salaryPlayers.filter((p) => p.teamId === tid);
  })();

  if (kind === "draft") {
    const pool = scopedRoster.filter(
      (p) =>
        p.draftYear != null &&
        p.draftNumber != null &&
        p.draftYear >= 2015 &&
        p.gp >= 20
    );
    const year = pickOne(
      [...new Set(pool.map((p) => p.draftYear!))],
      ctx.rng
    );
    if (year == null) return null;
    const same = shuffle(
      pool.filter((p) => p.draftYear === year),
      ctx.rng
    ).slice(0, 8);
    if (same.length < 4) return null;
    const four = same
      .slice(0, 4)
      .sort((a, b) => (a.draftNumber ?? 99) - (b.draftNumber ?? 99));
    // 指名順が全部違うこと
    const nums = four.map((p) => p.draftNumber);
    if (new Set(nums).size < 4) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      sort: p.draftNumber!,
    }));
    prompt = `${year} 年ドラフト組を、指名が早い順に並べたのはどれ？`;
  } else if (kind === "salary") {
    const minSal = ctx.scopeTeamId?.trim() ? 1_000_000 : 5_000_000;
    const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
    const pool = scopedSalary.filter((p) => p.salary >= minSal);
    if (pool.length < minN) return null;
    const four = shuffle(pool, ctx.rng)
      .slice(0, 4)
      .sort((a, b) => b.salary - a.salary);
    if (new Set(four.map((p) => p.salary)).size < 4) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      sort: -p.salary,
    }));
    prompt = "次の選手を、今季年俸が高い順に並べたのはどれ？";
  } else if (kind === "ppg") {
    const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
    const pool = scopedRoster.filter((p) =>
      ctx.scopeTeamId?.trim()
        ? p.gp >= 5 && p.ppg >= 4
        : p.gp >= 20 && p.ppg >= 10
    );
    if (pool.length < minN) return null;
    const four = shuffle(pool, ctx.rng)
      .slice(0, 4)
      .sort((a, b) => b.ppg - a.ppg);
    if (new Set(four.map((p) => p.ppg.toFixed(1))).size < 4) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      sort: -p.ppg,
    }));
    prompt = "次の選手を、今季 PPG が高い順に並べたのはどれ？";
  } else {
    const minN = ctx.scopeTeamId?.trim() ? 4 : 8;
    const pool = scopedRoster.filter(
      (p) => p.heightCm != null && p.gp >= (ctx.scopeTeamId?.trim() ? 1 : 10)
    );
    if (pool.length < minN) return null;
    const four = shuffle(pool, ctx.rng)
      .slice(0, 4)
      .sort((a, b) => (b.heightCm ?? 0) - (a.heightCm ?? 0));
    if (new Set(four.map((p) => p.heightCm)).size < 4) return null;
    items = four.map((p) => ({
      id: p.playerId,
      label: p.name,
      teamId: p.teamId,
      sort: -(p.heightCm ?? 0),
    }));
    prompt = "次の選手を、身長が高い順に並べたのはどれ？";
  }

  const correctIds = items.map((i) => i.id);
  const correctKey = correctIds.join(">");
  const key = `ord:${kind}:${correctKey}`;
  if (!mark(ctx, key)) return null;
  // タップ順用: 候補はシャッフル、正解順は correctOrderIds
  const orderPrompt =
    kind === "draft"
      ? prompt.replace("並べたのはどれ？", "早い順にタップして並べろ")
      : kind === "salary"
        ? "次の選手を、今季年俸が高い順にタップして並べろ"
        : kind === "ppg"
          ? "次の選手を、今季 PPG が高い順にタップして並べろ"
          : "次の選手を、身長が高い順にタップして並べろ";
  return {
    id: key,
    difficulty: ctx.difficulty,
    kind: "order",
    prompt: orderPrompt,
    choices: shuffle(
      items.map((i) => ({
        id: i.id,
        label: i.label,
        teamId: i.teamId,
      })),
      ctx.rng
    ),
    correctOrderIds: correctIds,
    answerLabel: items.map((i) => i.label).join(" → "),
    hints: [
      kind === "draft"
        ? "指名が早い＝全体順位が小さい"
        : kind === "salary"
          ? "年俸が高い順"
          : kind === "ppg"
            ? "PPG が高い順"
            : "身長が高い順",
      `先頭は ${items[0]?.label ?? ""}`,
      "4 人すべてタップすると判定",
    ],
  };
}

/** 同じドラフトクラスの仲間外れ */
export function tryOddDraftClass(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const withDraft = rosterForScope(ctx).filter(
    (p) => p.draftYear != null && p.gp >= 15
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
  const three = shuffle(classmates, ctx.rng).slice(0, 3);
  const outsiders = withDraft.filter((p) => p.draftYear !== year);
  const odd = pickOne(outsiders, ctx.rng);
  if (!odd || three.length < 3) return null;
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
    })),
    correctChoiceId: odd.playerId,
    answerLabel: `${odd.name}（${odd.draftYear} 年）ほかは ${year} 年`,
    hints: [
      `多数派は ${year} 年ドラフト`,
      `外れは別の年`,
      odd.country ? `外れの出身: ${odd.country}` : teamNick(odd.teamId),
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
    })),
    correctChoiceId: odd.id,
    answerLabel: `${label(odd)}（${odd.path}）`,
    hints: [
      `${abbrTarget} 経験者が多数派`,
      `移籍パスを思い出す`,
      `外れのパス: ${odd.path.split("→")[0]?.trim() ?? "?"}`,
    ],
  };
}

/** フランチャイズ：優勝回数・現 HC（創設年は出さない） */
export function tryFranchiseQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  const teamIds = ctx.scopeTeamId
    ? [ctx.scopeTeamId]
    : ctx.teams.map((t) => t.teamId);
  const infos = teamIds
    .map((id) => getNbaTeamFranchiseInfo(id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  if (infos.length < 4) return null;
  // 歴代優勝回数は出さない。現 HC だけ
  const byCoach = new Map<string, (typeof infos)[number]>();
  for (const i of infos) {
    const name = i.headCoach.trim();
    if (!name || byCoach.has(name)) continue;
    byCoach.set(name, i);
  }
  const unique = [...byCoach.values()];
  if (unique.length < 4) return null;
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
    hints: [
      teamNick(correct.teamId),
      `就任 ${correct.headCoachSinceYear} 年〜`,
      `本拠: ${correct.city}`,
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
      teamNick(teamId),
      correct.oppAbbr ? `vs ${correct.oppAbbr}` : "今季ハイ",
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
        `${correct.count} 連勝前後`,
        "順位表の STREAK",
        "勝ってるチーム側",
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
      const distractors = shuffle(
        (ctx.highs?.pts ?? []).filter(
          (r) => r.playerId !== correct.playerId && r.value !== correct.value
        ),
        ctx.rng
      ).slice(0, 3);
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

  const rows = [...ctx.teams].sort((a, b) => b.wins - a.wins);
  if (rows.length < 4) return null;
  const wantSecond = mode === "wins" && ctx.rng() > 0.55;
  const correct = wantSecond ? rows[1]! : rows[0]!;
  const key = wantSecond
    ? `gm:wins2:${correct.teamId}`
    : `gm:wins1:${correct.teamId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    rows.filter((t) => t.teamId !== correct.teamId),
    ctx.rng
  ).slice(0, 3);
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
      correct.conference === "east" ? "東" : "西",
      `${correct.wins} 勝前後`,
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
      colors.secondary ? "2 色セットを見る" : "メインカラーだけ",
      ctx.difficulty === "easy"
        ? "有名チーム寄り"
        : "似た色のチームに注意",
      teamNick(correctId).slice(0, 1),
    ],
  };
}

/** 直近シーズンの得点推移バー → 誰？（hard） */
export function tryCareerTrailQuiz(
  ctx: NbaQuizReasoningCtx
): NbaQuizQuestion | null {
  if (ctx.difficulty === "easy") return null;
  const trails = (ctx.careerTrails ?? []).filter(
    (t) => t.pts.length >= 4 && hasRealPlayerName(t.name, t.playerId)
  );
  if (trails.length < 4) return null;
  const correct = pickOne(trails, ctx.rng);
  if (!correct) return null;
  const key = `cr:trail:${correct.playerId}`;
  if (!mark(ctx, key)) return null;
  const distractors = shuffle(
    trails.filter((t) => t.playerId !== correct.playerId),
    ctx.rng
  ).slice(0, 3);
  if (distractors.length < 3) return null;
  const max = Math.max(...correct.pts.map((p) => p.value), 1);
  return {
    id: key,
    difficulty: ctx.difficulty === "easy" ? "normal" : ctx.difficulty,
    kind: "choice",
    prompt: "このレギュラー PPG の推移は誰？",
    visual: {
      kind: "bars",
      bars: correct.pts.map((p) => ({
        label: `${String(p.seasonStart).slice(2)}-${String(p.seasonStart + 1).slice(2)}`,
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
      `${correct.pts.length} シーズン分`,
      "上がってるか下がってるか",
    ],
  };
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
  const members = (ctx.careerMemberships ?? []).filter((m) =>
    hasRealPlayerName(m.name, m.playerId)
  );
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
    difficulty: ctx.difficulty === "easy" ? "normal" : ctx.difficulty,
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
      "移籍パスを思い出す",
      `${focal.name} の所属歴`,
      "一度でも重なれば正解",
    ],
  };
}
