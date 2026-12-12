/**
 * 試合カード予想ツール用の寄せ読み（Firestore のみ）。
 * Injury + Roster + Stats（リーグ行はサーバー内で消費し、組み立て済みだけ返す）。
 *
 * Insight（Pro / auth）は含めない。
 */
import type { Firestore } from "firebase-admin/firestore";
import {
  CURRENT_NBA_SEASON_KEY,
  previousNbaSeasonKey,
} from "@/lib/rankings/nbaSeason";
import { resolveNbaStatsDisplaySeasonKey, resolveNbaRosterInjuryDisplaySeasonKey } from "@/lib/nba/resolveNbaStatsDisplaySeason";
import { loadMatchupRosters } from "@/lib/nba/teamRosters/loadTeamRostersSnapshot";
import { loadTeamInjuriesSnapshot } from "@/lib/nba/teamInjuries/loadTeamInjuriesSnapshot";
import { loadTeamGameLog } from "@/lib/nba/teamGameLog/loadTeamGameLog";
import { loadTeamGameLogDetail } from "@/lib/nba/teamGameLog/loadTeamGameLogDetail";
import { loadNbaConferenceStandings } from "@/lib/nba/standings/loadNbaConferenceStandings";
import { findNbaConferenceStandingsRow } from "@/lib/nba/standings/findNbaConferenceStandingsRow";
import {
  averageLast10OpponentWinPct,
  type NbaMatchupTrendSource,
} from "@/lib/nba/predict/buildMatchupTrend";
import { loadLeagueTeamStatsSnapshot } from "@/lib/nba/leagueTeamStats/loadLeagueTeamStatsSnapshot";
import { enrichLeagueTeamStatsBundle } from "@/lib/predict/nbaLeagueTeamStatsMocks";
import { buildMatchupTeamStatsBundle } from "@/lib/nba/predict/buildMatchupTeamStatsBundle";
import {
  leagueTeamRowsNeedPrior,
  mergePriorSeasonTeamRows,
} from "@/lib/nba/leagueTeamStats/mergePriorSeasonTeamRows";
import { buildMatchupRosterReport } from "@/lib/nba/teamRosters/buildMatchupRosterReport";
import type { NbaStatsSnapshotSource } from "@/lib/nba/nbaStatsSnapshotCacheControl";
import type { NbaTeamInjuryEntry } from "@/lib/predict/nbaTeamDetailPreviewMocks";
import type { NbaRosterReport } from "@/lib/predict/nbaRoster";
import type { NbaTeamStatsBundle } from "@/lib/predict/nbaTeamStatsPreviewMocks";
import type { NbaTeamRosterDocTeam } from "@/lib/nba/teamRosters/teamRosterTypes";

export type NbaMatchupDetailApiPayload = {
  ok: true;
  season: string;
  homeTeamId: string;
  awayTeamId: string;
  /** 生ロスター（クライアントで report 化・TopScorer 共有用） */
  rosterHome: NbaTeamRosterDocTeam | null;
  rosterAway: NbaTeamRosterDocTeam | null;
  /** 組み立て済み（タブ即表示用） */
  roster: NbaRosterReport | null;
  injuryHome: NbaTeamInjuryEntry[];
  injuryAway: NbaTeamInjuryEntry[];
  injuryUpdatedAt: string | null;
  stats: NbaTeamStatsBundle;
  /** 予想 TREND の材料。tipAtMs はクライアントで当てる */
  trendHome?: NbaMatchupTrendSource;
  trendAway?: NbaMatchupTrendSource;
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

export async function loadMatchupDetailBundle(
  db: Firestore,
  opts: {
    homeTeamId: string;
    awayTeamId: string;
    seasonKey?: string;
  }
): Promise<NbaMatchupDetailApiPayload> {
  const homeTeamId = String(opts.homeTeamId ?? "").trim();
  const awayTeamId = String(opts.awayTeamId ?? "").trim();
  const preferred = opts.seasonKey ?? CURRENT_NBA_SEASON_KEY;
  const [statsDisplay, liveDisplay] = await Promise.all([
    resolveNbaStatsDisplaySeasonKey(db, preferred),
    resolveNbaRosterInjuryDisplaySeasonKey(db, preferred),
  ]);
  const statsSeason = statsDisplay.seasonKey;
  const liveSeason = liveDisplay.seasonKey;
  /** 直近フォームはカレンダー今季。前期フォールバック時に空 log と矛盾しない */
  const formSeason = statsDisplay.fromPriorSeason
    ? statsDisplay.calendarSeasonKey
    : statsSeason;

  const [
    rosterPayload,
    injurySnap,
    leaguePayload,
    homeLogPayload,
    awayLogPayload,
    homeLogDetail,
    awayLogDetail,
    standingsPayload,
  ] = await Promise.all([
      loadMatchupRosters(db, liveSeason, homeTeamId, awayTeamId),
      loadTeamInjuriesSnapshot(db, liveSeason),
      loadLeagueTeamStatsSnapshot(db, statsSeason),
      loadTeamGameLog(db, formSeason, homeTeamId),
      loadTeamGameLog(db, formSeason, awayTeamId),
      loadTeamGameLogDetail(db, formSeason, homeTeamId),
      loadTeamGameLogDetail(db, formSeason, awayTeamId),
      loadNbaConferenceStandings(db, statsDisplay.calendarSeasonKey),
    ]);

  const roster = buildMatchupRosterReport(
    homeTeamId,
    awayTeamId,
    rosterPayload.home,
    rosterPayload.away
  );

  const injuryHome = injurySnap.bundle.teams[homeTeamId] ?? [];
  const injuryAway = injurySnap.bundle.teams[awayTeamId] ?? [];

  const enriched = enrichLeagueTeamStatsBundle(
    leaguePayload.bundle,
    leaguePayload.source
  );
  let seasonRows = enriched.season;
  if (
    !statsDisplay.fromPriorSeason &&
    statsSeason === statsDisplay.calendarSeasonKey &&
    leagueTeamRowsNeedPrior(seasonRows)
  ) {
    const priorPayload = await loadLeagueTeamStatsSnapshot(
      db,
      previousNbaSeasonKey(statsSeason)
    );
    const priorRows = enrichLeagueTeamStatsBundle(
      priorPayload.bundle,
      priorPayload.source
    ).season;
    if (priorRows.length > 0) {
      seasonRows = mergePriorSeasonTeamRows(seasonRows, priorRows);
    }
  }
  const stats = buildMatchupTeamStatsBundle({
    homeTeamId,
    awayTeamId,
    seasonRows,
    last10Rows: enriched.last10,
    homeLog: homeLogPayload.log,
    awayLog: awayLogPayload.log,
  });

  const sources: Array<string | undefined> = [
    rosterPayload.source,
    injurySnap.source,
    leaguePayload.source,
    homeLogPayload.source,
    awayLogPayload.source,
    standingsPayload.source === "firestore" ? "firestore" : "empty",
  ];
  const source: NbaStatsSnapshotSource = sources.some((s) => s === "firestore")
    ? "firestore"
    : "empty";

  const stripDetail = (
    detail: (typeof homeLogDetail)["detail"]
  ): NbaMatchupTrendSource["gameLogDetail"] => {
    if (!detail) return null;
    const { positionDefense: _omit, ...rest } = detail;
    return rest;
  };

  const trendHome: NbaMatchupTrendSource = {
    season: formSeason,
    gameLog: homeLogPayload.log,
    gameLogDetail: stripDetail(homeLogDetail.detail),
    standingsRow: findNbaConferenceStandingsRow(
      standingsPayload.board,
      homeTeamId
    ),
    last10OppWinPct: averageLast10OpponentWinPct(homeLogDetail.detail?.games ?? []),
  };
  const trendAway: NbaMatchupTrendSource = {
    season: formSeason,
    gameLog: awayLogPayload.log,
    gameLogDetail: stripDetail(awayLogDetail.detail),
    standingsRow: findNbaConferenceStandingsRow(
      standingsPayload.board,
      awayTeamId
    ),
    last10OppWinPct: averageLast10OpponentWinPct(awayLogDetail.detail?.games ?? []),
  };

  return {
    ok: true,
    season: statsSeason,
    homeTeamId,
    awayTeamId,
    rosterHome: rosterPayload.home,
    rosterAway: rosterPayload.away,
    roster,
    injuryHome,
    injuryAway,
    injuryUpdatedAt: injurySnap.updatedAt,
    stats,
    trendHome,
    trendAway,
    source,
    updatedAt: newestIso(
      rosterPayload.updatedAt,
      injurySnap.updatedAt,
      leaguePayload.updatedAt,
      homeLogPayload.updatedAt,
      awayLogPayload.updatedAt,
      homeLogDetail.updatedAt,
      awayLogDetail.updatedAt,
      standingsPayload.updatedAt
    ),
  };
}
