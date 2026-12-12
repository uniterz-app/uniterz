/**
 * BDL season averages → Player Stat Leaders。
 *
 * - 全選手 averages を取り、資格で絞ってから各チップ上位 50
 * - FG% / FT% / 3P% / TS% / eFG% 等: NBA.com Statistical Minimums（決め本数）
 * - counting / その他 Advanced: チーム試合数の 70% 出場
 * - 所属チームは `/nba/v1/stats` のそのシーズン出場分（現役ロスターは使わない）
 * - last10 はリーグ表に出さないため常に空
 */
import type { BdlPlayerTeamRef } from "@/lib/nba/bdl/fetchBdlActivePlayers";
import {
  fetchBdlPlayerSeasonAverages,
  type BdlPlayerSeasonAverageRow,
} from "@/lib/nba/bdl/fetchBdlPlayerSeasonAverages";
import { fetchBdlPlayerLeaders } from "@/lib/nba/bdl/fetchBdlPlayerLeaders";
import { fetchBdlSeasonPlayerTeamMap } from "@/lib/nba/bdl/fetchBdlSeasonPlayerTeamMap";
import { fetchBdlTeamSeasonAverages } from "@/lib/nba/bdl/fetchBdlTeamSeasonAverages";
import {
  appTeamIdFromBdlAbbreviation,
  rememberBdlTeamId,
} from "@/lib/nba/bdl/bdlNbaTeamIdMap";
import { nbaConferenceForTeam } from "@/lib/nba/nbaConferenceTeams";
import {
  qualifiesForFg3PctLeaders,
  qualifiesForFgPctLeaders,
  qualifiesForFtPctLeaders,
  qualifiesForNonPctLeaders,
  qualifiesForTurnoverPctLeaders,
} from "@/lib/nba/nbaOfficialLeaderMinimums";
import {
  NBA_BDL_PLAYER_LEADER_STAT_TYPES,
  type NbaPlayerLeaderBdlStatType,
  type NbaPlayerLeaderMetricId,
  type NbaPlayerStatLeaderRow,
  type NbaPlayerStatLeadersBundle,
} from "@/lib/predict/nbaPlayerStatLeadersMocks";
import {
  NBA_PLAYER_ADVANCED_LEADER_METRICS,
  type NbaPlayerAdvancedLeaderMetric,
} from "@/lib/predict/nbaPlayerStatLeadersAdvanced";
import { NBA_PLAYER_COUNT_LEADER_METRIC_IDS } from "@/lib/predict/nbaPlayerCountLeaderMetrics";
import type { NbaPlayerSeasonMetricsWrite } from "@/lib/nba/playerSeasonMetrics/playerSeasonMetricsTypes";

/** リーグ表チップ: 全選手から資格絞り → ソート後の上位 */
const LEADER_BOARD_LIMIT = 50;

type MergedPlayer = {
  ref: BdlPlayerTeamRef;
  gp: number;
  teamGames: number;
  base: Record<string, number>;
  advanced: Record<string, number>;
  scoring: Record<string, number>;
  misc: Record<string, number>;
  hustle: Record<string, number>;
  drives: Record<string, number>;
  catchShoot: Record<string, number>;
  pullUp: Record<string, number>;
  paintTouch: Record<string, number>;
  speed: Record<string, number>;
  passing: Record<string, number>;
  rebounding: Record<string, number>;
  playtype: Record<string, Record<string, number>>;
  clutchBase: Record<string, number>;
  clutchAdvanced: Record<string, number>;
  shootingZone: Record<string, number>;
  defOverall: Record<string, number>;
  def2p: Record<string, number>;
  def3p: Record<string, number>;
  defLt6: Record<string, number>;
  defLt10: Record<string, number>;
  defGt15: Record<string, number>;
  possessions: Record<string, number>;
};

function emptyBoard(): Record<NbaPlayerLeaderMetricId, NbaPlayerStatLeaderRow[]> {
  const board: Partial<
    Record<NbaPlayerLeaderMetricId, NbaPlayerStatLeaderRow[]>
  > = {};
  for (const id of NBA_BDL_PLAYER_LEADER_STAT_TYPES) board[id] = [];
  for (const m of NBA_PLAYER_ADVANCED_LEADER_METRICS) board[m.id] = [];
  for (const id of NBA_PLAYER_COUNT_LEADER_METRIC_IDS) board[id] = [];
  return board as Record<NbaPlayerLeaderMetricId, NbaPlayerStatLeaderRow[]>;
}

function toStats(
  row: BdlPlayerSeasonAverageRow | undefined
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!row?.stats) return out;
  for (const [k, v] of Object.entries(row.stats)) {
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

function indexRows(
  rows: BdlPlayerSeasonAverageRow[]
): Map<string, BdlPlayerSeasonAverageRow> {
  const m = new Map<string, BdlPlayerSeasonAverageRow>();
  for (const row of rows) {
    if (row?.player?.id == null) continue;
    m.set(String(row.player.id), row);
  }
  return m;
}

/** フォールバック用。正はチーム season averages の gp。 */
function teamGamesOfPlayerWl(stats: Record<string, number>): number {
  const sum = (stats.w ?? 0) + (stats.l ?? 0);
  return sum > 0 ? sum : (stats.gp ?? 0);
}

async function fetchTeamGamesByAppTeamId(
  seasonYear: number,
  seasonType: "regular" | "playoffs" = "regular"
): Promise<Map<string, number>> {
  const rows = await fetchBdlTeamSeasonAverages({
    seasonYear,
    type: "base",
    seasonType,
  });
  const out = new Map<string, number>();
  for (const row of rows) {
    const abbr = row.team?.abbreviation;
    const appId =
      (row.team?.id != null
        ? rememberBdlTeamId(row.team.id, abbr)
        : null) ?? appTeamIdFromBdlAbbreviation(abbr);
    if (!appId) continue;
    const gp = row.stats?.gp;
    const n =
      typeof gp === "number" && Number.isFinite(gp)
        ? gp
        : (typeof row.stats?.w === "number" ? row.stats.w : 0) +
          (typeof row.stats?.l === "number" ? row.stats.l : 0);
    if (n > 0) out.set(appId, n);
  }
  return out;
}

function makesTotal(perGame: number | null, gp: number): number {
  if (perGame == null || !Number.isFinite(perGame) || gp <= 0) return 0;
  return perGame * gp;
}

function n(bag: Record<string, number>, ...keys: string[]): number | null {
  for (const k of keys) {
    const v = bag[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

function rate(v: number | null): number | null {
  if (v == null) return null;
  return v > 1.5 ? v / 100 : v;
}

function rowOf(
  p: MergedPlayer,
  value: number,
  shot?: { made: number | null; att: number | null }
): NbaPlayerStatLeaderRow | null {
  if (!Number.isFinite(value)) return null;
  const conference = nbaConferenceForTeam(p.ref.teamId);
  if (!conference) return null;
  const perGame = (v: number | null | undefined) =>
    v != null && Number.isFinite(v) ? Math.round(v * 10) / 10 : null;
  const made = perGame(shot?.made);
  const att = perGame(shot?.att);
  return {
    playerId: p.ref.playerId,
    playerName: p.ref.playerName,
    teamId: p.ref.teamId,
    conference,
    gamesPlayed: p.gp,
    value,
    ...(made != null && att != null ? { made, att } : {}),
  };
}

type PlayerMetricsAccum = Map<
  string,
  {
    teamId: string;
    gamesPlayed: number;
    metrics: Partial<
      Record<
        NbaPlayerLeaderMetricId,
        { value: number; rank: number; made?: number; att?: number }
      >
    >;
  }
>;

/** リーダーボード行 + 公式資格フラグ（資格外は詳細用に値だけ残す） */
type MetricBoardRow = NbaPlayerStatLeaderRow & { qualifies: boolean };

/**
 * 全選手に value を書き、公式資格者だけに rank（1-index）を付ける。
 * リーグ表用には資格者の Top N だけ返す。資格外の rank は 0。
 */
function commitBoard(
  accum: PlayerMetricsAccum,
  metric: NbaPlayerLeaderMetricId,
  rows: MetricBoardRow[],
  higherIsBetter: boolean,
  limit: number = LEADER_BOARD_LIMIT
): NbaPlayerStatLeaderRow[] {
  const orderedAll = [...rows].sort((a, b) =>
    higherIsBetter ? b.value - a.value : a.value - b.value
  );
  const orderedQualified = orderedAll.filter((r) => r.qualifies);
  const rankById = new Map<string, number>();
  for (let i = 0; i < orderedQualified.length; i += 1) {
    rankById.set(orderedQualified[i]!.playerId, i + 1);
  }
  for (const row of orderedAll) {
    let bag = accum.get(row.playerId);
    if (!bag) {
      bag = {
        teamId: row.teamId,
        gamesPlayed: row.gamesPlayed,
        metrics: {},
      };
      accum.set(row.playerId, bag);
    } else {
      bag.teamId = row.teamId;
      bag.gamesPlayed = Math.max(bag.gamesPlayed, row.gamesPlayed);
    }
    bag.metrics[metric] = {
      value: row.value,
      rank: rankById.get(row.playerId) ?? 0,
      ...(row.made != null && row.att != null
        ? { made: row.made, att: row.att }
        : {}),
    };
  }
  return orderedQualified.slice(0, limit);
}

function nonPctQualifies(p: { teamGames: number; gp: number }): boolean {
  return qualifiesForNonPctLeaders({
    teamGamesPlayed: p.teamGames,
    gamesPlayed: p.gp,
  });
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function averages(input: {
  seasonYear: number;
  category?: string;
  type?: string;
  seasonType?: "regular" | "playoffs";
}): Promise<BdlPlayerSeasonAverageRow[]> {
  try {
    return await fetchBdlPlayerSeasonAverages(input);
  } catch {
    return [];
  }
}

export type BuildPlayerStatLeadersFromBdlResult = {
  bundle: NbaPlayerStatLeadersBundle;
  /** 詳細用。値は全出場選手。rank は公式資格者のみ（資格外は 0） */
  playerMetrics: NbaPlayerSeasonMetricsWrite[];
};

function playerNameFromAverageRow(
  row: BdlPlayerSeasonAverageRow | undefined,
  fallbackId: string
): string {
  if (!row?.player) return `Player ${fallbackId}`;
  const first = row.player.first_name?.trim() ?? "";
  const last = row.player.last_name?.trim() ?? "";
  return `${first} ${last}`.trim() || `Player ${fallbackId}`;
}

export async function buildPlayerStatLeadersBundleFromBdl(input: {
  seasonKey: string;
  seasonYear: number;
  /** playoffs 単独ビルド可。metrics は regular 時のみ意味がある */
  seasonType?: "regular" | "playoffs";
}): Promise<BuildPlayerStatLeadersFromBdlResult> {
  const seasonType = input.seasonType === "playoffs" ? "playoffs" : "regular";
  const season = emptyBoard();
  const playerMetricsAccum: PlayerMetricsAccum = new Map();
  /** averages と並行。`/nba/v1/stats` のページングが重い */
  const seasonTeamMapP = fetchBdlSeasonPlayerTeamMap({
    seasonYear: input.seasonYear,
    seasonType,
  });
  const teamGamesP = fetchTeamGamesByAppTeamId(input.seasonYear, seasonType);

  const avg = (extra: {
    category?: string;
    type?: string;
  }) =>
    averages({
      seasonYear: input.seasonYear,
      seasonType,
      ...extra,
    });

  const baseRows = await avg({ type: "base" });
  await sleep(120);
  const advRows = await avg({ type: "advanced" });
  await sleep(120);
  const scoringRows = await avg({ type: "scoring" });
  await sleep(120);
  const miscRows = await avg({ type: "misc" });
  await sleep(120);
  const hustleRows = await avg({ category: "hustle" });
  await sleep(120);
  const drivesRows = await avg({ category: "tracking", type: "Drives" });
  await sleep(120);
  const catchRows = await avg({ category: "tracking", type: "CatchShoot" });
  await sleep(120);
  const pullRows = await avg({ category: "tracking", type: "PullUpShot" });
  await sleep(120);
  const paintRows = await avg({ category: "tracking", type: "PaintTouch" });
  await sleep(120);
  const speedRows = await avg({ category: "tracking", type: "SpeedDistance" });
  await sleep(120);
  const passingRows = await avg({ category: "tracking", type: "Passing" });
  await sleep(120);
  const reboundingRows = await avg({ category: "tracking", type: "Rebounding" });
  await sleep(120);
  const clutchBaseRows = await avg({ category: "clutch", type: "base" });
  await sleep(120);
  const clutchAdvRows = await avg({ category: "clutch", type: "advanced" });
  await sleep(120);
  const shootingZoneRows = await avg({ category: "shooting", type: "by_zone" });
  await sleep(120);
  const defOverallRows = await avg({ category: "defense", type: "overall" });
  await sleep(120);
  const def2pRows = await avg({ category: "defense", type: "2_pointers" });
  await sleep(120);
  const def3pRows = await avg({ category: "defense", type: "3_pointers" });
  await sleep(120);
  const defLt6Rows = await avg({ category: "defense", type: "less_than_6ft" });
  await sleep(120);
  const defLt10Rows = await avg({ category: "defense", type: "less_than_10ft" });
  await sleep(120);
  const defGt15Rows = await avg({ category: "defense", type: "greater_than_15ft" });
  await sleep(120);
  const possRows = await avg({ category: "tracking", type: "Possessions" });

  const playtypeTypes = [
    "Isolation",
    "PRBallHandler",
    "PRRollman",
    "Spotup",
    "Transition",
    "Cut",
    "Postup",
    "HandOff",
    "OffScreen",
    "OffRebound",
  ] as const;
  const playtypeByType = new Map<string, Map<string, BdlPlayerSeasonAverageRow>>();
  for (const pt of playtypeTypes) {
    await sleep(120);
    playtypeByType.set(
      pt,
      indexRows(await avg({ category: "playtype", type: pt }))
    );
  }

  const [seasonTeamMap, teamGamesByTeamId] = await Promise.all([
    seasonTeamMapP,
    teamGamesP,
  ]);

  const baseBy = indexRows(baseRows);
  const advBy = indexRows(advRows);
  const scoringBy = indexRows(scoringRows);
  const miscBy = indexRows(miscRows);
  const hustleBy = indexRows(hustleRows);
  const drivesBy = indexRows(drivesRows);
  const catchBy = indexRows(catchRows);
  const pullBy = indexRows(pullRows);
  const paintBy = indexRows(paintRows);
  const speedBy = indexRows(speedRows);
  const passingBy = indexRows(passingRows);
  const reboundingBy = indexRows(reboundingRows);
  const clutchBaseBy = indexRows(clutchBaseRows);
  const clutchAdvBy = indexRows(clutchAdvRows);
  const shootingZoneBy = indexRows(shootingZoneRows);
  const defOverallBy = indexRows(defOverallRows);
  const def2pBy = indexRows(def2pRows);
  const def3pBy = indexRows(def3pRows);
  const defLt6By = indexRows(defLt6Rows);
  const defLt10By = indexRows(defLt10Rows);
  const defGt15By = indexRows(defGt15Rows);
  const possBy = indexRows(possRows);

  const playerIds = new Set<string>([...baseBy.keys(), ...advBy.keys()]);
  const merged: MergedPlayer[] = [];
  for (const playerId of playerIds) {
    const base = toStats(baseBy.get(playerId));
    const advanced = toStats(advBy.get(playerId));
    if (!Object.keys(base).length && !Object.keys(advanced).length) continue;
    const seasonRef = seasonTeamMap.get(playerId);
    if (!seasonRef?.teamId) continue;
    const nameFromAvg = playerNameFromAverageRow(
      baseBy.get(playerId) ?? advBy.get(playerId),
      playerId
    );
    const ref: BdlPlayerTeamRef = {
      playerId,
      playerName:
        seasonRef.playerName.startsWith("Player ") && nameFromAvg
          ? nameFromAvg
          : seasonRef.playerName || nameFromAvg,
      teamId: seasonRef.teamId,
      bdlTeamId: seasonRef.bdlTeamId,
    };
    const gp = Math.max(
      0,
      Math.round(n(base, "gp") ?? n(advanced, "gp") ?? 0)
    );
    const teamGames =
      teamGamesByTeamId.get(ref.teamId) ??
      teamGamesOfPlayerWl(Object.keys(base).length ? base : advanced);
    const playtype: Record<string, Record<string, number>> = {};
    for (const [pt, map] of playtypeByType) {
      playtype[pt] = toStats(map.get(playerId));
    }
    merged.push({
      ref,
      gp,
      teamGames,
      base,
      advanced,
      scoring: toStats(scoringBy.get(playerId)),
      misc: toStats(miscBy.get(playerId)),
      hustle: toStats(hustleBy.get(playerId)),
      drives: toStats(drivesBy.get(playerId)),
      catchShoot: toStats(catchBy.get(playerId)),
      pullUp: toStats(pullBy.get(playerId)),
      paintTouch: toStats(paintBy.get(playerId)),
      speed: toStats(speedBy.get(playerId)),
      passing: toStats(passingBy.get(playerId)),
      rebounding: toStats(reboundingBy.get(playerId)),
      playtype,
      clutchBase: toStats(clutchBaseBy.get(playerId)),
      clutchAdvanced: toStats(clutchAdvBy.get(playerId)),
      shootingZone: toStats(shootingZoneBy.get(playerId)),
      defOverall: toStats(defOverallBy.get(playerId)),
      def2p: toStats(def2pBy.get(playerId)),
      def3p: toStats(def3pBy.get(playerId)),
      defLt6: toStats(defLt6By.get(playerId)),
      defLt10: toStats(defLt10By.get(playerId)),
      defGt15: toStats(defGt15By.get(playerId)),
      possessions: toStats(possBy.get(playerId)),
    });
  }

  const counting: {
    id: NbaPlayerLeaderBdlStatType;
    higherIsBetter: boolean;
    value: (p: MergedPlayer) => number | null;
  }[] = [
    { id: "pts", higherIsBetter: true, value: (p) => n(p.base, "pts") },
    { id: "reb", higherIsBetter: true, value: (p) => n(p.base, "reb") },
    { id: "ast", higherIsBetter: true, value: (p) => n(p.base, "ast") },
    { id: "oreb", higherIsBetter: true, value: (p) => n(p.base, "oreb") },
    { id: "dreb", higherIsBetter: true, value: (p) => n(p.base, "dreb") },
    { id: "stl", higherIsBetter: true, value: (p) => n(p.base, "stl") },
    { id: "blk", higherIsBetter: true, value: (p) => n(p.base, "blk") },
    { id: "fg3m", higherIsBetter: true, value: (p) => n(p.base, "fg3m") },
    // 画面は「多い順」。false だと少ない 30 人だけ残り、本当の上位が落ちる
    { id: "tov", higherIsBetter: true, value: (p) => n(p.base, "tov") },
    {
      id: "pf",
      higherIsBetter: true,
      value: (p) => n(p.base, "pf", "personal_fouls"),
    },
    { id: "min", higherIsBetter: true, value: (p) => n(p.base, "min") },
    { id: "fg3a", higherIsBetter: true, value: (p) => n(p.base, "fg3a") },
    { id: "fga", higherIsBetter: true, value: (p) => n(p.base, "fga") },
    { id: "fgm", higherIsBetter: true, value: (p) => n(p.base, "fgm") },
    { id: "fta", higherIsBetter: true, value: (p) => n(p.base, "fta") },
    { id: "ftm", higherIsBetter: true, value: (p) => n(p.base, "ftm") },
  ];

  for (const metric of counting) {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const v = metric.value(p);
      if (v == null) continue;
      const row = rowOf(p, v);
      if (!row) continue;
      rows.push({ ...row, qualifies: nonPctQualifies(p) });
    }
    season[metric.id] = commitBoard(
      playerMetricsAccum,
      metric.id,
      rows,
      metric.higherIsBetter,
      LEADER_BOARD_LIMIT
    );
  }

  {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const fgm =
        n(p.advanced, "fgm") ?? makesTotal(n(p.base, "fgm"), p.gp);
      const pct = n(p.base, "fg_pct") ?? n(p.advanced, "fg_pct");
      if (pct == null || fgm == null) continue;
      const row = rowOf(p, pct, { made: n(p.base, "fgm"), att: n(p.base, "fga") });
      if (!row) continue;
      rows.push({
        ...row,
        qualifies: qualifiesForFgPctLeaders({
          teamGamesPlayed: p.teamGames,
          fieldGoalsMade: fgm,
        }),
      });
    }
    season.fg_pct = commitBoard(
      playerMetricsAccum,
      "fg_pct",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }

  {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const ftm = makesTotal(n(p.base, "ftm"), p.gp);
      const pct = n(p.base, "ft_pct");
      if (pct == null || ftm == null) continue;
      const row = rowOf(p, pct, { made: n(p.base, "ftm"), att: n(p.base, "fta") });
      if (!row) continue;
      rows.push({
        ...row,
        qualifies: qualifiesForFtPctLeaders({
          teamGamesPlayed: p.teamGames,
          freeThrowsMade: ftm,
        }),
      });
    }
    season.ft_pct = commitBoard(
      playerMetricsAccum,
      "ft_pct",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }

  {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const fg3m = makesTotal(n(p.base, "fg3m"), p.gp);
      const pct = n(p.base, "fg3_pct");
      if (pct == null || fg3m == null) continue;
      const row = rowOf(p, pct, { made: n(p.base, "fg3m"), att: n(p.base, "fg3a") });
      if (!row) continue;
      rows.push({
        ...row,
        qualifies: qualifiesForFg3PctLeaders({
          teamGamesPlayed: p.teamGames,
          threesMade: fg3m,
        }),
      });
    }
    season.fg3_pct = commitBoard(
      playerMetricsAccum,
      "fg3_pct",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }

  try {
    const effLeaders = await fetchBdlPlayerLeaders({
      seasonYear: input.seasonYear,
      statType: "eff",
    });
    const byId = new Map(merged.map((p) => [p.ref.playerId, p] as const));
    const rows: MetricBoardRow[] = [];
    for (const r of effLeaders) {
      const p = byId.get(String(r.player.id));
      if (!p) continue;
      const gp = Math.max(p.gp, Math.round(r.games_played ?? 0));
      const row = rowOf(p, Number(r.value) || 0);
      if (!row) continue;
      rows.push({
        ...row,
        gamesPlayed: gp,
        qualifies: qualifiesForNonPctLeaders({
          teamGamesPlayed: p.teamGames,
          gamesPlayed: gp,
        }),
      });
    }
    season.eff = commitBoard(
      playerMetricsAccum,
      "eff",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  } catch {
    season.eff = [];
  }

  /**
   * Advanced も BASIC と同じく「全選手 → 値は詳細へ / 資格者だけ順位・Top30」。
   * 試投%系（TS% / eFG% / C&S FG% / Pull-up FG%）は FG% と同型の決め本数。
   */
  const fillAdv = (
    metric: NbaPlayerAdvancedLeaderMetric,
    higherIsBetter: boolean,
    pick: (p: MergedPlayer) => number | null,
    opts?: {
      limit?: number;
      /** true: FG% 最低決め本数。それ以外はチーム試合の 70% 出場 */
      shootingPct?: boolean;
      /** 指定時は上の既定資格の代わりに使う（TOV% の出場時間・使用率） */
      qualifies?: (p: MergedPlayer) => boolean;
      /** 成功率の指標: 1 試合平均の成功数 / 試投数 */
      shot?: (p: MergedPlayer) => { made: number | null; att: number | null };
    }
  ) => {
    const limit = opts?.limit ?? LEADER_BOARD_LIMIT;
    const shootingPct = opts?.shootingPct === true;
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const v = pick(p);
      if (v == null) continue;
      const row = rowOf(p, v, opts?.shot?.(p));
      if (!row) continue;
      let qualifies = false;
      if (opts?.qualifies) {
        qualifies = opts.qualifies(p);
      } else if (shootingPct) {
        const fgm =
          n(p.advanced, "fgm") ?? makesTotal(n(p.base, "fgm"), p.gp);
        qualifies =
          fgm != null &&
          qualifiesForFgPctLeaders({
            teamGamesPlayed: p.teamGames,
            fieldGoalsMade: fgm,
          });
      } else {
        qualifies = nonPctQualifies(p);
      }
      rows.push({ ...row, qualifies });
    }
    season[metric] = commitBoard(
      playerMetricsAccum,
      metric,
      rows,
      higherIsBetter,
      limit
    );
  };

  fillAdv("ts_pct", true, (p) => rate(n(p.advanced, "ts_pct")), {
    shootingPct: true,
  });
  fillAdv("usg", true, (p) => rate(n(p.advanced, "usg_pct")));
  fillAdv("pie", true, (p) => rate(n(p.advanced, "pie")));
  fillAdv("ast_pct", true, (p) => rate(n(p.advanced, "ast_pct")));
  fillAdv("reb_pct", true, (p) => rate(n(p.advanced, "reb_pct")));
  fillAdv("ast_to", true, (p) => n(p.advanced, "ast_to"));
  fillAdv("ortg", true, (p) => n(p.advanced, "off_rating", "offensive_rating"));
  fillAdv("drtg", false, (p) => n(p.advanced, "def_rating", "defensive_rating"));
  fillAdv("efg_pct", true, (p) => rate(n(p.advanced, "efg_pct")), {
    shootingPct: true,
  });
  fillAdv("oreb_pct", true, (p) => rate(n(p.advanced, "oreb_pct")));
  fillAdv(
    "tov_pct",
    false,
    (p) => rate(n(p.advanced, "tm_tov_pct", "e_tov_pct", "tov_pct")),
    {
      qualifies: (p) =>
        qualifiesForTurnoverPctLeaders({
          teamGamesPlayed: p.teamGames,
          gamesPlayed: p.gp,
          minutesPerGame: n(p.base, "min") ?? 0,
          usagePct: rate(n(p.advanced, "usg_pct")) ?? 0,
        }),
    }
  );
  fillAdv("fta_rate", true, (p) => {
    const fta = n(p.base, "fta");
    const fga = n(p.base, "fga");
    if (fta == null || fga == null || fga <= 0) return null;
    return fta / fga;
  });

  fillAdv("pct_pts_3", true, (p) =>
    rate(n(p.scoring, "pct_pts_3pt", "pct_pts_3"))
  );
  fillAdv("pct_pts_paint", true, (p) => rate(n(p.scoring, "pct_pts_paint")));
  fillAdv("pct_pts_mid", true, (p) =>
    rate(n(p.scoring, "pct_pts_2pt_mr", "pct_pts_mid"))
  );
  fillAdv("pct_pts_ft", true, (p) => rate(n(p.scoring, "pct_pts_ft")));
  fillAdv("pct_pts_fb", true, (p) => rate(n(p.scoring, "pct_pts_fb")));
  fillAdv("pct_pts_tov", true, (p) =>
    rate(n(p.scoring, "pct_pts_off_tov", "pct_pts_tov"))
  );

  const ptsShare = (
    metric: NbaPlayerAdvancedLeaderMetric,
    shareKeys: string[],
    miscKey?: string
  ) => {
    fillAdv(metric, true, (p) => {
      if (miscKey) {
        const direct = n(p.misc, miscKey);
        if (direct != null) return direct;
      }
      const share = rate(n(p.scoring, ...shareKeys));
      const pts = n(p.base, "pts");
      if (share == null || pts == null) return null;
      return Math.round(share * pts * 10) / 10;
    });
  };
  ptsShare("pts_3", ["pct_pts_3pt", "pct_pts_3"]);
  ptsShare("pts_paint", ["pct_pts_paint"], "pts_paint");
  ptsShare("pts_mid", ["pct_pts_2pt_mr", "pct_pts_mid"]);
  ptsShare("pts_ft", ["pct_pts_ft"]);
  ptsShare("pts_fb", ["pct_pts_fb"], "pts_fb");
  ptsShare("pts_tov", ["pct_pts_off_tov", "pct_pts_tov"], "pts_off_tov");

  const hustlePg = (
    metric: NbaPlayerAdvancedLeaderMetric,
    ...keys: string[]
  ) => {
    fillAdv(metric, true, (p) => {
      const v = n(p.hustle, ...keys);
      const g = n(p.hustle, "g", "gp") ?? p.gp;
      if (v == null || !g) return null;
      if (v <= 20) return Math.round(v * 10) / 10;
      return Math.round((v / g) * 10) / 10;
    });
  };
  hustlePg("deflections", "deflections");
  hustlePg("charges", "charges_drawn", "charges");
  hustlePg("loose_balls", "loose_balls_recovered", "loose_balls");
  hustlePg("screen_ast", "screen_assists", "screen_ast");
  hustlePg("contested_shots", "contested_shots");
  hustlePg("screen_ast_pts", "screen_assist_points");
  hustlePg("contested_2pt", "contested_shots_2pt");
  hustlePg("contested_3pt", "contested_shots_3pt");
  hustlePg("box_outs", "box_outs");

  /** 率は母数が少ない選手が 100% で上に来ないよう、1 試合の母数で足切り */
  const rebRate = (
    metric: NbaPlayerAdvancedLeaderMetric,
    key: string,
    baseKey: string,
    minBase: number
  ) => {
    fillAdv(metric, true, (p) => rate(n(p.rebounding, key)), {
      qualifies: (p) =>
        nonPctQualifies(p) && (n(p.rebounding, baseKey) ?? 0) >= minBase,
    });
  };
  fillAdv("reb_chances", true, (p) => n(p.rebounding, "reb_chances"));
  fillAdv("reb_contest", true, (p) => n(p.rebounding, "reb_contest"));
  rebRate("reb_chance_pct", "reb_chance_pct", "reb_chances", 6);
  rebRate("reb_contest_pct", "reb_contest_pct", "reb", 4);
  rebRate("oreb_chance_pct", "oreb_chance_pct", "oreb_chances", 2.5);
  rebRate("dreb_chance_pct", "dreb_chance_pct", "dreb_chances", 4);

  fillAdv("drives", true, (p) => n(p.drives, "drives"));
  fillAdv("drive_pts", true, (p) => n(p.drives, "drive_pts"));
  fillAdv("drive_fg_pct", true, (p) => rate(n(p.drives, "drive_fg_pct")), {
    shootingPct: true,
    shot: (p) => ({ made: n(p.drives, "drive_fgm"), att: n(p.drives, "drive_fga") }),
  });
  fillAdv("drive_passes", true, (p) => n(p.drives, "drive_passes", "passes"));
  fillAdv("drive_tov", true, (p) => n(p.drives, "drive_tov", "tov"));
  fillAdv("potential_ast", true, (p) => n(p.passing, "potential_ast"));
  fillAdv("ast_pts_created", true, (p) => n(p.passing, "ast_pts_created"));
  fillAdv("secondary_ast", true, (p) => n(p.passing, "secondary_ast"));
  fillAdv("ft_ast", true, (p) => n(p.passing, "ft_ast"));
  fillAdv("pct_assisted_2pt", true, (p) => rate(n(p.scoring, "pct_ast_2pm", "pct_assisted_2pt")), {
    shootingPct: true,
  });
  fillAdv("pct_assisted_3pt", true, (p) => rate(n(p.scoring, "pct_ast_3pm", "pct_assisted_3pt")), {
    shootingPct: true,
  });
  fillAdv("touches", true, (p) => n(p.possessions, "touches"));
  fillAdv("sec_per_touch", true, (p) =>
    n(p.possessions, "avg_sec_per_touch", "sec_per_touch")
  );
  fillAdv("dist_miles", true, (p) => n(p.speed, "dist_miles", "distance"));
  fillAdv(
    "cns_fg_pct",
    true,
    (p) => rate(n(p.catchShoot, "catch_shoot_fg_pct")),
    {
      shootingPct: true,
      shot: (p) => ({
        made: n(p.catchShoot, "catch_shoot_fgm"),
        att: n(p.catchShoot, "catch_shoot_fga"),
      }),
    }
  );
  fillAdv("cns_pts", true, (p) => n(p.catchShoot, "catch_shoot_pts"));
  fillAdv(
    "pullup_fg_pct",
    true,
    (p) => rate(n(p.pullUp, "pull_up_fg_pct")),
    {
      shootingPct: true,
      shot: (p) => ({ made: n(p.pullUp, "pull_up_fgm"), att: n(p.pullUp, "pull_up_fga") }),
    }
  );
  fillAdv("pullup_pts", true, (p) => n(p.pullUp, "pull_up_pts"));
  fillAdv("paint_touches", true, (p) => n(p.paintTouch, "paint_touches"));
  fillAdv("paint_touch_pts", true, (p) => n(p.paintTouch, "paint_touch_pts"));
  fillAdv("speed", true, (p) => n(p.speed, "avg_speed", "avg_speed_off"));
  fillAdv("passes", true, (p) => n(p.passing, "passes_made", "passes"));

  const playtype = (
    ppp: NbaPlayerAdvancedLeaderMetric,
    pts: NbaPlayerAdvancedLeaderMetric,
    freq: NbaPlayerAdvancedLeaderMetric,
    typeKey: string
  ) => {
    fillAdv(ppp, true, (p) => n(p.playtype[typeKey] ?? {}, "ppp"));
    fillAdv(pts, true, (p) => {
      const bag = p.playtype[typeKey] ?? {};
      const points = n(bag, "pts");
      const gp = n(bag, "gp") ?? p.gp;
      if (points == null || !gp) return null;
      return points > 40 ? Math.round((points / gp) * 10) / 10 : points;
    });
    fillAdv(freq, true, (p) =>
      rate(
        n(
          p.playtype[typeKey] ?? {},
          "freq",
          "poss_pct",
          "pct",
          "frequency"
        )
      )
    );
  };
  playtype("iso_ppp", "iso_pts", "iso_freq", "Isolation");
  playtype("pnr_bh_ppp", "pnr_bh_pts", "pnr_bh_freq", "PRBallHandler");
  playtype("pnr_roll_ppp", "pnr_roll_pts", "pnr_roll_freq", "PRRollman");
  playtype("spotup_ppp", "spotup_pts", "spotup_freq", "Spotup");
  playtype("trans_ppp", "trans_pts", "trans_freq", "Transition");
  playtype("cut_ppp", "cut_pts", "cut_freq", "Cut");
  playtype("post_ppp", "post_pts", "post_freq", "Postup");
  playtype("handoff_ppp", "handoff_pts", "handoff_freq", "HandOff");
  playtype("offscreen_ppp", "offscreen_pts", "offscreen_freq", "OffScreen");
  playtype("oreb_ppp", "oreb_pts", "oreb_freq", "OffRebound");

  // PER: BDL に無いので box から近似 → リーグ平均 15 に正規化
  {
    const raws: { p: MergedPlayer; raw: number; qualifies: boolean }[] = [];
    for (const p of merged) {
      const min = n(p.base, "min");
      if (min == null || min < 5) continue;
      const stl = n(p.base, "stl") ?? 0;
      const blk = n(p.base, "blk") ?? 0;
      const tov = n(p.base, "tov") ?? 0;
      const fgm = n(p.base, "fgm") ?? 0;
      const fga = n(p.base, "fga") ?? 0;
      const ftm = n(p.base, "ftm") ?? 0;
      const fta = n(p.base, "fta") ?? 0;
      const fg3m = n(p.base, "fg3m") ?? 0;
      const oreb = n(p.base, "oreb") ?? 0;
      const dreb = n(p.base, "dreb") ?? 0;
      const ast = n(p.base, "ast") ?? 0;
      const pf = n(p.base, "pf", "personal_fouls") ?? 0;
      const raw =
        (fgm * 85.91 +
          stl * 53.897 +
          fg3m * 51.757 +
          ftm * 46.845 +
          blk * 39.19 +
          oreb * 39.19 +
          ast * 34.677 +
          dreb * 14.707 -
          pf * 17.174 -
          (fta - ftm) * 20.091 -
          (fga - fgm) * 39.19 -
          tov * 53.897) /
        min;
      if (!Number.isFinite(raw)) continue;
      raws.push({ p, raw, qualifies: nonPctQualifies(p) });
    }
    const mean =
      raws.length > 0
        ? raws.reduce((s, x) => s + x.raw, 0) / raws.length
        : 0;
    const scale = mean > 0 ? 15 / mean : 1;
    const rows: MetricBoardRow[] = [];
    for (const { p, raw, qualifies } of raws) {
      const row = rowOf(p, Math.round(raw * scale * 10) / 10);
      if (row) rows.push({ ...row, qualifies });
    }
    season.per = commitBoard(
      playerMetricsAccum,
      "per",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }

  fillAdv("clutch_pts", true, (p) => n(p.clutchBase, "pts"));
  fillAdv("clutch_fg_pct", true, (p) => rate(n(p.clutchBase, "fg_pct")), {
    shootingPct: true,
    shot: (p) => ({ made: n(p.clutchBase, "fgm"), att: n(p.clutchBase, "fga") }),
  });
  fillAdv("clutch_usg", true, (p) =>
    rate(n(p.clutchAdvanced, "usg_pct", "usage_percentage"))
  );

  // RIM% / C3%: ゾーン試投で絞る（全体 FG/3P 決め本数はゾーンに厳しすぎる）
  {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const fgaPg = n(
        p.shootingZone,
        "restricted_area_fga",
        "restricted_fga"
      );
      const fga = makesTotal(fgaPg, p.gp);
      const need = Math.ceil((50 * Math.min(82, Math.max(0, p.teamGames))) / 82);
      const pct = rate(
        n(p.shootingZone, "restricted_area_fg_pct", "restricted_fg_pct")
      );
      if (pct == null) continue;
      const row = rowOf(p, pct, {
        made: n(p.shootingZone, "restricted_area_fgm", "restricted_fgm"),
        att: fgaPg,
      });
      if (!row) continue;
      rows.push({
        ...row,
        qualifies: nonPctQualifies(p) && fga != null && fga >= need,
      });
    }
    season.restricted_fg_pct = commitBoard(
      playerMetricsAccum,
      "restricted_fg_pct",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }
  fillAdv("restricted_pts", true, (p) => {
    const fgm = n(
      p.shootingZone,
      "restricted_area_fgm",
      "restricted_fgm"
    );
    return fgm == null ? null : Math.round(fgm * 2 * 10) / 10;
  });
  {
    const rows: MetricBoardRow[] = [];
    for (const p of merged) {
      const fgaPg = n(p.shootingZone, "corner_3_fga", "corner3_fga");
      const fga = makesTotal(fgaPg, p.gp);
      const need = Math.ceil((25 * Math.min(82, Math.max(0, p.teamGames))) / 82);
      const pct = rate(
        n(p.shootingZone, "corner_3_fg_pct", "corner3_fg_pct")
      );
      if (pct == null) continue;
      const row = rowOf(p, pct, {
        made: n(p.shootingZone, "corner_3_fgm", "corner3_fgm"),
        att: fgaPg,
      });
      if (!row) continue;
      rows.push({
        ...row,
        qualifies: nonPctQualifies(p) && fga != null && fga >= need,
      });
    }
    season.corner3_pct = commitBoard(
      playerMetricsAccum,
      "corner3_pct",
      rows,
      true,
      LEADER_BOARD_LIMIT
    );
  }
  fillAdv("corner3_pts", true, (p) => {
    const fgm = n(p.shootingZone, "corner_3_fgm", "corner3_fgm");
    return fgm == null ? null : Math.round(fgm * 3 * 10) / 10;
  });

  // 守備%は低いほど良い
  fillAdv("matchup_fg_pct", false, (p) =>
    rate(n(p.defOverall, "d_fg_pct", "def_fg_pct", "fg_pct"))
  );
  fillAdv("matchup_3pt_pct", false, (p) =>
    rate(n(p.def3p, "fg3_pct", "d_fg3_pct", "fg_pct"))
  );
  fillAdv("opp_2p_pct", false, (p) =>
    rate(n(p.def2p, "fg2_pct", "d_fg2_pct", "fg_pct"))
  );
  fillAdv("opp_3p_pct", false, (p) =>
    rate(n(p.def3p, "fg3_pct", "d_fg3_pct", "fg_pct"))
  );
  fillAdv("opp_lt6_pct", false, (p) =>
    rate(n(p.defLt6, "lt_06_pct", "lt_6_pct", "fg_pct", "d_fg_pct"))
  );
  fillAdv("opp_lt10_pct", false, (p) =>
    rate(n(p.defLt10, "lt_10_pct", "fg_pct", "d_fg_pct"))
  );
  fillAdv("opp_gt15_pct", false, (p) =>
    rate(n(p.defGt15, "gt_15_pct", "fg_pct", "d_fg_pct"))
  );

  const boxWithMpg = [
    "pts",
    "reb",
    "oreb",
    "dreb",
    "ast",
    "stl",
    "blk",
    "tov",
    "pf",
    "fg3m",
  ] as const;
  for (const id of boxWithMpg) {
    for (const row of season[id] ?? []) {
      const mpg = playerMetricsAccum.get(row.playerId)?.metrics.min?.value;
      if (mpg != null && Number.isFinite(mpg)) {
        row.mpg = Math.round(mpg * 10) / 10;
      }
    }
  }

  const playerMetrics: NbaPlayerSeasonMetricsWrite[] = [];
  if (seasonType === "regular") {
    for (const [playerId, bag] of playerMetricsAccum) {
      playerMetrics.push({
        playerId,
        teamId: bag.teamId,
        gamesPlayed: bag.gamesPlayed,
        metrics: bag.metrics,
      });
    }
  }

  return {
    bundle: {
      season: seasonType === "regular" ? season : emptyBoard(),
      playoffs: seasonType === "playoffs" ? season : emptyBoard(),
      last10: emptyBoard(),
      asOfLabel: `BDL · ${input.seasonKey} · ${seasonType}`,
    },
    playerMetrics,
  };
}
