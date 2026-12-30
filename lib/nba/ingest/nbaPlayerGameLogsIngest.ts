/**
 * BDL → Firestore `nbaPlayerGameLogs/{season}/players/{playerId}`。
 * 公開 API は Firestore のみ読む。
 * 書き込み後、追加 BDL なしで leaders last10 を再集計する。
 */
import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import {
  requireBdlNbaApiKey,
  bdlSeasonYearFromSeasonKey,
} from "@/lib/nba/bdl/bdlNbaEnv";
import { fetchBdlPlayerGameLogs } from "@/lib/nba/bdl/fetchBdlPlayerGameLogs";
import { fetchBdlGames, type BdlGame } from "@/lib/nba/bdl/fetchBdlGames";
import { mapBdlRowsToPlayerGameLogs } from "@/lib/nba/playerDetail/mapBdlToPlayerGameLogs";
import { writePlayerGameLogsSnapshot } from "@/lib/nba/playerGameLogs/loadPlayerGameLogsSnapshot";
import { rebuildPlayerLast10FromGameLogs } from "@/lib/nba/playerStatLeaders/loadPlayerStatLeadersSnapshot";
import { listActiveRosterPlayerRefs } from "@/lib/nba/ingest/listActiveRosterPlayerRefs";
import {
  forEachWithConcurrency,
  NBA_INGEST_CONCURRENCY,
} from "@/lib/async/forEachWithConcurrency";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

export const NBA_PLAYER_GAME_LOGS_INGEST_READY = true;

export type NbaPlayerGameLogsIngestInput = {
  seasonKey?: string;
  playerIds?: string[];
  maxPlayers?: number;
};

export type NbaPlayerGameLogsIngestResult = {
  ok: true;
  seasonKey: string;
  attempted: number;
  written: number;
  skipped: number;
  failed: number;
  last10Merged: boolean;
  last10PlayerCount: number;
};

/**
 * シーズンの試合一覧を 1 回だけ取り、全選手で使い回す（選手ごとに取り直すと数千回になる）。
 * 開始前・チーム名やスコアの欠けた試合は入れず、個別取得に任せる。
 */
async function loadSeasonGamesById(
  seasonYear: number
): Promise<Map<number, BdlGame>> {
  const out = new Map<number, BdlGame>();
  try {
    for (const g of await fetchBdlGames({ seasonYears: [seasonYear] })) {
      if (
        g.home_team?.abbreviation &&
        g.visitor_team?.abbreviation &&
        g.home_team_score != null &&
        g.visitor_team_score != null &&
        (g.home_team_score > 0 || g.visitor_team_score > 0) &&
        (g.date || g.datetime)
      ) {
        out.set(g.id, g);
      }
    }
  } catch (e) {
    console.error("[nba-player-game-logs-ingest] season games load failed", e);
  }
  return out;
}

export async function ingestNbaPlayerGameLogsFromBdl(
  db: Firestore,
  input: NbaPlayerGameLogsIngestInput = {}
): Promise<NbaPlayerGameLogsIngestResult> {
  requireBdlNbaApiKey();
  const seasonKey = (input.seasonKey ?? CURRENT_NBA_SEASON_KEY).trim();
  const seasonYear = bdlSeasonYearFromSeasonKey(seasonKey);

  let targets = await listActiveRosterPlayerRefs(db, seasonKey);
  const filterIds = (input.playerIds ?? [])
    .map((id) => String(id).trim())
    .filter(Boolean);
  if (filterIds.length > 0) {
    const want = new Set(filterIds);
    targets = targets.filter((t) => want.has(t.playerId));
    for (const id of filterIds) {
      if (!targets.some((t) => t.playerId === id)) {
        targets.push({ playerId: id, teamId: "", position: "—", draftYear: null });
      }
    }
  }
  if (
    typeof input.maxPlayers === "number" &&
    Number.isFinite(input.maxPlayers) &&
    input.maxPlayers > 0
  ) {
    targets = targets.slice(0, Math.trunc(input.maxPlayers));
  }

  const knownGames =
    targets.length > 0 ? await loadSeasonGamesById(seasonYear) : undefined;

  let written = 0;
  let skipped = 0;
  let failed = 0;

  await forEachWithConcurrency(
    targets,
    NBA_INGEST_CONCURRENCY,
    async (target, i) => {
      try {
        if (i === 0 || (i + 1) % 25 === 0 || i + 1 === targets.length) {
          console.log(
            `[nba-player-game-logs-ingest] ${i + 1}/${targets.length} player=${target.playerId} written=${written} skipped=${skipped} failed=${failed}`
          );
        }
        const bdlId = Number.parseInt(target.playerId, 10);
        if (!Number.isFinite(bdlId) || bdlId <= 0) {
          skipped += 1;
          return;
        }
        const rows = await fetchBdlPlayerGameLogs({
          bdlPlayerId: bdlId,
          seasonYear,
          seasonType: "regular",
        });
        const gameLogs = await mapBdlRowsToPlayerGameLogs(rows, { knownGames });
        if (gameLogs.length === 0) {
          skipped += 1;
          return;
        }
        await writePlayerGameLogsSnapshot(db, {
          seasonKey,
          playerId: target.playerId,
          teamId: target.teamId || null,
          gameLogs,
        });
        written += 1;
      } catch (e) {
        failed += 1;
        console.error(
          `[nba-player-game-logs-ingest] player=${target.playerId}`,
          e
        );
      }
    }
  );

  const last10 = await rebuildPlayerLast10FromGameLogs(
    db,
    seasonKey,
    FieldValue.serverTimestamp()
  );

  return {
    ok: true,
    seasonKey,
    attempted: targets.length,
    written,
    skipped,
    failed,
    last10Merged: last10.merged,
    last10PlayerCount: last10.playerCount,
  };
}
