// functions/src/updateUserStatsV2.ts
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  applyCumulativeIncrementInTransaction,
  type PostCumulativeContribution,
} from "./rankings/cumulativeFromDaily";
import {
  normalizeNbaSeasonPhase,
  resolveNbaRankingBucketKeys,
  type NbaSeasonPhase,
} from "./rankings/nbaSeason";
import { PROFILE_CHARTS_BUNDLE_VERSION } from "./profile/mergeProfileCharts";
import {
  PROFILE_CHARTS_SUBCOL,
  profileChartsOpenDocId,
} from "./profile/profileChartsStorage";
import {
  PROFILE_CHART_DIRTY_CHART_IDS_FIELD,
  PROFILE_CHART_DIRTY_DATES_FIELD,
  PROFILE_CHART_DIRTY_FIELD,
} from "./profile/profileChartDirty";
import {
  streakCumulativePatch,
  streakUsersPatch,
  type StreakDenorm,
} from "./updateUserStreak";
import {
  buildProSkinSettlePatch,
  gameDayKeysForProSkin,
  recordNewlyUnlockedProSkins,
  resolveProSkinSettleSeasonKey,
} from "./profile/syncProSkinProgressOnNbaSettle";
import { buildHeroSettlePatch } from "./profile/syncProfileHeroSnapshotOnNbaSettle";
import { nextUserCareerSettleWrite } from "./profile/syncUserCareer";

/* =========================================================
 * 型
 * =======================================================*/

export type StatsV2Bucket = {
  posts: number;
  wins: number;

  scoreErrorSum: number;
  upsetHitCount: number; // 少数派Upset的中数
  upsetOpportunityCount: number; // upsetGameの母数（hadUpsetGame）

  // 総合得点
  pointsSumV3: number;

  // Upset独立ポイント合計
  upsetPointsSum: number;

  // 総合得点内訳ボーナス合計
  upsetBonusSum: number;
  streakBonusSum: number;
  goalScorerHitCount: number;
  goalScorerBonusSum: number;
  /** WC: 予想スコア完全一致の試合数 */
  exactHitCount: number;

  winRate: number;
  avgScoreError: number;
  upsetHitRate: number;

  // 平均総合得点
  avgPointsV3: number;

  consistency?: number;
  upsetPickCount: number;
};

type ApplyOptsV2 = {
  settlement: {
    ref: FirebaseFirestore.DocumentReference;
    version: Timestamp;
    patch: FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>;
  };
  uid: string;
  postId: string;
  createdAt: Timestamp;
  startAt: Timestamp;
  league?: string | null;

  isWin: boolean;
  scoreError: number;
  hadUpsetGame: boolean;

  // finalizePost から渡す
  points: number;

  // Upset（独立）
  upsetHit: boolean;
  upsetPoints: number; // 0〜10

  // 総合得点内訳ボーナス
  upsetBonus: number;
  streakBonus: number;
  goalScorerBonus?: number;
  goalScorerHit?: boolean;
  /** WC: 予想スコア完全一致 */
  exactHit?: boolean;

  /** false のとき（例: プレーイン）はランキング用日次・累積に含めない。未設定は従来どおり true */
  countsForRanking?: boolean;
  /** NBA: ピックアップ試合のみ Pick Up（standard）に加算 */
  isPickup?: boolean;
  /** NBA: regular / play_in / playoffs — バケット振り分け用 */
  seasonPhase?: NbaSeasonPhase;
  /** 連勝トランザクションが先に計算した値。users へはこの確定で1回だけ写す */
  activeWinStreak?: number;
  maxWinStreak?: number;
  streakDenorm?: StreakDenorm | null;
  /** World Cup（league=wc）: 予選 / 本戦。overall は常に別途加算 */
  wcStage?: "qualifying" | "main" | null;
  /** 試合のホーム / アウェイ teamId（teams.* バケット用） */
  homeTeamId?: string | null;
  awayTeamId?: string | null;
};

function shouldCountForRanking(v: boolean | undefined) {
  return v !== false;
}

const db = () => getFirestore();

function buildPostCumulativeContribution(
  opts: Pick<
    ApplyOptsV2,
    | "countsForRanking"
    | "isPickup"
    | "league"
    | "startAt"
    | "seasonPhase"
    | "isWin"
    | "points"
    | "upsetPoints"
    | "exactHit"
    | "goalScorerHit"
    | "wcStage"
    | "upsetBonus"
    | "streakBonus"
  >
): PostCumulativeContribution {
  const leagueKey = normalizeLeague(opts.league);
  const forOpenRanking =
    shouldCountForRanking(opts.countsForRanking) && leagueKey !== "wc";
  const forPickupRanking = forOpenRanking && opts.isPickup === true;
  const phase = normalizeNbaSeasonPhase(opts.seasonPhase);
  const { nbaSeasonKey, nbaPlayoffsSeasonKey } = resolveNbaRankingBucketKeys(
    leagueKey,
    forOpenRanking,
    opts.startAt.toDate(),
    phase
  );
  return {
    forRanking: forPickupRanking,
    forOpenRanking,
    forPlayoffsRanking: forOpenRanking,
    nbaSeasonKey,
    nbaPlayoffsSeasonKey,
    leagueKey,
    isWc: leagueKey === "wc",
    wcStage: opts.wcStage ?? null,
    isWin: opts.isWin,
    points: opts.points,
    upsetPoints: opts.upsetPoints,
    exactHit: opts.exactHit ?? false,
    goalScorerHit: opts.goalScorerHit ?? false,
    upsetBonus: opts.upsetBonus,
    streakBonus: opts.streakBonus,
  };
}

/* =========================================================
 * Utils
 * =======================================================*/

function toDateKeyJST(ts: Timestamp) {
  const d = ts.toDate();
  const j = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = j.getUTCFullYear();
  const mm = String(j.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(j.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** NBA 週次・月次ランキングと揃える Eastern 暦日 */
function toDateKeyET(ts: Timestamp) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ts.toDate());
  const get = (type: string) => {
    const p = parts.find((x) => x.type === type);
    return p?.value ? Number(p.value) : NaN;
  };
  const yyyy = get("year");
  const mm = String(get("month")).padStart(2, "0");
  const dd = String(get("day")).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** NBA は ET、その他リーグは JST のまま */
export function toStatsDateKey(ts: Timestamp, leagueKey: string | null) {
  return leagueKey === "nba" ? toDateKeyET(ts) : toDateKeyJST(ts);
}

export function normalizeLeague(raw?: string | null): string | null {
  if (!raw) return null;
  const v = String(raw).trim().toLowerCase();

  if (v === "bj" || v === "b1" || v.includes("b.league")) return "bj";
  if (v === "j1" || v === "j") return "j1";
  if (v === "nba") return "nba";
  if (v === "pl" || v.includes("premier")) return "pl";
  if (v === "wc" || v === "fifa") return "wc";

  return null;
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

/* =========================================================
 * Bucket helpers
 * =======================================================*/

function emptyBucket(): StatsV2Bucket {
  return {
    posts: 0,
    wins: 0,
    scoreErrorSum: 0,
    upsetHitCount: 0,
    upsetOpportunityCount: 0,

    pointsSumV3: 0,
    upsetPointsSum: 0,

    upsetBonusSum: 0,
    streakBonusSum: 0,
    goalScorerHitCount: 0,
    goalScorerBonusSum: 0,
    exactHitCount: 0,

    winRate: 0,
    avgScoreError: 0,
    upsetHitRate: 0,
    avgPointsV3: 0,

    upsetPickCount: 0,
  };
}

function recomputeCache(b: StatsV2Bucket): StatsV2Bucket {
  const posts = b.posts;
  const wins = b.wins;

  return {
    ...b,
    winRate: posts ? wins / posts : 0,
    avgScoreError: posts ? b.scoreErrorSum / posts : 0,
    upsetHitRate:
      b.upsetOpportunityCount > 0
        ? b.upsetHitCount / b.upsetOpportunityCount
        : 0,
    avgPointsV3: posts ? b.pointsSumV3 / posts : 0,
  };
}

/* =========================================================
 * 投稿1件 → user_stats_v2_daily に即反映
 * =======================================================*/

export async function applyPostToUserStatsV2(opts: ApplyOptsV2) {
  const {
    uid,
    postId,
    startAt,
    league,
    isWin,
    scoreError,
    hadUpsetGame,
    points,
    upsetHit,
    upsetPoints,
    upsetBonus,
    streakBonus,
    goalScorerBonus = 0,
    goalScorerHit = false,
    exactHit = false,
    countsForRanking,
    isPickup = false,
    wcStage,
    seasonPhase,
    homeTeamId,
    awayTeamId,
    activeWinStreak = 0,
    maxWinStreak,
    streakDenorm = null,
  } = opts;

  const leagueKey = normalizeLeague(league);
  const dateKey = toStatsDateKey(startAt, leagueKey);
  const forOpenRanking =
    shouldCountForRanking(countsForRanking) && leagueKey !== "wc";
  const forPickupRanking = forOpenRanking && isPickup === true;
  const phase = normalizeNbaSeasonPhase(seasonPhase);
  const { nbaSeasonKey, nbaPlayoffsSeasonKey } = resolveNbaRankingBucketKeys(
    leagueKey,
    forOpenRanking,
    startAt.toDate(),
    phase
  );

  const dailyRef = db().doc(`user_stats_v2_daily/${uid}_${dateKey}`);
  const markerRef = dailyRef.collection("applied_posts").doc(postId);
  const cumulativeRef = db().doc(`cumulative_stats/${uid}`);
  const userRef = db().doc(`users/${uid}`);

  const userStatsRef = db().doc(`user_stats_v2/${uid}`);
  const careerRef =
    forOpenRanking && leagueKey === "nba" ? db().doc(`user_career/${uid}`) : null;
  const skinSeasonKey = resolveProSkinSettleSeasonKey({
    startAt,
    league,
    countsForRanking: forOpenRanking,
    seasonPhase,
  });
  const gameDayKeys = skinSeasonKey ? await gameDayKeysForProSkin(skinSeasonKey) : null;
  const chartIds: string[] = [];
  if (nbaSeasonKey && forPickupRanking) chartIds.push(nbaSeasonKey);
  if (nbaSeasonKey && forOpenRanking) chartIds.push(profileChartsOpenDocId(nbaSeasonKey));

  let newlyUnlockedIds: string[] = [];

  await db().runTransaction(async (tx) => {
    newlyUnlockedIds = [];
    const markerPromise = tx.get(markerRef);
    const userPromise = tx.get(userRef);
    const careerPromise = careerRef ? tx.get(careerRef) : Promise.resolve(null);
    const [marker, userSnap, careerSnap] = await Promise.all([
      markerPromise,
      userPromise,
      careerPromise,
    ]);
    const user = (userSnap.exists ? userSnap.data() : {}) as Record<string, unknown>;
    // 旧処理で集計だけ成功した投稿は、未確定なら投稿だけを補完する。
    const { ref, version, patch } = opts.settlement;
    if (marker.exists) {
      const existing = await tx.get(ref);
      if (existing.exists && !existing.get("settledAt") && existing.updateTime?.isEqual(version)) {
        tx.update(ref, patch, { lastUpdateTime: version });
      }
      return;
    }
    // 読み込み時から投稿が変わった場合は集計も含めて全て取り消す。
    tx.update(ref, patch, { lastUpdateTime: version });

    {
      const inc: any = {
        posts: FieldValue.increment(1),
        wins: FieldValue.increment(isWin ? 1 : 0),
        scoreErrorSum: FieldValue.increment(scoreError),

        upsetOpportunityCount: FieldValue.increment(hadUpsetGame ? 1 : 0),
        upsetHitCount: FieldValue.increment(upsetHit ? 1 : 0),
        upsetPickCount: FieldValue.increment(hadUpsetGame ? 1 : 0),

        exactHitCount: FieldValue.increment(exactHit ? 1 : 0),

        pointsSumV3: FieldValue.increment(points),
        upsetPointsSum: FieldValue.increment(upsetPoints),

        upsetBonusSum: FieldValue.increment(upsetBonus),
        streakBonusSum: FieldValue.increment(streakBonus),
        goalScorerHitCount: FieldValue.increment(goalScorerHit ? 1 : 0),
        goalScorerBonusSum: FieldValue.increment(goalScorerBonus),
      };

      const update: any = {
        date: dateKey,
        updatedAt: FieldValue.serverTimestamp(),
        all: inc,
        ...(forPickupRanking ? { ranking: inc } : {}),
        ...(forPickupRanking && nbaSeasonKey
          ? { rankingBySeason: { [nbaSeasonKey]: inc } }
          : {}),
        ...(forOpenRanking ? { openRanking: inc } : {}),
        ...(forOpenRanking && nbaSeasonKey
          ? { openRankingBySeason: { [nbaSeasonKey]: inc } }
          : {}),
        ...(forOpenRanking && nbaPlayoffsSeasonKey
          ? { rankingByNbaPlayoffs: { [nbaPlayoffsSeasonKey]: inc } }
          : {}),
      };

      if (leagueKey) {
        update.leagues = {
          ...(update.leagues || {}),
          [leagueKey]: inc,
        };

        tx.set(
          userStatsRef,
          {
            leaguePosts: {
              [leagueKey]: FieldValue.increment(1),
            },
            lastActiveLeague: leagueKey,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      const gameTeamIds = uniqueGameTeamIds(homeTeamId, awayTeamId);
      if (forPickupRanking && gameTeamIds.length > 0) {
        update.teams = {
          ...(update.teams ?? {}),
          ...Object.fromEntries(
            gameTeamIds.map((teamId) => [teamId, inc])
          ),
        };
      }

      tx.set(dailyRef, update, { merge: true });
      tx.set(markerRef, {
        at: FieldValue.serverTimestamp(),
        league: leagueKey,
        homeTeamId: homeTeamId ?? null,
        awayTeamId: awayTeamId ?? null,
        posts: 1,
        wins: isWin ? 1 : 0,
        scoreErrorSum: scoreError,
        exactHitCount: exactHit ? 1 : 0,
        pointsSumV3: points,
        upsetPointsSum: upsetPoints,
        upsetHitCount: upsetHit ? 1 : 0,
        upsetOpportunityCount: hadUpsetGame ? 1 : 0,
        countedForRanking: forOpenRanking,
        countedForPickup: forPickupRanking,
      });

      const contrib = buildPostCumulativeContribution({
        countsForRanking,
        isPickup,
        league,
        startAt,
        seasonPhase,
        isWin,
        points,
        upsetPoints,
        exactHit,
        goalScorerHit,
        wcStage,
        upsetBonus,
        streakBonus,
      });

      const chartExtra: Record<string, unknown> = streakDenorm
        ? streakCumulativePatch(streakDenorm)
        : {};
      if (chartIds.length > 0) {
        chartExtra[PROFILE_CHART_DIRTY_FIELD] = true;
        chartExtra[PROFILE_CHART_DIRTY_DATES_FIELD] = FieldValue.arrayUnion(dateKey);
        chartExtra[PROFILE_CHART_DIRTY_CHART_IDS_FIELD] =
          FieldValue.arrayUnion(...chartIds);
      }

      applyCumulativeIncrementInTransaction(
        tx,
        cumulativeRef,
        user,
        uid,
        contrib,
        1,
        chartExtra
      );

      /** last20 だけ先に足す。日次推移は汚しフラグを日次ジョブが作り直す */
      const last20Point = {
        postId,
        settledAtMs: startAt.toMillis(),
        isWin,
      };
      for (const chartId of chartIds) {
        tx.set(
          cumulativeRef.collection(PROFILE_CHARTS_SUBCOL).doc(chartId),
          {
            v: PROFILE_CHARTS_BUNDLE_VERSION,
            seasonKey: nbaSeasonKey,
            last20: FieldValue.arrayUnion(last20Point),
          },
          { merge: true }
        );
      }
    }

    const usersPatch: Record<string, unknown> = {};
    if (streakDenorm) {
      Object.assign(usersPatch, streakUsersPatch(streakDenorm));
    }
    const skin = skinSeasonKey
      ? buildProSkinSettlePatch(
          user,
          {
            postId,
            startAt,
            league,
            countsForRanking: forOpenRanking,
            seasonPhase,
            exactHit,
            scorerHit: goalScorerHit,
            upsetHit,
            activeWinStreak,
          },
          skinSeasonKey,
          gameDayKeys
        )
      : null;
    if (skin) {
      Object.assign(usersPatch, skin.patch);
      newlyUnlockedIds = skin.newlyUnlockedIds;
    }
    const hero = buildHeroSettlePatch(user, {
      postId,
      startAt,
      league,
      countsForRanking: forOpenRanking,
      isPickup,
      seasonPhase,
      isWin,
      points,
      upsetPoints,
      upsetBonus,
      streakBonus,
      goalScorerHit,
      hadUpsetGame,
      upsetHit,
      activeWinStreak,
    });
    if (hero) Object.assign(usersPatch, hero);
    if (Object.keys(usersPatch).length > 0) {
      tx.set(userRef, usersPatch, { merge: true });
    }

    if (careerRef && careerSnap) {
      const payload = nextUserCareerSettleWrite(
        careerSnap.exists ? careerSnap.data() : {},
        {
          uid,
          postId,
          startAt,
          league,
          countsForRanking: forOpenRanking,
          seasonPhase,
          isWin,
          exactHit,
          activeWinStreak,
          maxWinStreak,
          unlockedSkinCount: skin?.unlockedCount,
        }
      );
      if (payload) tx.set(careerRef, payload, { merge: true });
    }
  });

  if (newlyUnlockedIds.length > 0) {
    try {
      await recordNewlyUnlockedProSkins(newlyUnlockedIds);
    } catch (err) {
      console.warn("[applyPostToUserStatsV2] pro skin holder count failed", err);
    }
  }
}

/* =========================================================
 * 週間・月間ランキング用の唯一の集計処理
 * =======================================================*/

export async function getStatsForDateRangeV2(
  uid: string,
  start: Date,
  end: Date,
  league: string | null
) {
  const coll = db().collection("user_stats_v2_daily");
  const ONE = 86400000;

  let b = emptyBucket();

  const leagueKey = normalizeLeague(league);
  const day = (date: Date) => Date.parse(toStatsDateKey(Timestamp.fromDate(date), leagueKey) + "T00:00:00Z");
  const endDay = day(end);
  for (let t = day(start); t <= endDay; t += ONE) {
    const key = `${uid}_${new Date(t).toISOString().slice(0, 10)}`;

    const snap = await coll.doc(key).get();
    if (!snap.exists) continue;

    const v = snap.data()!;
    const src = league ? v.leagues?.[leagueKey ?? league] : v.all;
    if (!src) continue;

    b.posts += src.posts || 0;
    b.wins += src.wins || 0;
    b.scoreErrorSum += src.scoreErrorSum || 0;
    b.upsetHitCount += src.upsetHitCount || 0;
    b.upsetOpportunityCount += src.upsetOpportunityCount || 0;
    b.upsetPickCount += src.upsetPickCount || 0;

    b.pointsSumV3 += src.pointsSumV3 || 0;
    b.upsetPointsSum += src.upsetPointsSum || 0;

    b.upsetBonusSum += src.upsetBonusSum || 0;
    b.streakBonusSum += src.streakBonusSum || 0;
    b.goalScorerHitCount += src.goalScorerHitCount || 0;
    b.goalScorerBonusSum += src.goalScorerBonusSum || 0;
    b.exactHitCount += src.exactHitCount || 0;
  }

  return recomputeCache(b);
}