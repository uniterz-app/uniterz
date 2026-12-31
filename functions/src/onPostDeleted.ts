// functions/src/onPostDeletedV2.ts
import { onDocumentDeleted } from "firebase-functions/v2/firestore";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  applyCumulativeIncrementInTransaction,
  type PostCumulativeContribution,
} from "./rankings/cumulativeFromDaily";
import {
  normalizeNbaSeasonPhase,
  resolveNbaRankingBucketKeys,
} from "./rankings/nbaSeason";
import {
  applyLiveMarketDelta,
  parseMarketSide,
  readLiveMarketCounts,
} from "./liveGameMarket";

import { normalizeLeague, toStatsDateKey } from "./updateUserStatsV2";
import { GAME_PREDICTORS_COLLECTION } from "./notifications/gamePredictors";

function nbaBucketKeysForDelete(
  leagueKey: string | null,
  forRanking: boolean,
  startAt: Timestamp | undefined,
  seasonPhase: unknown
): { nbaSeasonKey: string | null; nbaPlayoffsSeasonKey: string | null } {
  if (!forRanking || leagueKey !== "nba" || !startAt) {
    return { nbaSeasonKey: null, nbaPlayoffsSeasonKey: null };
  }
  return resolveNbaRankingBucketKeys(
    leagueKey,
    forRanking,
    startAt.toDate(),
    normalizeNbaSeasonPhase(seasonPhase)
  );
}

function buildDeleteContribution(
  before: Record<string, unknown>,
  stats: Record<string, unknown>,
  startAt: Timestamp | undefined
): PostCumulativeContribution {
  const leagueKey = normalizeLeague(
    typeof before.league === "string" ? before.league : null
  );
  const isWc = leagueKey === "wc";
  const wcStageRaw = before.wcStage;
  const wcStage =
    wcStageRaw === "qualifying" || wcStageRaw === "main" ? wcStageRaw : null;
  const forOpenEligible =
    stats.countedForRanking !== false && leagueKey !== "wc";
  const hasPickupFlag = typeof stats.countedForPickup === "boolean";
  // レガシー: countedForPickup 未設定なら当時は ranking に全試合加算
  const forPickupRanking =
    stats.countedForPickup === true ||
    (!hasPickupFlag && forOpenEligible);
  // open* はデュアル書き込み導入後の投稿のみ戻す
  const forOpenRanking = hasPickupFlag && forOpenEligible;
  const { nbaSeasonKey, nbaPlayoffsSeasonKey } = nbaBucketKeysForDelete(
    leagueKey,
    forOpenEligible,
    startAt,
    before.seasonPhase
  );
  return {
    forRanking: forPickupRanking,
    forOpenRanking,
    forPlayoffsRanking: forOpenEligible,
    nbaSeasonKey,
    nbaPlayoffsSeasonKey,
    leagueKey,
    isWc,
    wcStage,
    isWin: stats.isWin === true,
    points: Number(stats.pointsV3 ?? 0),
    upsetPoints: Number(stats.upsetPoints ?? 0),
    exactHit: stats.exactMatch === true,
    goalScorerHit: Number(stats.goalScorerBonus ?? 0) > 0,
    upsetBonus: Number(stats.upsetBonus ?? 0),
    streakBonus: Number(stats.streakBonus ?? 0),
  };
}

function teamIdFromSide(side: unknown): string | null {
  if (!side || typeof side !== "object") return null;
  const id = (side as { teamId?: unknown }).teamId;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

function uniqueGameTeamIds(
  homeTeamId?: string | null,
  awayTeamId?: string | null
): string[] {
  const ids = [homeTeamId, awayTeamId]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter(Boolean);
  return [...new Set(ids)];
}

function teamDecrementFields(
  teamIds: string[],
  dec: Record<string, unknown>
): Record<string, unknown> {
  const { updatedAt: _omit, ...rest } = dec;
  return {
    teams: Object.fromEntries(teamIds.map((teamId) => [teamId, rest])),
  };
}

// 直接削除用。lib/predict/marginPickCounts.ts の境界と同じ点差票を1件戻す。
function removedMarginVote(game: FirebaseFirestore.DocumentData, prediction: any) {
  const side = prediction?.winner;
  if (side !== "home" && side !== "away") return {};
  const margin = Math.abs(prediction?.score?.home - prediction?.score?.away);
  if (!Number.isSafeInteger(margin) || margin < 1) return {};
  const bucket = margin <= 2 ? 1 : margin <= 4 ? 3 : margin <= 8 ? 6 :
    margin <= 12 ? 10 : margin <= 17 ? 15 : 20;
  const count = game.marginPickCounts?.[side]?.[bucket];
  if (!Number.isSafeInteger(count) || count < 1) return {};
  return { marginPickCounts: { [side]: { [bucket]: count - 1 } } };
}

export const onPostDeletedV2 = onDocumentDeleted(
  {
    document: "posts/{postId}",
    region: "asia-northeast1",
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const before = snap.data() as any;
    if (!before) return;

    const uid = before.authorUid;
    const stats = before.stats;
    const startAt: Timestamp =
      stats?.statsStartAt ?? before.startAtJst ?? before.startAt ?? before.createdAt;
    const gameId =
      typeof before.gameId === "string" ? before.gameId.trim() : "";

    if (uid && gameId) {
      try {
        const side = parseMarketSide(before?.prediction?.winner);
        const gameRef = getFirestore().doc(`games/${gameId}`);
        const membersRef = getFirestore().doc(`${GAME_PREDICTORS_COLLECTION}/${gameId}`);
        await getFirestore().runTransaction(async (tx) => {
          // API は投稿と同時に両方の名簿から削除済み。直接削除だけを補完する。
          const [gameSnap, members, current] = await Promise.all([
            tx.get(gameRef), tx.get(membersRef), tx.get(snap.ref),
          ]);
          if (!gameSnap.exists || current.exists) return;
          const uids = members.get("uids");
          const legacy = gameSnap.get("predictorUids");
          const inMembers = Array.isArray(uids) && uids.includes(uid);
          const inLegacy = Array.isArray(legacy) && legacy.includes(uid);
          if (!inMembers && !inLegacy) return;
          if (inMembers) tx.update(membersRef, { uids: FieldValue.arrayRemove(uid) });
          const gameData = (gameSnap.data() ?? {}) as Record<string, unknown>;
          const patch = side
            ? applyLiveMarketDelta(readLiveMarketCounts(gameData), side, -1)
            : null;
          tx.set(
            gameRef,
            {
              ...removedMarginVote(gameData, before.prediction),
              ...(inLegacy ? { predictorUids: FieldValue.arrayRemove(uid) } : {}),
              predictorCount: Math.max(0, (Number(gameData.predictorCount) || 0) - 1),
              ...(patch
                ? {
                    marketPickCounts: patch.marketPickCounts,
                    market: patch.market,
                    marketBias: patch.marketBias,
                  }
                : {}),
            },
            { merge: true }
          );
        });
      } catch (e) {
        console.error("[onPostDeletedV2] predictorUids remove", e);
      }
    }

    if (!uid || !startAt) return;
    // V2 は未確定時に日次へ加算しない。再投稿後に届いた古い削除も無視する。
    if (before.schemaVersion === 2 && !stats) return;

    const db = getFirestore();

    const dateKey = toStatsDateKey(
      startAt,
      normalizeLeague(typeof before.league === "string" ? before.league : null)
    );

    const dailyRef = db.doc(`user_stats_v2_daily/${uid}_${dateKey}`);
    const markerRef = dailyRef.collection("applied_posts").doc(snap.id);
    const cumulativeRef = db.doc(`cumulative_stats/${uid}`);
    const userRef = db.doc(`users/${uid}`);

    if (!stats) {
      await db.runTransaction(async (tx) => {
        const dailySnap = await tx.get(dailyRef);
        if (!dailySnap.exists) return;

        const markerSnap = await tx.get(markerRef);
        if (!markerSnap.exists) return;

        const userSnap = await tx.get(userRef);
        const user = userSnap.exists ? userSnap.data()! : {};

        const dec = {
          posts: FieldValue.increment(-1),
          updatedAt: FieldValue.serverTimestamp(),
        };

        tx.set(dailyRef, { all: dec, ranking: dec }, { merge: true });

        const leagueKey = before.league ?? null;
        if (leagueKey) {
          tx.set(dailyRef, { leagues: { [leagueKey]: dec } }, { merge: true });
        }

        applyCumulativeIncrementInTransaction(
          tx,
          cumulativeRef,
          user,
          uid,
          {
            forRanking: true,
            forOpenRanking: false,
            forPlayoffsRanking: false,
            nbaSeasonKey: null,
            nbaPlayoffsSeasonKey: null,
            leagueKey: normalizeLeague(
              typeof before.league === "string" ? before.league : null
            ),
            isWc: false,
            wcStage: null,
            isWin: false,
            points: 0,
            upsetPoints: 0,
            exactHit: false,
            goalScorerHit: false,
            upsetBonus: 0,
            streakBonus: 0,
          },
          -1
        );

        tx.delete(markerRef);
      });

      return;
    }

    const leagueKeyNorm = normalizeLeague(
      typeof before.league === "string" ? before.league : null
    );
    const forOpenEligible =
      stats.countedForRanking !== false && leagueKeyNorm !== "wc";
    const hasPickupFlag = typeof stats.countedForPickup === "boolean";
    const forPickupRanking =
      stats.countedForPickup === true ||
      (!hasPickupFlag && forOpenEligible);
    const forOpenRanking = hasPickupFlag && forOpenEligible;

    const isWin = stats.isWin === true;
    const scoreError = stats.scoreError ?? 0;
    const hadUpsetGame = stats.hadUpsetGame === true;
    const upsetHit = stats.upsetHit === true;
    const upsetPoints = stats.upsetPoints ?? 0;
    const pointsV3 = stats.pointsV3 ?? 0;
    const exactMatch = stats.exactMatch === true;
    const goalScorerHit = (stats.goalScorerBonus ?? 0) > 0;
    const upsetBonus = Number(stats.upsetBonus ?? 0);
    const streakBonus = Number(stats.streakBonus ?? 0);
    const goalScorerBonus = Number(stats.goalScorerBonus ?? 0);

    await db.runTransaction(async (tx) => {
      if ((await tx.get(snap.ref)).exists) return;
      const dailySnap = await tx.get(dailyRef);
      if (!dailySnap.exists) return;

      const markerSnap = await tx.get(markerRef);
      if (!markerSnap.exists) return;

      const userSnap = await tx.get(userRef);
      const user = userSnap.exists ? userSnap.data()! : {};

      const marker = markerSnap.data() as
        | {
            homeTeamId?: string | null;
            awayTeamId?: string | null;
            countedForRanking?: boolean;
            countedForPickup?: boolean;
          }
        | undefined;

      const dec = {
        posts: FieldValue.increment(-1),
        wins: FieldValue.increment(isWin ? -1 : 0),
        scoreErrorSum: FieldValue.increment(-scoreError),
        upsetOpportunityCount: FieldValue.increment(hadUpsetGame ? -1 : 0),
        upsetHitCount: FieldValue.increment(upsetHit ? -1 : 0),
        upsetPickCount: FieldValue.increment(hadUpsetGame ? -1 : 0),
        upsetPointsSum: FieldValue.increment(-upsetPoints),
        exactHitCount: FieldValue.increment(exactMatch ? -1 : 0),
        goalScorerHitCount: FieldValue.increment(goalScorerHit ? -1 : 0),
        pointsSumV3: FieldValue.increment(-pointsV3),
        upsetBonusSum: FieldValue.increment(-upsetBonus),
        streakBonusSum: FieldValue.increment(-streakBonus),
        goalScorerBonusSum: FieldValue.increment(-goalScorerBonus),
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.set(dailyRef, { all: dec }, { merge: true });
      if (forPickupRanking) {
        tx.set(dailyRef, { ranking: dec }, { merge: true });
      }
      if (forOpenRanking) {
        tx.set(dailyRef, { openRanking: dec }, { merge: true });
      }

      const seasonPhase = before.seasonPhase;
      const { nbaSeasonKey, nbaPlayoffsSeasonKey } = nbaBucketKeysForDelete(
        normalizeLeague(typeof before.league === "string" ? before.league : null),
        forOpenEligible,
        startAt,
        seasonPhase
      );
      if (forPickupRanking && nbaSeasonKey) {
        tx.set(
          dailyRef,
          { rankingBySeason: { [nbaSeasonKey]: dec } },
          { merge: true }
        );
      }
      if (forOpenRanking && nbaSeasonKey) {
        tx.set(
          dailyRef,
          { openRankingBySeason: { [nbaSeasonKey]: dec } },
          { merge: true }
        );
      }
      if (forOpenEligible && nbaPlayoffsSeasonKey) {
        tx.set(
          dailyRef,
          { rankingByNbaPlayoffs: { [nbaPlayoffsSeasonKey]: dec } },
          { merge: true }
        );
      }

      const leagueKeyInner = leagueKeyNorm;
      if (leagueKeyInner) {
        tx.set(dailyRef, { leagues: { [leagueKeyInner]: dec } }, { merge: true });
      }

      const gameTeamIds = uniqueGameTeamIds(
        marker?.homeTeamId ??
          teamIdFromSide(before.home) ??
          null,
        marker?.awayTeamId ??
          teamIdFromSide(before.away) ??
          null
      );
      const countTeams =
        (marker?.countedForPickup === true ||
          (marker?.countedForPickup == null &&
            marker?.countedForRanking !== false)) &&
        forPickupRanking;
      if (countTeams && gameTeamIds.length > 0) {
        tx.set(dailyRef, teamDecrementFields(gameTeamIds, dec), { merge: true });
      }

      applyCumulativeIncrementInTransaction(
        tx,
        cumulativeRef,
        user,
        uid,
        buildDeleteContribution(before, stats, startAt),
        -1
      );

      tx.delete(markerRef);
    });
  }
);
