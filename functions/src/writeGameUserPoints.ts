/**
 * 試合ごとのユーザー確定ポイント小計 `gameUserPoints/{gameId}`。
 * TODAY UNITERZ（その日の合計 Top20）は、その日の試合の小計を足すだけで posts を読み直さない。
 * 日付はユーザー TZ ごとに違うため、日単位ではなく試合単位で持つ。
 */
import { FieldValue } from "firebase-admin/firestore";
import type { PostSettlementComputed } from "./computePostSettlement";
import { isNbaPreseasonPhase } from "./rankings/nbaSeason";
import { isNbaPickupGame } from "./rankings/isPickupGame";

/** e.k ビット: 1 = countedForRanking（PRO LEAGUE）, 2 = countedForPickup（PICK UP） */
export const GAME_USER_POINTS_RANKING = 1;
export const GAME_USER_POINTS_PICKUP = 2;

export async function writeGameUserPoints(params: {
  db: FirebaseFirestore.Firestore;
  gameId: string;
  game: { seasonPhase?: unknown; league?: unknown; countsForRanking?: unknown; isPickup?: unknown; pickupWeekKey?: unknown };
  postsSnap: FirebaseFirestore.QuerySnapshot;
  settlementByPostId: Map<string, PostSettlementComputed>;
}): Promise<void> {
  const { db, gameId, game, postsSnap, settlementByPostId } = params;
  if (String(game.league ?? "").toLowerCase() !== "nba") return;

  const countsForRanking = !isNbaPreseasonPhase(game.seasonPhase) && game.countsForRanking !== false;
  const k =
    (countsForRanking ? GAME_USER_POINTS_RANKING : 0) |
    (countsForRanking && isNbaPickupGame(game) ? GAME_USER_POINTS_PICKUP : 0);

  /** w: 1 = 勝敗的中（TODAY の「的中 / 予想」） */
  const entries: Array<{ u: string; p: number; k: number; w: 0 | 1 }> = [];
  for (const doc of postsSnap.docs) {
    const d = doc.data();
    const uid = typeof d.authorUid === "string" ? d.authorUid : "";
    if (!uid) continue;
    const settlement = settlementByPostId.get(doc.id);
    const points = settlement?.totalPoints ?? Number(d.stats?.pointsV3);
    if (!Number.isFinite(points)) continue;
    const isWin = settlement ? settlement.result.isWin : d.stats?.isWin === true;
    const flags = d.settledAt && typeof d.stats?.countedForRanking === "boolean" &&
      typeof d.stats?.countedForPickup === "boolean" && !isNbaPreseasonPhase(game.seasonPhase)
      ? (d.stats.countedForRanking ? GAME_USER_POINTS_RANKING |
          (d.stats.countedForPickup ? GAME_USER_POINTS_PICKUP : 0) : 0)
      : k;
    entries.push({ u: uid, p: points, k: flags, w: isWin ? 1 : 0 });
  }

  await db.doc(`gameUserPoints/${gameId}`).set({
    gameId,
    entries,
    updatedAt: FieldValue.serverTimestamp(),
  });
}
