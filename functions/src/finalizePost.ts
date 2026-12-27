import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { applyPostToUserStatsV2 } from "./updateUserStatsV2";
import {
  computePostSettlement,
  type PostSettlementComputed,
} from "./computePostSettlement";
import type { UpdatedUserStreakResult } from "./updateUserStreak";
import { isNbaPickupGame } from "./rankings/isPickupGame";
import { isNbaPreseasonPhase } from "./rankings/nbaSeason";
import type { ResultScoreRelAgg } from "./aggregateGamePointsDistribution";

const SETTLE_STATS_MAX_ATTEMPTS = 3;

/** 投稿・日次・累積を同一トランザクションで再試行する。 */
async function withSettleRetry(fn: () => Promise<void>): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= SETTLE_STATS_MAX_ATTEMPTS) throw err;
      await new Promise((r) => setTimeout(r, 500 * attempt + Math.random() * 500));
    }
  }
}

export async function finalizePost({
  postDoc,
  game,
  market,
  hadUpsetGame,
  after,
  streakResultMap,
  scoreRel = "none",
  settlement: settlementIn,
}: {
  postDoc: FirebaseFirestore.QueryDocumentSnapshot;
  game: any;
  market: any;
  hadUpsetGame: boolean;
  after: any;
  streakResultMap: Map<string, UpdatedUserStreakResult>;
  /** カード一覧用。games を読まずに #1/TOP5%/TOP10% を出す */
  scoreRel?: ResultScoreRelAgg;
  /** サマリ構築時の結果を再利用（再計算しない） */
  settlement?: PostSettlementComputed;
}) {
  const p = postDoc.data();
  if (p.settledAt) return;

  const final = { home: game.homeScore!, away: game.awayScore! };

  const {
    totalPoints,
    result,
    baseScore,
    upsetPoints,
    upsetBonus,
    streakBonus,
    goalScorerBonus,
    perfectBonus,
    activeWinStreak,
  } =
    settlementIn ??
    computePostSettlement({
      p,
      game: {
        homeScore: final.home,
        awayScore: final.away,
        league: game.league,
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        regulationEtScore: game.regulationEtScore,
        advancingTeamId: game.advancingTeamId,
        knockout: game.knockout,
        countsForRanking: game.countsForRanking,
        goalScorers: game.goalScorers,
        leadingScorers: game.leadingScorers,
      },
      market,
      hadUpsetGame,
      streakResultMap,
    });

  const preseason = isNbaPreseasonPhase(game?.seasonPhase);
  const countsForRanking = !preseason && game?.countsForRanking !== false &&
    !["wc", "fifa"].includes(String(game.league ?? "").toLowerCase());
  const isPickup = isNbaPickupGame(game);

  const now = Timestamp.now();

  const isWc = String(game.league ?? "").toLowerCase() === "wc";
  const matchGoalScorers: unknown[] = [];

  const pkScoreRaw = game?.pkScore;
  const pkScore =
    pkScoreRaw &&
    typeof pkScoreRaw === "object" &&
    pkScoreRaw.home != null &&
    pkScoreRaw.away != null
      ? {
          home: Number(pkScoreRaw.home),
          away: Number(pkScoreRaw.away),
        }
      : null;
  const pkScorePatch =
    pkScore &&
    Number.isFinite(pkScore.home) &&
    Number.isFinite(pkScore.away)
      ? { pkScore }
      : {};

  const statsStartAt = after.startAtJst ?? after.startAt ?? p.startAt ?? p.createdAt;
  const patch = {
    result: final,

    ...(isWc ? { matchGoalScorers } : {}),
    ...pkScorePatch,

    /** 一覧が games を読まずに左辺 PICK UP を出せるよう埋め込み */
    isPickup,

    marketMeta: {
      majoritySide: market.majoritySide,
      majorityRatio: market.majorityRatio,
      // カード一覧が games を読まずに市場%を出せるよう埋め込み（0–100）
      homePct:
        typeof market.homeRate === "number" && Number.isFinite(market.homeRate)
          ? Math.round(market.homeRate * 1000) / 10
          : null,
      awayPct:
        typeof market.awayRate === "number" && Number.isFinite(market.awayRate)
          ? Math.round(market.awayRate * 1000) / 10
          : null,
      drawPct:
        typeof market.drawRate === "number" && Number.isFinite(market.drawRate)
          ? Math.round(market.drawRate * 1000) / 10
          : null,
    },

    stats: {
      statsStartAt,
      isWin: result.isWin,
      scoreError: result.scoreError,
      marketCount: market.total,
      marketMajority: result.marketMajority,
      isMajorityPick: result.isMajorityPick,
      hadUpsetGame,
      upsetHit: result.upsetHit,

      upsetPoints,
      upsetBonus,
      streakBonus,
      goalScorerBonus,
      perfectBonus,

      exactMatch: Boolean((baseScore as { exactMatch?: boolean }).exactMatch),

      countedForRanking: countsForRanking,
      countedForPickup: countsForRanking && isPickup,

      pointsV3: totalPoints,
      /** カード相対ラベル（一覧が games を読まないための埋め込み） */
      scoreRel,
      pointsV3Detail: {
        basePoints: baseScore.basePoints,
        winnerCorrect: baseScore.winnerCorrect,
        winPoints: baseScore.winPoints,
        diffPoints: baseScore.diffPoints,
        totalPoints: baseScore.totalPoints,
        goalDiffPoints:
          "goalDiffPoints" in baseScore
            ? (baseScore as { goalDiffPoints: number }).goalDiffPoints
            : 0,
        upsetBonus,
        streakBonus,
        goalScorerBonus,
        perfectBonus,
        activeWinStreak,
        diffError: baseScore.diffError,
        totalError: baseScore.totalError,
        exactMatch: Boolean((baseScore as { exactMatch?: boolean }).exactMatch),
      },
    },

    status: "final",
    settledAt: now,
    updatedAt: FieldValue.serverTimestamp(),

    seasonPhase: game?.seasonPhase ?? null,
    /** playoffRound 優先（finalize で seasonRound だけ消して MATCH になるのを防ぐ） */
    playoffRound: game?.playoffRound ?? null,
    seasonRound: game?.playoffRound ?? game?.seasonRound ?? null,
    roundLabel:
      typeof game?.roundLabel === "string" && game.roundLabel.trim()
        ? game.roundLabel.trim()
        : null,
    wcStage: null,
  };

  if (preseason) {
    await postDoc.ref.update(patch, { lastUpdateTime: postDoc.updateTime });
    return;
  }

  const uid = p.authorUid;
  const exactHit = Boolean((baseScore as { exactMatch?: boolean }).exactMatch);
  const streakInfo = streakResultMap.get(uid);
  await withSettleRetry(() =>
    applyPostToUserStatsV2({
      settlement: { ref: postDoc.ref, version: postDoc.updateTime, patch },
      uid,
      postId: postDoc.id,
      createdAt: p.createdAt,
      startAt: statsStartAt,
      league: game.league,

      isWin: result.isWin,
      scoreError: result.scoreError,
      hadUpsetGame,

      upsetHit: result.upsetHit,
      upsetPoints,
      upsetBonus,
      streakBonus,
      goalScorerBonus,
      goalScorerHit: goalScorerBonus > 0,
      exactHit,

      points: totalPoints,
      countsForRanking,
      isPickup,
      seasonPhase: game?.seasonPhase ?? null,
      wcStage: null,
      homeTeamId: game.homeTeamId ?? p.home?.teamId ?? null,
      awayTeamId: game.awayTeamId ?? p.away?.teamId ?? null,
      activeWinStreak,
      maxWinStreak: streakInfo?.maxWinStreak,
      streakDenorm: streakInfo?.denorm ?? null,
    })
  );
}
