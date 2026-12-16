/**
 * TEAM 部門の生成監査。
 * npx tsx --tsconfig tsconfig.json scripts/audit-nba-quiz-team.ts
 */
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { fetchPlayerStatLeaders } from "@/lib/nba/playerStatLeaders/fetchPlayerStatLeadersClient";
import { fetchLeagueTeamStats } from "@/lib/nba/leagueTeamStats/fetchLeagueTeamStatsClient";
import { fetchNbaLeagueHub } from "@/lib/nba/leagueHub/fetchNbaLeagueHubClient";
import { fetchTeamRostersSnapshot } from "@/lib/nba/teamRosters/fetchTeamRostersClient";
import { fetchTeamPayrollsSnapshot } from "@/lib/nba/teamPayroll/fetchTeamPayrollClient";
import {
  fetchNbaQuizCareerKit,
  nbaQuizCareerCandidateIds,
} from "@/lib/nba/quiz/fetchNbaQuizCareerPaths";
import { fetchNbaQuizGameKit } from "@/lib/nba/quiz/fetchNbaQuizGameKit";
import { fetchNbaQuizPriorSeasonLeaders } from "@/lib/nba/quiz/fetchNbaQuizPriorSeasonLeaders";
import {
  nbaQuizBuildSalaryPool,
  nbaQuizNameMapFromLeaders,
} from "@/lib/nba/quiz/nbaQuizSalaryPool";
import { nbaQuizBuildRosterPool } from "@/lib/nba/quiz/nbaQuizRosterPool";
import {
  createNbaQuizGenerateState,
  nbaQuizGenerateNext,
} from "@/lib/nba/quiz/nbaQuizGenerate";
import { nbaQuizTeamAbbr } from "@/lib/nba/quiz/nbaQuizTeamScope";

const API = process.env.UNITERZ_API_BASE_URL?.trim() || "https://www.uniterz.app";

/** 移籍パス問題のプロンプトから path 行を抜き、チーム略称が含まれるか見る */
function careerPathLeak(
  prompt: string,
  teamAbbr: string
): string | null {
  const lines = prompt.split("\n").map((l) => l.trim()).filter(Boolean);
  const pathLine = lines.find((l) => l.includes("→"));
  if (!pathLine) return null;
  const hops = pathLine.split("→").map((x) => x.trim().toUpperCase());
  if (!hops.includes(teamAbbr.toUpperCase())) {
    return pathLine;
  }
  return null;
}

async function main() {
  const [
    playersPayload,
    teamsPayload,
    hubPayload,
    rosters,
    payroll,
    prior,
    gameKit,
  ] = await Promise.all([
    fetchPlayerStatLeaders({ apiBaseUrl: API }),
    fetchLeagueTeamStats({ apiBaseUrl: API, season: null }),
    fetchNbaLeagueHub({ apiBaseUrl: API }),
    fetchTeamRostersSnapshot({
      apiBaseUrl: API,
      season: CURRENT_NBA_SEASON_KEY,
    }),
    fetchTeamPayrollsSnapshot({
      apiBaseUrl: API,
      season: CURRENT_NBA_SEASON_KEY,
    }),
    fetchNbaQuizPriorSeasonLeaders({ apiBaseUrl: API }),
    fetchNbaQuizGameKit({ apiBaseUrl: API }),
  ]);

  const playerBoard = playersPayload.bundle.season;
  const nameById = nbaQuizNameMapFromLeaders(playerBoard);
  const salaryPool = nbaQuizBuildSalaryPool(payroll.bundle, nameById);
  const rosterPlayers = nbaQuizBuildRosterPool(rosters.bundle);
  for (const r of rosterPlayers) {
    if (!nameById.has(r.playerId)) nameById.set(r.playerId, r.name);
  }
  const careerKit = await fetchNbaQuizCareerKit({
    apiBaseUrl: API,
    playerIds: nbaQuizCareerCandidateIds(
      playerBoard,
      rosterPlayers
        .filter((p) => p.gp >= 35 && p.ppg >= 8)
        .map((p) => p.playerId)
    ),
    nameByPlayerId: nameById,
  });
  const hub = hubPayload.hub;
  const base = {
    playerLeaders: playerBoard,
    teams: teamsPayload.bundle.season,
    careerPaths: careerKit.paths,
    careerTrails: careerKit.trails,
    careerMemberships: careerKit.memberships,
    salaryPlayers: salaryPool.players,
    teamPayrolls: salaryPool.teams,
    zones: hub?.zones ?? [],
    value: hub?.value ?? null,
    highs: hub?.highs,
    streaks: hub?.streaks ?? null,
    counts: hub?.counts ?? null,
    hot: hub?.hot ?? [],
    cold: hub?.cold ?? [],
    ptsDelta: hub?.ptsDelta ?? null,
    milestones: hub?.milestones ?? null,
    hubPlayers: hub?.players ?? [],
    priorSeasonLeaders: prior,
    rosterPlayers,
    gameKit,
  };

  for (const tid of [
    "nba-lakers",
    "nba-celtics",
    "nba-76ers",
    "nba-thunder",
  ]) {
    const abbr = nbaQuizTeamAbbr(tid);
    const state = createNbaQuizGenerateState(Math.random);
    let ok = 0;
    let fail = 0;
    let missingDetail = 0;
    let pathLeaks = 0;
    const leakSamples: string[] = [];
    const types = new Map<string, number>();
    const samples: string[] = [];
    for (let i = 0; i < 40; i += 1) {
      const q = nbaQuizGenerateNext({ ...base, scopeTeamId: tid }, state);
      if (!q) {
        fail += 1;
        continue;
      }
      ok += 1;
      const t = q.id.split(":").slice(0, 2).join(":");
      types.set(t, (types.get(t) || 0) + 1);
      if (q.kind === "order" && (q.choices || []).some((c) => !c.detail)) {
        missingDetail += 1;
      }
      if (String(q.id).startsWith("cp:")) {
        const leak = careerPathLeak(q.prompt, abbr);
        if (leak) {
          pathLeaks += 1;
          if (leakSamples.length < 5) {
            leakSamples.push(`${q.id} ${leak}`);
          }
        }
      }
      if (samples.length < 5) {
        samples.push(`[${q.difficulty}] ${q.prompt.replace(/\n/g, " / ").slice(0, 70)}`);
      }
    }
    const top = [...types.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    console.log("\n" + tid, {
      ok,
      fail,
      missingDetail,
      pathLeaks,
      top,
    });
    for (const s of samples) console.log("  ", s);
    for (const s of leakSamples) console.log("  LEAK", s);
    if (pathLeaks > 0 || missingDetail > 0) {
      process.exitCode = 1;
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
