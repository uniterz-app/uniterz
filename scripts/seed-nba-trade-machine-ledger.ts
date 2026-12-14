/**
 * トレードマシン台帳に JJNBA 由来の初期 TPE を書く。
 * 既定は表示のみ。書くとき: npx tsx scripts/seed-nba-trade-machine-ledger.ts --write
 */
import { getAdminDb } from "../lib/firebaseAdmin";
import { CURRENT_NBA_SEASON_KEY } from "../lib/rankings/nbaSeason";
import { writeNbaTradeMachineLedgerSnapshot } from "../lib/nba/tradeMachine/nbaTradeMachineLedgerSnapshot";
import { buildNbaTradeMachineLedgerCuratedTeams } from "../lib/predict/nbaTradeMachineLedgerCurated";

async function main() {
  const write = process.argv.includes("--write");
  const teams = buildNbaTradeMachineLedgerCuratedTeams();
  const tpeCount = teams.reduce((s, t) => s + t.tpes.length, 0);
  console.log(
    `season=${CURRENT_NBA_SEASON_KEY} teamsWithTpe=${teams.length} tpes=${tpeCount}`
  );
  if (!write) {
    console.log("表示のみ。書くときは --write");
    return;
  }
  const doc = await writeNbaTradeMachineLedgerSnapshot(getAdminDb(), {
    seasonKey: CURRENT_NBA_SEASON_KEY,
    seed: true,
  });
  console.log(
    `wrote season=${doc.seasonKey} asOf=${doc.asOfJst} updatedAtMs=${doc.updatedAtMs}`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
