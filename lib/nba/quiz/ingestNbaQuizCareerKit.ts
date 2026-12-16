/**
 * 既存 Firestore（リーダー／ロスター／キャリア）→ `nbaQuizCareerKit/{season}`。
 * BDL なし。
 */
import type { Firestore } from "firebase-admin/firestore";
import { loadPlayerStatLeadersSnapshot } from "@/lib/nba/playerStatLeaders/loadPlayerStatLeadersSnapshot";
import { loadTeamRostersSnapshot } from "@/lib/nba/teamRosters/loadTeamRostersSnapshot";
import {
  NBA_PLAYER_CAREER_SEASONS_COLLECTION,
  type NbaPlayerCareerSeasonsDoc,
} from "@/lib/nba/playerCareerSeasons/playerCareerSeasonsTypes";
import type { NbaPlayerCareerSeasonRow } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { buildNbaQuizCareerKitFromCareers } from "./buildNbaQuizCareerKitFromCareers";
import { nbaQuizCareerCandidateIds } from "./fetchNbaQuizCareerPaths";
import { writeNbaQuizCareerKitSnapshot } from "./nbaQuizCareerKitSnapshot";
import { nbaQuizNameMapFromLeaders } from "./nbaQuizSalaryPool";

export type IngestNbaQuizCareerKitResult = {
  ok: true;
  seasonKey: string;
  playerIds: number;
  paths: number;
  trails: number;
  memberships: number;
};

function resolveRows(raw: unknown): NbaPlayerCareerSeasonRow[] {
  if (!Array.isArray(raw)) return [];
  const out: NbaPlayerCareerSeasonRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as NbaPlayerCareerSeasonRow;
    if (
      typeof row.seasonStart !== "number" ||
      !Number.isFinite(row.seasonStart)
    ) {
      continue;
    }
    out.push(row);
  }
  return out;
}

export async function ingestNbaQuizCareerKit(
  db: Firestore,
  input: { seasonKey?: string } = {}
): Promise<IngestNbaQuizCareerKitResult> {
  const seasonKey =
    (input.seasonKey ?? "").trim() || CURRENT_NBA_SEASON_KEY;

  const [leadersPayload, rostersPayload] = await Promise.all([
    loadPlayerStatLeadersSnapshot(db, seasonKey),
    loadTeamRostersSnapshot(db, seasonKey),
  ]);

  const nameByPlayerId = nbaQuizNameMapFromLeaders(
    leadersPayload.bundle.season
  );
  const extraIds: string[] = [];
  for (const team of Object.values(rostersPayload.bundle.teams ?? {})) {
    for (const p of team.players ?? []) {
      const id = String(p.id ?? "").trim();
      const name = `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim();
      if (id && name && !nameByPlayerId.has(id)) {
        nameByPlayerId.set(id, name);
      }
      if (id && (Number(p.gp) || 0) >= 35 && (Number(p.ppg) || 0) >= 8) {
        extraIds.push(id);
      }
    }
  }

  // main 上の candidateIds はリーダーのみ。ロスター追加分は後段で足す。
  const ids = nbaQuizCareerCandidateIds(leadersPayload.bundle.season);
  const seen = new Set(ids);
  for (const id of extraIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }

  if (ids.length === 0) {
    await writeNbaQuizCareerKitSnapshot(db, {
      seasonKey,
      kit: { paths: [], trails: [], memberships: [] },
      playerIds: [],
    });
    return {
      ok: true,
      seasonKey,
      playerIds: 0,
      paths: 0,
      trails: 0,
      memberships: 0,
    };
  }

  const refs = ids.map((id) =>
    db.collection(NBA_PLAYER_CAREER_SEASONS_COLLECTION).doc(id)
  );
  const snaps = await db.getAll(...refs);

  const rows = [];
  for (let i = 0; i < snaps.length; i++) {
    const snap = snaps[i]!;
    const playerId = ids[i]!;
    if (!snap.exists) continue;
    const data = snap.data() as NbaPlayerCareerSeasonsDoc;
    const playerName =
      nameByPlayerId.get(playerId)?.trim() ||
      String(data.playerName ?? "").trim();
    if (!playerName) continue;
    const regular = resolveRows(data.regular);
    rows.push({ playerId, playerName, regular });
  }

  const kit = buildNbaQuizCareerKitFromCareers(rows);
  await writeNbaQuizCareerKitSnapshot(db, {
    seasonKey,
    kit,
    playerIds: ids,
  });

  return {
    ok: true,
    seasonKey,
    playerIds: ids.length,
    paths: kit.paths.length,
    trails: kit.trails.length,
    memberships: kit.memberships.length,
  };
}
