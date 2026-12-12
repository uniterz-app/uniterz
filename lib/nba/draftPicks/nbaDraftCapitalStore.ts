/**
 * チームの指名権。コードの表を Firestore に写し、公開 API はここだけ読む。
 * アプリは API を見るので、表を直したあとは ingest だけで反映する（ストアビルド不要）。
 */
import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { TEAM_SHORT } from "@/lib/team-short";
import { getNbaTeamDraftCapital } from "@/lib/nba/draftPicks/nbaDraftCapitalData";
import type { NbaTeamDraftCapital } from "@/lib/nba/draftPicks/draftPicksTypes";

export const NBA_DRAFT_CAPITAL_COLLECTION = "nbaDraftCapital";

export function nbaDraftCapitalDocId(rawTeamId: string): string {
  const norm = (
    TEAM_SHORT[rawTeamId.toLowerCase()] ??
    TEAM_SHORT[rawTeamId] ??
    rawTeamId.replace(/^nba-/, "")
  )
    .trim()
    .toUpperCase();
  return norm;
}

export function nbaDraftCapitalTeamAbbrs(): string[] {
  const abbrs = new Set<string>();
  for (const [teamId, short] of Object.entries(TEAM_SHORT)) {
    if (!teamId.startsWith("nba-")) continue;
    const abbr = short.trim().toUpperCase();
    if (abbr) abbrs.add(abbr);
  }
  return [...abbrs].sort();
}

export async function writeNbaDraftCapitalSnapshot(
  db: Firestore
): Promise<{ teams: number; maxBytes: number }> {
  const updatedAtMs = Date.now();
  let maxBytes = 0;
  const abbrs = nbaDraftCapitalTeamAbbrs();
  for (const abbr of abbrs) {
    const capital = getNbaTeamDraftCapital(abbr);
    const payload = { ...capital, updatedAtMs };
    maxBytes = Math.max(maxBytes, Buffer.byteLength(JSON.stringify(payload)));
    await db.collection(NBA_DRAFT_CAPITAL_COLLECTION).doc(abbr).set({
      ...payload,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  return { teams: abbrs.length, maxBytes };
}

export async function loadNbaDraftCapital(
  db: Firestore,
  rawTeamId: string
): Promise<NbaTeamDraftCapital | null> {
  const id = nbaDraftCapitalDocId(rawTeamId);
  if (!id) return null;
  const snap = await db.collection(NBA_DRAFT_CAPITAL_COLLECTION).doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() as NbaTeamDraftCapital | undefined;
  if (!data || !Array.isArray(data.years) || data.years.length === 0) return null;
  return data;
}
