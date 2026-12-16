/**
 * クイズ用キャリアキット — Firestore 1 doc。
 * `nbaQuizCareerKit/{season}` ← ingest（既存キャリア doc から合成・BDL なし）
 * 公開 API はここだけ読む。
 */
import type { Firestore, Timestamp } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import type { NbaQuizCareerKit } from "./nbaQuizCareerKit";
import { EMPTY_NBA_QUIZ_CAREER_KIT } from "./nbaQuizCareerKit";
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";
import type {
  NbaQuizCareerMembership,
  NbaQuizCareerTrail,
} from "./nbaQuizCareerKit";

export const NBA_QUIZ_CAREER_KIT_COLLECTION = "nbaQuizCareerKit";

export type NbaQuizCareerKitDoc = {
  seasonKey: string;
  paths: NbaQuizCareerPathItem[];
  trails: NbaQuizCareerTrail[];
  memberships: NbaQuizCareerMembership[];
  playerIds: string[];
  source: "firestore";
  updatedAt?: Timestamp | null;
};

export type NbaQuizCareerKitApiPayload = NbaQuizCareerKit & {
  ok: true;
  season: string;
  playerIds: readonly string[];
  source: "firestore" | "empty";
  updatedAt: string | null;
};

function docRef(db: Firestore, seasonKey: string) {
  return db.collection(NBA_QUIZ_CAREER_KIT_COLLECTION).doc(seasonKey);
}

export async function writeNbaQuizCareerKitSnapshot(
  db: Firestore,
  input: {
    seasonKey: string;
    kit: NbaQuizCareerKit;
    playerIds: readonly string[];
  }
): Promise<void> {
  const seasonKey =
    (input.seasonKey ?? "").trim() || CURRENT_NBA_SEASON_KEY;
  const payload: Omit<NbaQuizCareerKitDoc, "updatedAt"> & {
    updatedAt: FieldValue;
  } = {
    seasonKey,
    paths: [...input.kit.paths],
    trails: [...input.kit.trails],
    memberships: [...input.kit.memberships],
    playerIds: [...input.playerIds],
    source: "firestore",
    updatedAt: FieldValue.serverTimestamp(),
  };
  await docRef(db, seasonKey).set(payload, { merge: true });
}

export async function loadNbaQuizCareerKitSnapshot(
  db: Firestore,
  seasonKey?: string
): Promise<NbaQuizCareerKitApiPayload> {
  const season =
    (seasonKey ?? "").trim() || CURRENT_NBA_SEASON_KEY;
  const empty = (): NbaQuizCareerKitApiPayload => ({
    ok: true,
    season,
    ...EMPTY_NBA_QUIZ_CAREER_KIT,
    playerIds: [],
    source: "empty",
    updatedAt: null,
  });

  const snap = await docRef(db, season).get();
  if (!snap.exists) return empty();

  const data = snap.data() as NbaQuizCareerKitDoc;
  const paths = Array.isArray(data.paths) ? data.paths : [];
  const trails = Array.isArray(data.trails) ? data.trails : [];
  const memberships = Array.isArray(data.memberships)
    ? data.memberships
    : [];
  const playerIds = Array.isArray(data.playerIds) ? data.playerIds : [];
  const updatedAt = data.updatedAt?.toDate?.() ?? null;
  const hasRows =
    paths.length > 0 || trails.length > 0 || memberships.length > 0;

  return {
    ok: true,
    season,
    paths,
    trails,
    memberships,
    playerIds,
    source: hasRows ? "firestore" : "empty",
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}
