/**
 * Cup ノックアウト・ブラケット → Firestore `nbaCupBracket/{seasonKey}`。
 * 優先: 今季 games の istStage（QF/SF/Championship）。
 * QF 未登録ならグループ順位からシード投影。無ければ BDL `season_type=ist`。
 */
import type { Firestore } from "firebase-admin/firestore";
import {
  bdlSeasonYearFromSeasonKey,
  requireBdlNbaApiKey,
} from "@/lib/nba/bdl/bdlNbaEnv";
import { fetchBdlGames } from "@/lib/nba/bdl/fetchBdlGames";
import { mapBdlGameToNbaGameDoc } from "@/lib/nba/bdl/mapBdlGameToNbaGameDoc";
import {
  buildNbaCupBracket,
  cupBracketHasContent,
} from "@/lib/nba/cupBracket/buildNbaCupBracket";
import {
  FieldValue,
  writeNbaCupBracketSnapshot,
} from "@/lib/nba/cupBracket/loadNbaCupBracket";
import type { NbaCupBracketApiPayload } from "@/lib/nba/cupBracket/nbaCupBracketTypes";
import { buildNbaCupStandingsFromGames } from "@/lib/nba/cupStandings/buildNbaCupStandingsFromGames";
import {
  loadNbaSeasonGameRows,
  type NbaSeasonGameRow,
} from "@/lib/nba/ingest/nbaSeasonGameRows";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

export type NbaCupBracketIngestInput = {
  seasonKey?: string;
  seasonGames?: NbaSeasonGameRow[];
};

export type NbaCupBracketIngestResult = {
  ok: true;
  seasonKey: string;
  matchSlotsFilled: number;
  source: NbaCupBracketApiPayload["source"];
};

function countFilled(
  board: ReturnType<typeof buildNbaCupBracket>
): number {
  return [
    ...board.eastQf,
    ...board.westQf,
    board.eastSf,
    board.westSf,
    board.championship,
  ].filter((m) => m.home.teamId || m.away.teamId || m.gameId).length;
}

function resolveSource(
  board: ReturnType<typeof buildNbaCupBracket>,
  fromBdl: boolean
): NbaCupBracketApiPayload["source"] {
  const matches = [
    ...board.eastQf,
    ...board.westQf,
    board.eastSf,
    board.westSf,
    board.championship,
  ];
  const hasGame = matches.some((m) => Boolean(m.gameId));
  if (hasGame) return fromBdl ? "bdl" : "games";
  if (cupBracketHasContent(board)) return "projected";
  return fromBdl ? "bdl" : "games";
}

async function loadBdlIstGameRows(
  seasonKey: string
): Promise<Array<Record<string, unknown> & { id: string }>> {
  requireBdlNbaApiKey();
  const games = await fetchBdlGames({
    seasonYears: [bdlSeasonYearFromSeasonKey(seasonKey)],
    seasonType: "ist",
  });
  const rows: Array<Record<string, unknown> & { id: string }> = [];
  for (const g of games) {
    const doc = mapBdlGameToNbaGameDoc(g, { seasonType: "ist" });
    if (!doc) continue;
    rows.push({ ...doc, id: doc.id });
  }
  return rows;
}

export async function ingestNbaCupBracket(
  db: Firestore,
  input: NbaCupBracketIngestInput = {}
): Promise<NbaCupBracketIngestResult> {
  const seasonKey = (input.seasonKey ?? CURRENT_NBA_SEASON_KEY).trim();
  let rows: Array<Record<string, unknown> & { id: string }> =
    input.seasonGames ?? (await loadNbaSeasonGameRows(db, seasonKey));

  let standings = buildNbaCupStandingsFromGames(rows);
  let board = buildNbaCupBracket(rows, standings);
  let fromBdl = false;

  if (!cupBracketHasContent(board)) {
    rows = await loadBdlIstGameRows(seasonKey);
    standings = buildNbaCupStandingsFromGames(rows);
    board = buildNbaCupBracket(rows, standings);
    fromBdl = true;
  }

  const source = resolveSource(board, fromBdl);
  const asOfLabel = `${source.toUpperCase()} · ${seasonKey}`;
  await writeNbaCupBracketSnapshot(
    db,
    seasonKey,
    board,
    FieldValue.serverTimestamp(),
    asOfLabel,
    source
  );

  return {
    ok: true,
    seasonKey,
    matchSlotsFilled: countFilled(board),
    source,
  };
}
