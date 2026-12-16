/**
 * リーグ部門で 50 問生成し、出題の内訳を表示する。
 * 使い方: npx tsx --tsconfig tsconfig.json scripts/sample-nba-quiz-50.ts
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
  type NbaQuizGeneratePool,
} from "@/lib/nba/quiz/nbaQuizGenerate";

const API = process.env.UNITERZ_API_BASE_URL?.trim() || "https://www.uniterz.app";

function classify(id: string): string {
  if (id.startsWith("gw:jer")) return "当てる・背番号";
  if (id.startsWith("gw:dr")) return "当てる・ドラフト";
  if (id.startsWith("gw:pf")) return "当てる・プロフィール";
  if (id.startsWith("gw:statc")) return "当てる・スタッツ4択";
  if (id.startsWith("gw:stat")) return "当てる・スタッツ名前入力";
  if (id.startsWith("ord:ppg")) return "並び替え・PPG";
  if (id.startsWith("ord:height")) return "並び替え・身長";
  if (id.startsWith("ord:draft")) return "並び替え・ドラフト";
  if (id.startsWith("ord:salary")) return "並び替え・年俸";
  if (id.startsWith("odd:top1")) return "仲間外れ・全体1位でない";
  if (id.startsWith("odd:cty")) return "仲間外れ・出身国";
  if (id.startsWith("odd:dy")) return "仲間外れ・ドラフト年";
  if (id.startsWith("odd:tm")) return "仲間外れ・所属経験なし";
  if (id.startsWith("fr:hc")) return "フランチャイズ・HC";
  if (id.startsWith("fr:arena")) return "フランチャイズ・アリーナ";
  if (id.startsWith("fr:titles")) return "フランチャイズ・優勝";
  if (id.startsWith("cp:")) return "キャリア・移籍パス";
  if (id.startsWith("cr:trail")) return "キャリア・PPG推移";
  if (id.startsWith("cr:tm")) return "キャリア・チームメイト";
  if (id.startsWith("sal:")) return "年俸";
  if (id.startsWith("zn:")) return "ショットゾーン";
  if (id.startsWith("hi:") || id.startsWith("gm:50")) return "シーズンハイ";
  if (
    id.startsWith("cnt:") ||
    id.startsWith("form:") ||
    id.startsWith("ptd:") ||
    id.startsWith("ms:")
  ) {
    return "シーズン記録板";
  }
  if (id.startsWith("gm:")) return "試合・連勝・勝利数";
  if (id.startsWith("prior:")) return "過去季タイトル";
  if (id.startsWith("pb:") || id.startsWith("ps:")) return "選手スタッツ比較";
  if (id.startsWith("tb:") || id.startsWith("tm:tw")) return "チームスタッツ比較";
  if (id.startsWith("tm:")) return "チーム部門系";
  return `その他(${id.split(":").slice(0, 2).join(":")})`;
}

async function main() {
  console.error(`API=${API} season=${CURRENT_NBA_SEASON_KEY}`);
  console.error("fetching pool…");

  const [playersPayload, teamsPayload, hubPayload, rosters, payroll, prior, gameKit] =
    await Promise.all([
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
  const teams = teamsPayload.bundle.season;
  const hub = hubPayload.hub;

  const nameById = nbaQuizNameMapFromLeaders(playerBoard);
  const salaryPool = nbaQuizBuildSalaryPool(payroll.bundle, nameById);
  const rosterPlayers = nbaQuizBuildRosterPool(rosters.bundle);
  const extraIds = rosterPlayers
    .filter((p) => p.gp >= 35 && p.ppg >= 8)
    .map((p) => p.playerId);
  for (const r of rosterPlayers) {
    if (!nameById.has(r.playerId)) nameById.set(r.playerId, r.name);
  }

  console.error("fetching career kit…");
  const careerIds = nbaQuizCareerCandidateIds(playerBoard, extraIds);
  const careerKit = await fetchNbaQuizCareerKit({
    apiBaseUrl: API,
    playerIds: careerIds,
    nameByPlayerId: nameById,
  });

  const pool: NbaQuizGeneratePool = {
    playerLeaders: playerBoard,
    teams,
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

  console.error(
    `pool ready: roster=${rosterPlayers.length} salary=${salaryPool.players.length} paths=${careerKit.paths.length} trails=${careerKit.trails.length} teams=${teams.length}`
  );

  const state = createNbaQuizGenerateState(Math.random);
  const rows: {
    n: number;
    diff: string;
    type: string;
    kind: string;
    prompt: string;
    choices: string;
    hints: string;
  }[] = [];

  for (let i = 0; i < 50; i += 1) {
    const q = nbaQuizGenerateNext(pool, state);
    if (!q) {
      console.error(`stopped at ${i}: generate returned null`);
      break;
    }
    const choices = (q.choices ?? []).map((c) => c.label).join(" | ");
    rows.push({
      n: i + 1,
      diff: q.difficulty,
      type: classify(q.id),
      kind: q.kind,
      prompt: q.prompt.replace(/\n/g, " / "),
      choices: choices.slice(0, 140),
      hints: q.hints.join(" → "),
    });
  }

  const byDiff: Record<string, number> = {};
  const byType: Record<string, number> = {};
  for (const r of rows) {
    byDiff[r.diff] = (byDiff[r.diff] ?? 0) + 1;
    byType[r.type] = (byType[r.type] ?? 0) + 1;
  }

  console.log("\n=== 難易度 ===");
  for (const [k, v] of Object.entries(byDiff).sort()) {
    console.log(`${k}: ${v}`);
  }
  console.log("\n=== タイプ別 ===");
  for (const [k, v] of Object.entries(byType).sort((a, b) => b[1] - a[1])) {
    console.log(`${v}\t${k}`);
  }
  console.log("\n=== 50問一覧 ===");
  for (const r of rows) {
    console.log(
      `#${String(r.n).padStart(2, "0")} [${r.diff}] ${r.type}\n  Q: ${r.prompt}\n  A候補: ${r.choices}\n  HINT: ${r.hints}\n`
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
