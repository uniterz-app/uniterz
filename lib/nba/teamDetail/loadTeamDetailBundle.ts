/**
 * チーム詳細の寄せ読み（Firestore のみ）。
 * 公開 API /api/nba/team-detail が使う。
 *
 * クライアントは 1 fetch。CDN も team+season の 1 URL に集約。
 */
import type { Firestore } from "firebase-admin/firestore";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { resolveNbaStatsDisplaySeasonKey, resolveNbaRosterInjuryDisplaySeasonKey } from "@/lib/nba/resolveNbaStatsDisplaySeason";
import { loadTeamRosterSlice } from "@/lib/nba/teamRosters/loadTeamRostersSnapshot";
import { buildMatchupRosterReport } from "@/lib/nba/teamRosters/buildMatchupRosterReport";
import { loadTeamPayroll } from "@/lib/nba/teamPayroll/loadTeamPayrollSnapshot";
import { loadTeamGameLog } from "@/lib/nba/teamGameLog/loadTeamGameLog";
import { loadTeamGameLogDetail } from "@/lib/nba/teamGameLog/loadTeamGameLogDetail";
import type { NbaTeamGameLogDetail } from "@/lib/nba/teamGameLog/teamGameLogDetail";
import type { NbaTeamPositionDefense } from "@/lib/nba/teamGameLog/teamPositionDefense";
import { loadTeamInjury } from "@/lib/nba/teamInjuries/loadTeamInjuriesSnapshot";
import { loadNbaConferenceStandings } from "@/lib/nba/standings/loadNbaConferenceStandings";
import { findNbaConferenceStandingsRow } from "@/lib/nba/standings/findNbaConferenceStandingsRow";
import { loadTeamSeasonRecordsApiPayload } from "@/lib/nba/insights/loadTeamSeasonRecordsApi";
import { loadTeamAceOutRecordsApiPayload } from "@/lib/nba/insights/loadAceOutRecordsApi";
import { loadTeamShapeRecordsApiPayload } from "@/lib/nba/teamShapes/loadTeamShapeRecordsApi";
import type { NbaStatsSnapshotSource } from "@/lib/nba/nbaStatsSnapshotCacheControl";
import type { NbaRosterTeamBlock } from "@/lib/predict/nbaRoster";
import type {
  NbaTeamInjuryEntry,
  NbaTeamPayroll,
} from "@/lib/predict/nbaTeamDetailPreviewMocks";
import type { NbaConferenceStandingsRow } from "@/lib/nba/nbaConferenceStandings";
import type { NbaTeamGameLogSlice } from "@/lib/nba/teamGameLog/teamGameLogTypes";
import type { NbaTeamAceOutRecord } from "@/lib/nba/insights/aceOutRecordTypes";
import type { NbaTeamStrengthSplit } from "@/lib/nba/insights/fetchTeamStrengthSplitClient";
import type { NbaTeamDetailShapeEdges } from "@/lib/nba/teamShapes/fetchTeamShapeEdgesClient";
import { loadTeamOffseasonMoves } from "@/lib/nba/offseasonMoves/loadOffseasonMovesSnapshot";
import type { NbaTeamOffseasonMoves } from "@/lib/nba/offseasonMoves/offseasonMovesTypes";
import { loadTeamDisciplineSlice } from "@/lib/nba/discipline/nbaDisciplineSnapshot";
import type { NbaDisciplineDetailSlice } from "@/lib/nba/discipline/disciplineTypes";

/** 今季この試合数を超えたら OFFSEASON MOVES を出さない（開幕後およそ 1 か月） */
const OFFSEASON_MOVES_MAX_FINALS = 15;

export type NbaTeamDetailApiPayload = {
  ok: true;
  season: string;
  teamId: string;
  rosterBlock: NbaRosterTeamBlock | null;
  payroll: NbaTeamPayroll | null;
  gameLog: NbaTeamGameLogSlice | null;
  /** 全試合・スプリット平均・H2H 平均（ingest 前の季は null）。ポジション別失点は `positionDefense` 側だけに載せる */
  gameLogDetail: Omit<NbaTeamGameLogDetail, "positionDefense"> | null;
  /** 直近 10 試合の、試合前の相手勝率の平均 */
  last10OppWinPct?: number | null;
  /** ポジション別失点（スタッツ表示シーズン。box の無い季は null） */
  positionDefense: (NbaTeamPositionDefense & { season: string }) | null;
  standingsRow: NbaConferenceStandingsRow | null;
  injuries: NbaTeamInjuryEntry[];
  strengthSplit: NbaTeamStrengthSplit;
  aceOut: NbaTeamAceOutRecord | null;
  shapeEdges: NbaTeamDetailShapeEdges;
  offseasonMoves: NbaTeamOffseasonMoves | null;
  /** TECH / FLAG / EJECT / FINES（スタッツ表示シーズン） */
  discipline: NbaDisciplineDetailSlice | null;
  source: NbaStatsSnapshotSource;
  updatedAt: string | null;
};

function newestIso(...vals: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestMs = -1;
  for (const v of vals) {
    if (!v) continue;
    const ms = Date.parse(v);
    if (!Number.isFinite(ms)) continue;
    if (ms > bestMs) {
      bestMs = ms;
      best = v;
    }
  }
  return best;
}

function emptyStrength(): NbaTeamStrengthSplit {
  return {
    vsOver500: { wins: 0, losses: 0 },
    vsUnder500: { wins: 0, losses: 0 },
  };
}

function emptyShapeEdges(season: string): NbaTeamDetailShapeEdges {
  return { season, fromPriorSeason: false, edges: [] };
}

function edgesFromShapePayload(
  payload: Awaited<ReturnType<typeof loadTeamShapeRecordsApiPayload>>,
  teamId: string,
  season: string,
  fromPriorSeason: boolean
): NbaTeamDetailShapeEdges {
  const row = payload.teams.find((t) => t.teamId === teamId);
  if (!row?.edges?.length) return emptyShapeEdges(season);
  return {
    season,
    fromPriorSeason,
    edges: row.edges.map((e) => ({
      kind: e.kind,
      shapeId: e.shapeId,
      labelEn: e.labelEn,
      labelJa: e.labelJa,
      conditionEn: e.conditionEn,
      conditionJa: e.conditionJa,
      when: e.when,
      games: e.games,
      winPct: e.winPct,
      deltaWinPct: e.deltaWinPct,
    })),
  };
}

async function loadShapeEdges(
  db: Firestore,
  season: string,
  teamId: string
): Promise<{
  shapeEdges: NbaTeamDetailShapeEdges;
  source: NbaStatsSnapshotSource;
  updatedAt: string | null;
}> {
  const current = await loadTeamShapeRecordsApiPayload(db, season, teamId);
  return {
    shapeEdges: edgesFromShapePayload(current, teamId, season, false),
    source: current.source === "firestore" ? "firestore" : "empty",
    updatedAt:
      typeof current.builtAtMs === "number" && current.builtAtMs > 0
        ? new Date(current.builtAtMs).toISOString()
        : null,
  };
}

export async function loadTeamDetailBundle(
  db: Firestore,
  opts: { teamId: string; seasonKey?: string }
): Promise<NbaTeamDetailApiPayload> {
  const teamId = String(opts.teamId ?? "").trim();
  const preferred = opts.seasonKey ?? CURRENT_NBA_SEASON_KEY;
  const [statsDisplay, liveDisplay] = await Promise.all([
    resolveNbaStatsDisplaySeasonKey(db, preferred),
    resolveNbaRosterInjuryDisplaySeasonKey(db, preferred),
  ]);
  const statsSeason = statsDisplay.seasonKey;
  const liveSeason = liveDisplay.seasonKey;
  /**
   * FORM / 連勝 / シーズン W–L / seed は「カレンダー今季」を正にする。
   * スタッツ表示が前期フォールバックのとき、standings だけ前期を読むと
   * game log 空（L10 0-0）なのに FREEZE L8・45-37 が残る。
   * SPLITS の vs .500 と EDGE（shapes）も今季のみ（無ければ 0-0 / 中身なし）。
   * リーグ指標・ace-out は引き続き statsSeason。
   */
  const formSeason = statsDisplay.fromPriorSeason
    ? statsDisplay.calendarSeasonKey
    : statsSeason;

  const [
    rosterSlice,
    payrollPayload,
    gameLogPayload,
    standingsPayload,
    injuryPayload,
    seasonRecords,
    aceOutPayload,
    shapes,
    offseason,
    discipline,
    gameLogDetailPayload,
    statsSeasonDetailPayload,
  ] = await Promise.all([
    loadTeamRosterSlice(db, liveSeason, teamId),
    loadTeamPayroll(db, liveSeason, teamId),
    loadTeamGameLog(db, formSeason, teamId),
    loadNbaConferenceStandings(db, formSeason),
    loadTeamInjury(db, liveSeason, teamId),
    loadTeamSeasonRecordsApiPayload(db, formSeason),
    loadTeamAceOutRecordsApiPayload(db, statsSeason),
    loadShapeEdges(db, formSeason, teamId),
    loadTeamOffseasonMoves(db, liveSeason, teamId),
    loadTeamDisciplineSlice(db, statsSeason, teamId),
    loadTeamGameLogDetail(db, formSeason, teamId),
    statsSeason === formSeason
      ? null
      : loadTeamGameLogDetail(db, statsSeason, teamId),
  ]);

  const positionDefenseSource = (statsSeasonDetailPayload ?? gameLogDetailPayload)
    .detail?.positionDefense;
  const positionDefense = positionDefenseSource
    ? { ...positionDefenseSource, season: statsSeason }
    : null;
  let gameLogDetail: NbaTeamDetailApiPayload["gameLogDetail"] = null;
  if (gameLogDetailPayload.detail) {
    const { positionDefense: _omit, ...rest } = gameLogDetailPayload.detail;
    gameLogDetail = rest;
  }

  const offseasonMoves =
    (gameLogPayload.log?.finalCount ?? 0) <= OFFSEASON_MOVES_MAX_FINALS
      ? offseason.moves
      : null;

  let rosterBlock: NbaRosterTeamBlock | null = null;
  const team = rosterSlice.team;
  if (team) {
    const report = buildMatchupRosterReport(teamId, teamId, team, team);
    rosterBlock = report?.home ?? null;
  }

  const standingsRow = findNbaConferenceStandingsRow(
    standingsPayload.board,
    teamId
  );

  const seasonRow = seasonRecords.teams.find((t) => t.teamId === teamId);
  const strengthSplit: NbaTeamStrengthSplit = seasonRow
    ? {
        vsOver500: {
          wins: seasonRow.vsOver500?.wins ?? 0,
          losses: seasonRow.vsOver500?.losses ?? 0,
        },
        vsUnder500: {
          wins: seasonRow.vsUnder500?.wins ?? 0,
          losses: seasonRow.vsUnder500?.losses ?? 0,
        },
      }
    : emptyStrength();

  const aceRow = aceOutPayload.teams.find((t) => t.teamId === teamId) ?? null;

  const sources: Array<NbaStatsSnapshotSource | string | undefined> = [
    rosterSlice.source,
    payrollPayload.source,
    gameLogPayload.source,
    standingsPayload.source === "firestore" ? "firestore" : "empty",
    injuryPayload.source,
    seasonRecords.source,
    aceOutPayload.source,
    shapes.source,
  ];
  const source: NbaStatsSnapshotSource = sources.some((s) => s === "firestore")
    ? "firestore"
    : "empty";

  return {
    ok: true,
    season: statsSeason,
    teamId,
    rosterBlock,
    payroll: payrollPayload.payroll,
    gameLog: gameLogPayload.log,
    gameLogDetail,
    positionDefense,
    standingsRow,
    injuries: injuryPayload.injuries ?? [],
    strengthSplit,
    aceOut: aceRow,
    shapeEdges: shapes.shapeEdges,
    offseasonMoves,
    discipline,
    source,
    updatedAt: newestIso(
      rosterSlice.updatedAt,
      payrollPayload.updatedAt,
      gameLogPayload.updatedAt,
      standingsPayload.updatedAt,
      injuryPayload.updatedAt,
      seasonRecords.updatedAt,
      aceOutPayload.updatedAt,
      shapes.updatedAt,
      offseason.updatedAt
    ),
  };
}
