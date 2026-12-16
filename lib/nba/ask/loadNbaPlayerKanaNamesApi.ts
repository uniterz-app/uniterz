/**
 * 公開 API 用: Firestore かな辞書 + EXTRA + ロスター照合。
 * BDL なし。
 */
import type { Firestore } from "firebase-admin/firestore";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { loadTeamRostersSnapshot } from "@/lib/nba/teamRosters/loadTeamRostersSnapshot";
import {
  loadNbaPlayerKanaNames,
  mergeNbaPlayerKanaForPublic,
  NBA_PLAYER_KANA_NAMES_COLLECTION,
} from "./nbaPlayerKanaNames";

export type NbaPlayerKanaNamesApiPayload = {
  ok: true;
  players: Record<string, { name: string; kana: string[] }>;
  source: "firestore" | "empty";
  updatedAt: string | null;
};

export async function loadNbaPlayerKanaNamesApiPayload(
  db: Firestore
): Promise<NbaPlayerKanaNamesApiPayload> {
  const [raw, rosterPayload, metaSnap] = await Promise.all([
    loadNbaPlayerKanaNames(db),
    loadTeamRostersSnapshot(db, CURRENT_NBA_SEASON_KEY),
    db.collection(NBA_PLAYER_KANA_NAMES_COLLECTION).doc("all").get(),
  ]);

  const nameById = new Map<string, string>();
  for (const team of Object.values(rosterPayload.bundle.teams ?? {})) {
    for (const p of team.players ?? []) {
      const id = String(p.id ?? "").trim();
      const name = `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim();
      if (id && name) nameById.set(id, name);
    }
  }

  const players = mergeNbaPlayerKanaForPublic(raw, nameById);
  const updatedAt = metaSnap.exists
    ? metaSnap.data()?.updatedAt?.toDate?.() ?? null
    : null;
  const hasRows = Object.keys(players).length > 0;

  return {
    ok: true,
    players,
    source: hasRows ? "firestore" : "empty",
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}
