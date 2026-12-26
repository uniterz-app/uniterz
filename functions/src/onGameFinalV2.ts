// functions/src/onGameFinalV2.ts
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

import { fetchGameContext } from "./fetchGameContext";
import { marketCalculator } from "./marketCalculator";
import { upsetJudge } from "./upsetJudge";
import { finalizePost } from "./finalizePost";
import {
  aggregateGamePointsSummaryFromPostsSnap,
  resolveScoreRelFromSummary,
} from "./aggregateGamePointsDistribution";
import { enrichGamePointsTopFromUsers } from "./enrichGamePointsTopFromUsers";
import { buildTopScorerMarketEmbedFromPostsSnap } from "./buildTopScorerMarketEmbed";
import { updateUserStreak } from "./updateUserStreak";
import { markStreakApplied, waitForEarlierStreakGames } from "./streakOrder";
import { updateTeamStats } from "./updateTeamStats";
import { updateTeamSeasonRecord } from "./updateTeamSeasonRecord";
import { notifyGameFinalPush } from "./notifications/notifyPushEvents";
import { writeGameUserPoints } from "./writeGameUserPoints";
import {
  countsTowardPlayoffTeamStats,
  countsTowardRegularSeasonTeamStats,
  isExemptFromTeamSeasonRecord,
} from "./teamStandingsSeasonPhase";
import {
  leagueToSport,
  resolveActualOutcomeForUpset,
  type SettlementGameInput,
} from "./settlementGame";
import { isNbaPreseasonPhase } from "./rankings/nbaSeason";

const db = () => getFirestore();

const MIN_MARKET = 10;
const UPSET_MARKET_RATIO = 0.6;
const UPSET_WIN_DIFF = 10;

/** Firestore batch max 500 ops; ~1 update per post, chunk below limit */
const FINALIZE_POSTS_CHUNK_SIZE = 400;

/** TODAY UNITERZ（その日の合計ポイント）は posts 確定時だけ変わるので、ここで Next キャッシュを捨てる */
async function revalidateDailyScoreLeaders(gameId: string): Promise<void> {
  const base = process.env.NEXT_REVALIDATE_CUMULATIVE_RANKING_URL;
  const token = process.env.INTERNAL_REVALIDATE_SECRET;
  if (!base || !token) {
    console.warn("[onGameFinalV2] skip daily-score-leaders revalidate (missing env)");
    return;
  }
  try {
    const url = new URL("/api/internal/revalidate/daily-score-leaders", base);
    const res = await fetch(url, {
      method: "POST",
      headers: { "x-revalidate-token": token },
    });
    if (!res.ok) {
      console.error(
        `[onGameFinalV2] daily-score-leaders revalidate failed: ${res.status} (${gameId})`
      );
    }
  } catch (err) {
    console.error("[onGameFinalV2] daily-score-leaders revalidate error", err);
  }
}

/**
 * 加算系（チーム成績・最終プッシュ）を試合ごとに一度だけ通す。
 * final の巻き戻し→再 final や手動 retrigger でも二重加算しない（posts の確定は投稿側の印で冪等）。
 */
async function claimSettlementStep(
  firestore: FirebaseFirestore.Firestore,
  gameId: string,
  step: "teamStats" | "finalPush"
): Promise<boolean> {
  const ref = firestore.doc(`gameSettlementClaims/${gameId}`);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && snap.get(step) != null) return false;
    tx.set(ref, { [step]: FieldValue.serverTimestamp() }, { merge: true });
    return true;
  });
}

/** 起動は `gameFinalTriggers/{gameId}`。`games/{id}` のライブ書き込みでは起こさない */
export const onGameFinalV2 = onDocumentWritten(
  {
    document: "gameFinalTriggers/{gameId}",
    region: "asia-northeast1",
    /** 投稿数が多い試合でヒープ不足（signal 6）になりやすいため明示 */
    memory: "1GiB",
    timeoutSeconds: 540,
  },
  async (event) => {
    const firestore = db();
    if (!event.data?.after?.exists) return;

    const gameId = event.params.gameId;
    const gameSnap = await firestore.doc(`games/${gameId}`).get();
    if (!gameSnap.exists) return;
    const after = gameSnap.data();
    if (!after?.final) return;

    /** トリガーが来た = 精算してよい（posts の settledAt / claim で冪等） */
    const becameFinal = true;

    /* ===== ① context 取得 ===== */
    const ctx = await fetchGameContext({
      db: firestore,
      gameId,
      after,
    });
    if (!ctx) {
      await markStreakApplied(firestore, gameId);
      return;
    }

    const {
      game,
      postsSnap,
      picks,
      homeConference,
      awayConference,
      homeRank,
      awayRank,
      homeWins,
      awayWins,
    } = ctx;

    if (!game.final || game.homeScore == null || game.awayScore == null) {
      await markStreakApplied(firestore, gameId);
      return;
    }

    const settlementGame: SettlementGameInput = {
      homeScore: game.homeScore,
      awayScore: game.awayScore,
      league: game.league,
      homeTeamId: game.homeTeamId,
      awayTeamId: game.awayTeamId,
      regulationEtScore: game.regulationEtScore ?? null,
      advancingTeamId: game.advancingTeamId ?? null,
      knockout: game.knockout === true,
      goalScorers: game.goalScorers,
      leadingScorers: game.leadingScorers,
    };

    /* ===== ② streak / team stats ===== */
    let streakResultMap = new Map();

    const claimedTeamStats = await claimSettlementStep(
      firestore,
      gameId,
      "teamStats"
    );

    if (becameFinal) {
      if (!isNbaPreseasonPhase(game.seasonPhase)) {
        await waitForEarlierStreakGames(firestore, gameId, {
          league: game.league,
          finalAt: after.finalAt,
        });
        streakResultMap = await updateUserStreak({
          db: firestore,
          gameId,
          settlementGame,
          postsSnap,
        });
      }
      await markStreakApplied(firestore, gameId);

      const skipTeamSeasonRecord = isExemptFromTeamSeasonRecord(game.knockout);

      if (
        claimedTeamStats &&
        !skipTeamSeasonRecord &&
        countsTowardRegularSeasonTeamStats(game.seasonPhase)
      ) {
        await updateTeamSeasonRecord({
          db: firestore,
          league: game.league,
          homeTeamId: game.homeTeamId,
          awayTeamId: game.awayTeamId,
          homeScore: game.homeScore,
          awayScore: game.awayScore,
          target: "regular",
        });

        await updateTeamStats({
          db: firestore,
          game: {
            ...game,
            homeRank,
            awayRank,
          },
          homeConference,
          awayConference,
          homeWins,
          awayWins,
          target: "regular",
        });
      }

      if (
        claimedTeamStats &&
        !skipTeamSeasonRecord &&
        countsTowardPlayoffTeamStats(game.seasonPhase)
      ) {
        await updateTeamSeasonRecord({
          db: firestore,
          league: game.league,
          homeTeamId: game.homeTeamId,
          awayTeamId: game.awayTeamId,
          homeScore: game.homeScore,
          awayScore: game.awayScore,
          target: "playoffs",
        });

        await updateTeamStats({
          db: firestore,
          game: {
            ...game,
            homeRank,
            awayRank,
          },
          homeConference,
          awayConference,
          homeWins,
          awayWins,
          target: "playoffs",
        });
      }
    }

    /* ===== ③ market / upset ===== */
    let hadUpsetGame = false;

    const market = marketCalculator(picks);

    const upsetSport = leagueToSport(game.league);
    const actualOutcome = resolveActualOutcomeForUpset(
      settlementGame,
      upsetSport
    );

    const upset = upsetJudge({
      market: {
        total: market.total,
        majoritySide: market.majoritySide,
        majorityRatio: market.majorityRatio,
      },
      actualOutcome,
      sport: upsetSport === "football" ? "football" : "basketball",
      teams: { homeWins, awayWins },
      thresholds: {
        minMarket: MIN_MARKET,
        marketRatio: UPSET_MARKET_RATIO,
        winDiff: UPSET_WIN_DIFF,
      },
    });

    hadUpsetGame = upset.isUpsetGame;

    /* ===== ④ 得点サマリ先行（同一 posts スナップ・追加 read なし） ===== */
    const { summary: pointsSummaryRaw, settlementByPostId } =
      aggregateGamePointsSummaryFromPostsSnap({
        postsSnap,
        game: settlementGame,
        market,
        hadUpsetGame,
        streakResultMap,
      });

    /** Top50 の表示名 / アバターは users から補完（posts.author が無いため） */
    const pointsSummary = {
      ...pointsSummaryRaw,
      top: await enrichGamePointsTopFromUsers(
        firestore,
        pointsSummaryRaw.top
      ),
    };

    const topScorerMarket = buildTopScorerMarketEmbedFromPostsSnap({
      league: game.league,
      postsSnap,
      leadingScorers: game.leadingScorers,
      topScorerCandidates: after?.topScorerCandidates,
    });

    /* ===== ⑤ finalize posts（scoreRel を同書き込みで埋め込み・決済は再利用） ===== */
    const postDocs = postsSnap.docs;
    for (let i = 0; i < postDocs.length; i += FINALIZE_POSTS_CHUNK_SIZE) {
      const slice = postDocs.slice(i, i + FINALIZE_POSTS_CHUNK_SIZE);
      const pendingInSlice = slice.filter((d) => !d.data().settledAt);
      if (pendingInSlice.length === 0) continue;

      const batch = firestore.batch();
      const userUpdateTasks: Promise<any>[] = [];

      for (const doc of pendingInSlice) {
        const settlement = settlementByPostId.get(doc.id);
        const scoreRel = resolveScoreRelFromSummary(
          settlement?.totalPoints ?? 0,
          pointsSummary
        );
        await finalizePost({
          postDoc: doc,
          game,
          market,
          hadUpsetGame,
          after,
          batch,
          userUpdateTasks,
          streakResultMap,
          scoreRel,
          settlement,
        });
      }

      await batch.commit();
      const taskResults = await Promise.allSettled(userUpdateTasks);
      const failedTasks = taskResults.filter((r) => r.status === "rejected");
      if (failedTasks.length > 0) {
        console.error(
          `[onGameFinalV2] SETTLE_STATS_FAILED ${failedTasks.length} user tasks (${gameId})`,
          failedTasks.map((r) => (r as PromiseRejectedResult).reason)
        );
      }
    }

    /* ===== ⑥ finalize game ===== */
    const gamePatch: Record<string, any> = {
      market: {
        homeCount: market.homeCount,
        awayCount: market.awayCount,
        drawCount: market.drawCount,
        total: market.total,
        homeRate: market.homeRate,
        awayRate: market.awayRate,
        majority: market.majoritySide,
        majorityRatio: market.majorityRatio,
      },
      pointsSummary: {
        ...pointsSummary,
        updatedAtMillis: Date.now(),
      },
      ...(topScorerMarket ? { topScorerMarket } : {}),
      resultComputedAtV2: FieldValue.serverTimestamp(),
    };

    if (upset.isUpsetGame && upset.meta) {
      gamePatch.upsetMeta = {
        homeRank,
        awayRank,
        homeWins,
        awayWins,
        ...upset.meta,
      };
    }

    try {
      await writeGameUserPoints({
        db: firestore,
        gameId,
        game,
        postsSnap,
        settlementByPostId,
      });
    } catch (err) {
      console.error("[onGameFinalV2] gameUserPoints write failed", err);
    }

    await firestore.doc(`games/${gameId}`).set(gamePatch, { merge: true });

    if (
      becameFinal &&
      String(game.league ?? "").toLowerCase() === "nba"
    ) {
      try {
        const tipOff =
          game.playedAt && typeof game.playedAt.toDate === "function"
            ? game.playedAt.toDate()
            : after?.startAt && typeof after.startAt.toDate === "function"
              ? after.startAt.toDate()
              : after?.startAtJst && typeof after.startAtJst.toDate === "function"
                ? after.startAtJst.toDate()
                : null;
        if (tipOff) {
          const { dateKeyET } = await import("./rankings/nbaPeriod");
          const { isNbaChristmasEtDate, isNbaCupKnockoutEtDate } = await import(
            "./rankings/nbaCupPeriod"
          );
          const day = dateKeyET(tipOff);
          if (isNbaCupKnockoutEtDate(day) || isNbaChristmasEtDate(day)) {
            const { buildNbaCupPeriodRankingSnapshots } = await import(
              "./rankings/buildNbaPeriodRankingSnapshots"
            );
            await buildNbaCupPeriodRankingSnapshots();
          }
        }
      } catch (err) {
        console.error("[onGameFinalV2] cup ranking snapshot failed", err);
      }
    }

    await revalidateDailyScoreLeaders(gameId);

    if (becameFinal && (await claimSettlementStep(firestore, gameId, "finalPush"))) {
      try {
        await notifyGameFinalPush({
          gameId,
          after: after as Record<string, unknown>,
          postsSnap,
          homeScore: game.homeScore,
          awayScore: game.awayScore,
        });
      } catch (err) {
        console.error("[onGameFinalV2] push notify failed", err);
      }
    }
  }
);