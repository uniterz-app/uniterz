/**
 * トレードマシン台帳の初期 TPE。
 * 出典: JJNBA Trade Exceptions Tracker（2026-12-12 更新・2026-27）。
 * 現金・ハードキャップは未記入（0 / none）。自動クロールはしない。
 */
import type {
  NbaTradeMachineTeamLedger,
  NbaTradeMachineTpeEntry,
} from "@/lib/predict/nbaTradeMachineLedger";

export const NBA_TRADE_MACHINE_LEDGER_AS_OF_JST = "2026-12-12";

type CuratedTpe = {
  teamId: string;
  amount: number;
  expiresDay: string;
  label: string;
};

/** JJNBA 一覧を teamId に寄せたもの */
const CURATED_TPES: readonly CuratedTpe[] = [
  { teamId: "nba-hornets", amount: 40_770_520, expiresDay: "2027-07-06", label: "via LaMelo Ball" },
  { teamId: "nba-grizzlies", amount: 28_872_920, expiresDay: "2027-02-03", label: "via Jaren Jackson Jr." },
  { teamId: "nba-celtics", amount: 27_678_571, expiresDay: "2027-02-05", label: "via Anfernee Simons" },
  { teamId: "nba-bucks", amount: 25_456_566, expiresDay: "2027-07-06", label: "via Giannis Antetokounmpo" },
  { teamId: "nba-thunder", amount: 17_722_222, expiresDay: "2027-07-19", label: "via Luguentz Dort" },
  { teamId: "nba-cavaliers", amount: 16_660_836, expiresDay: "2027-08-20", label: "via Max Strus" },
  { teamId: "nba-jazz", amount: 15_056_444, expiresDay: "2027-07-07", label: "via Walker Kessler" },
  { teamId: "nba-pistons", amount: 15_000_000, expiresDay: "2027-07-08", label: "via Isaiah Stewart" },
  { teamId: "nba-rockets", amount: 13_335_000, expiresDay: "2027-07-06", label: "via Dorian Finney-Smith" },
  { teamId: "nba-thunder", amount: 11_323_006, expiresDay: "2027-07-06", label: "via Isaiah Joe" },
  { teamId: "nba-timberwolves", amount: 10_774_038, expiresDay: "2027-02-03", label: "via Mike Conley Jr." },
  { teamId: "nba-nuggets", amount: 10_232_558, expiresDay: "2027-08-20", label: "via Peyton Watson" },
  { teamId: "nba-cavaliers", amount: 10_000_000, expiresDay: "2027-02-05", label: "via Lonzo Ball" },
  { teamId: "nba-hornets", amount: 9_658_536, expiresDay: "2027-09-26", label: "via Buddy Hield" },
  { teamId: "nba-hornets", amount: 8_200_962, expiresDay: "2027-02-04", label: "via Collin Sexton" },
  { teamId: "nba-mavericks", amount: 7_004_114, expiresDay: "2027-02-05", label: "via Anthony Davis" },
  { teamId: "nba-magic", amount: 7_000_000, expiresDay: "2027-02-04", label: "via Tyus Jones" },
  { teamId: "nba-thunder", amount: 6_670_882, expiresDay: "2027-02-04", label: "via Ousmane Dieng" },
  { teamId: "nba-timberwolves", amount: 6_576_120, expiresDay: "2027-02-05", label: "via Rob Dillingham" },
  { teamId: "nba-raptors", amount: 6_383_525, expiresDay: "2027-02-05", label: "via Ochai Agbaji" },
  { teamId: "nba-wizards", amount: 6_000_000, expiresDay: "2027-07-07", label: "via Jaden Hardy" },
  { teamId: "nba-wizards", amount: 5_969_250, expiresDay: "2027-07-08", label: "via D'Angelo Russell" },
  { teamId: "nba-thunder", amount: 5_764_638, expiresDay: "2027-07-06", label: "via Aaron Wiggins" },
  { teamId: "nba-kings", amount: 5_426_400, expiresDay: "2027-02-01", label: "via Dario Saric" },
  { teamId: "nba-pistons", amount: 5_198_983, expiresDay: "2027-07-08", label: "via Marcus Sasser" },
  { teamId: "nba-kings", amount: 5_158_080, expiresDay: "2027-07-06", label: "via Devin Carter" },
  { teamId: "nba-suns", amount: 5_000_000, expiresDay: "2027-02-05", label: "via Nick Richards" },
  { teamId: "nba-hornets", amount: 4_538_438, expiresDay: "2027-09-22", label: "via Dorian Finney-Smith" },
  { teamId: "nba-pelicans", amount: 4_500_000, expiresDay: "2027-02-05", label: "via Jose Alvarado" },
  { teamId: "nba-76ers", amount: 4_221_360, expiresDay: "2027-02-04", label: "via Jared McCain" },
  { teamId: "nba-kings", amount: 3_263_400, expiresDay: "2027-11-08", label: "via Nique Clifford" },
  { teamId: "nba-celtics", amount: 2_952_348, expiresDay: "2027-07-06", label: "via Jaylen Brown" },
  { teamId: "nba-mavericks", amount: 2_909_520, expiresDay: "2027-02-05", label: "via Jaden Hardy" },
  { teamId: "nba-clippers", amount: 2_654_880, expiresDay: "2027-02-05", label: "via Kobe Brown" },
  { teamId: "nba-celtics", amount: 2_546_674, expiresDay: "2027-02-05", label: "via Xavier Tillman" },
  { teamId: "nba-celtics", amount: 2_378_870, expiresDay: "2027-02-05", label: "via Josh Minott" },
  { teamId: "nba-hawks", amount: 2_349_578, expiresDay: "2027-02-01", label: "via Vit Krejci" },
  { teamId: "nba-celtics", amount: 2_296_274, expiresDay: "2027-02-05", label: "via Chris Boucher" },
  { teamId: "nba-hornets", amount: 2_296_274, expiresDay: "2027-02-04", label: "via Mason Plumlee" },
  { teamId: "nba-76ers", amount: 2_296_274, expiresDay: "2027-02-05", label: "via Eric Gordon" },
  { teamId: "nba-jazz", amount: 2_296_274, expiresDay: "2027-02-05", label: "via Jock Landale" },
  { teamId: "nba-nuggets", amount: 2_221_677, expiresDay: "2027-02-05", label: "via Hunter Tyson" },
  { teamId: "nba-warriors", amount: 2_221_677, expiresDay: "2027-02-05", label: "via Trayce Jackson-Davis" },
  { teamId: "nba-hawks", amount: 2_168_224, expiresDay: "2027-02-05", label: "via Luke Kennard" },
  { teamId: "nba-grizzlies", amount: 2_163_172, expiresDay: "2027-07-06", label: "via Ja Morant" },
  { teamId: "nba-76ers", amount: 2_150_917, expiresDay: "2027-07-28", label: "via Johni Broome" },
  { teamId: "nba-suns", amount: 2_048_494, expiresDay: "2027-02-05", label: "via Nigel Hayes-Davis" },
  { teamId: "nba-cavaliers", amount: 1_439_674, expiresDay: "2027-02-01", label: "via De'Andre Hunter" },
  { teamId: "nba-hawks", amount: 1_357_993, expiresDay: "2027-01-09", label: "via Trae Young" },
  { teamId: "nba-clippers", amount: 1_314_427, expiresDay: "2027-02-05", label: "via Ivica Zubac" },
  { teamId: "nba-pacers", amount: 1_075_459, expiresDay: "2027-07-06", label: "via Kam Jones" },
  { teamId: "nba-knicks", amount: 899_118, expiresDay: "2027-02-05", label: "via Dalen Terry" },
  { teamId: "nba-clippers", amount: 339_164, expiresDay: "2027-07-06", label: "via John Collins" },
  { teamId: "nba-clippers", amount: 145_357, expiresDay: "2027-02-05", label: "via Chris Paul" },
  { teamId: "nba-hornets", amount: 110_658, expiresDay: "2027-02-05", label: "via Tyus Jones" },
  { teamId: "nba-knicks", amount: 100_882, expiresDay: "2027-02-05", label: "via Guerschon Yabusele" },
  { teamId: "nba-bucks", amount: 85_763, expiresDay: "2027-07-06", label: "via Bobby Portis" },
];

export function buildNbaTradeMachineLedgerCuratedTeams(): NbaTradeMachineTeamLedger[] {
  const byTeam = new Map<string, NbaTradeMachineTpeEntry[]>();
  CURATED_TPES.forEach((row, i) => {
    const list = byTeam.get(row.teamId) ?? [];
    list.push({
      id: `${row.teamId}-curated-${i + 1}`,
      amount: row.amount,
      expiresDay: row.expiresDay,
      label: row.label,
    });
    byTeam.set(row.teamId, list);
  });
  return [...byTeam.entries()].map(([teamId, tpes]) => ({
    teamId,
    tpes,
    cashSentUsd: 0,
    cashReceivedUsd: 0,
    hardCap: "none" as const,
    note: "JJNBA 2026-12-12",
  }));
}
