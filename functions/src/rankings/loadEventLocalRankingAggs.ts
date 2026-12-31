/**
 * クリスマスランキング用の別集計。通常の日次連勝ボーナスは使わない。
 */
import type { Firestore } from "firebase-admin/firestore";
import { isNbaPickupGame } from "./isPickupGame";
import {
  aggregateEventLocalStreakPoints,
  type EventLocalStreakAgg,
  type EventLocalStreakPost,
} from "./eventLocalStreakPoints";
import { rankingPeriodDayBoundsUtc } from "./nbaPeriod";

type GameRow = {
  id: string;
  orderMs: number;
  pickup: boolean;
};

function toMs(v: unknown): number | null {
  if (
    v &&
    typeof v === "object" &&
    typeof (v as { toMillis?: () => number }).toMillis === "function"
  ) {
    const ms = (v as { toMillis: () => number }).toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (v instanceof Date && Number.isFinite(v.getTime())) return v.getTime();
  if (typeof v === "number" && Number.isFinite(v)) return v;
  return null;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function loadSettledNbaGamesOnEtDates(
  db: Firestore,
  dateKeys: readonly string[]
): Promise<GameRow[]> {
  const games: GameRow[] = [];
  for (const dateKey of dateKeys) {
    const bounds = rankingPeriodDayBoundsUtc(dateKey);
    const snap = await db
      .collection("games")
      .where("league", "==", "nba")
      .where("startAt", ">=", bounds.start)
      .where("startAt", "<=", new Date(bounds.endExclusive.getTime() - 1))
      .get();
    for (const doc of snap.docs) {
      const data = doc.data() as Record<string, unknown>;
      if (data.postponed === true) continue;
      if (data.resultComputedAtV2 == null) continue;
      const startMs =
        toMs(data.startAt) ?? toMs(data.startAtJst) ?? toMs(data.startAtMs) ?? 0;
      const finalMs = toMs(data.finalAt) ?? startMs;
      games.push({
        id: doc.id,
        orderMs: finalMs,
        pickup: isNbaPickupGame(data),
      });
    }
  }
  games.sort((a, b) => a.orderMs - b.orderMs || a.id.localeCompare(b.id));
  return games;
}

function postFromDoc(
  data: Record<string, unknown>,
  game: GameRow
): EventLocalStreakPost | null {
  if (data.schemaVersion !== 2 && data.schemaVersion !== "2") return null;
  if (data.status !== "final" && data.settledAt == null) return null;
  const uid = String(data.authorUid ?? "");
  if (!uid) return null;
  const stats = (data.stats ?? {}) as Record<string, unknown>;
  const detail = (stats.pointsV3Detail ?? {}) as Record<string, unknown>;
  const countedForRanking = stats.countedForRanking !== false;
  const countedForPickup =
    stats.countedForPickup === true ||
    (stats.countedForPickup == null && game.pickup && countedForRanking);
  return {
    uid,
    gameId: game.id,
    isWin: stats.isWin === true,
    points: num(stats.pointsV3),
    streakBonus: num(stats.streakBonus ?? detail.streakBonus),
    upsetPoints: num(stats.upsetPoints),
    goalScorerHit: num(stats.goalScorerBonus ?? detail.goalScorerBonus) > 0,
    countedForPickup,
    countedForRanking,
  };
}

export async function loadEventLocalRankingAggs(
  db: Firestore,
  dateKeys: readonly string[]
): Promise<{
  standard: Map<string, EventLocalStreakAgg>;
  open: Map<string, EventLocalStreakAgg>;
}> {
  if (dateKeys.length === 0) {
    return { standard: new Map(), open: new Map() };
  }
  const games = await loadSettledNbaGamesOnEtDates(db, dateKeys);
  const posts: EventLocalStreakPost[] = [];

  for (const game of games) {
    const snap = await db.collection("posts").where("gameId", "==", game.id).get();
    for (const doc of snap.docs) {
      const post = postFromDoc(doc.data() as Record<string, unknown>, game);
      if (post) posts.push(post);
    }
  }

  const gameIdsInOrder = games.map((g) => g.id);
  return {
    standard: aggregateEventLocalStreakPoints({
      gameIdsInOrder,
      posts,
      division: "standard",
    }),
    open: aggregateEventLocalStreakPoints({
      gameIdsInOrder,
      posts,
      division: "open",
    }),
  };
}
