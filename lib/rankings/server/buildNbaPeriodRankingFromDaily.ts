/**
 * user_stats_v2_daily から NBA Weekly / Monthly ランキングを組み立てる。
 */

import { RANKING_LIST_MAX_RANK } from "@/lib/rankings/rankingDisplayRank";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import type { RankingDivision } from "@/lib/rankings/rankingDivision";
import type { RankingApiRow } from "@/lib/rankings/rankingTransform";
import {
  monthlyMinPostsFromStartedPickups,
  periodMinPosts,
  periodWinRateMinPosts,
  periodWinRateUsesPickupParticipation,
  rankingPeriodCountedDateKeys,
  resolveRankingPeriodRange,
  type RankingPeriod,
} from "@/lib/rankings/rankingPeriod";
import { isRankingEventPeriod } from "@/lib/rankings/rankingEvents";
import { mergeUserPlansIntoBulkByMetric } from "@/lib/rankings/mergeUserPlanIntoRankingPayload";
import { countNbaPickupGamesSoFarAdmin } from "@/lib/rankings/server/countNbaPickupGamesSoFarAdmin";
import {
  isPeriodUpsetEligible,
  winRateMinPostsFromPickupCount,
} from "@/lib/units/periodRankingUnitRewards";
import { rankingPeriodTodayKey } from "@/lib/rankings/rankingPeriodClock";

type DailyInc = {
  posts?: number;
  wins?: number;
  pointsSumV3?: number;
  upsetPointsSum?: number;
  goalScorerHitCount?: number;
};

type Agg = {
  posts: number;
  wins: number;
  totalPoints: number;
  totalUpset: number;
  totalGoalScorerHits: number;
};

export type PeriodMetricKey =
  | "totalPoints"
  | "winRate"
  | "totalUpset"
  | "totalGoalScorerHits";

const PERIOD_METRICS: PeriodMetricKey[] = [
  "totalPoints",
  "winRate",
  "totalUpset",
  "totalGoalScorerHits",
];

function emptyAgg(): Agg {
  return {
    posts: 0,
    wins: 0,
    totalPoints: 0,
    totalUpset: 0,
    totalGoalScorerHits: 0,
  };
}

function addInc(agg: Agg, inc: DailyInc | null | undefined) {
  if (!inc || typeof inc !== "object") return;
  agg.posts += Number(inc.posts ?? 0) || 0;
  agg.wins += Number(inc.wins ?? 0) || 0;
  agg.totalPoints += Number(inc.pointsSumV3 ?? 0) || 0;
  agg.totalUpset += Number(inc.upsetPointsSum ?? 0) || 0;  agg.totalGoalScorerHits += Number(inc.goalScorerHitCount ?? 0) || 0;
}

/** シーズンスライス（rankingBySeason.<key>）優先、なければ leagues.nba */
function pickNbaInc(data: Record<string, unknown>): DailyInc | null {
  const bySeason = data.rankingBySeason as
    | Record<string, DailyInc>
    | undefined;
  const seasonInc = bySeason?.[CURRENT_NBA_SEASON_KEY];
  if (seasonInc && typeof seasonInc === "object") {
    return seasonInc;
  }
  const leagues = data.leagues as { nba?: DailyInc } | undefined;
  if (leagues?.nba && typeof leagues.nba === "object") {
    return leagues.nba;
  }
  return null;
}

function uidFromDailyDocId(docId: string, dateKey: string): string | null {
  const suffix = `_${dateKey}`;
  if (docId.endsWith(suffix)) return docId.slice(0, -suffix.length);
  const i = docId.lastIndexOf("_");
  if (i <= 0) return null;
  return docId.slice(0, i);
}

function metricValue(row: RankingApiRow, metric: PeriodMetricKey): number {
  if (metric === "winRate") {
    const posts = row.totalPosts ?? 0;
    const wins = row.totalWins ?? 0;
    return posts > 0 ? wins / posts : 0;
  }
  if (metric === "totalUpset") return row.totalUpset ?? 0;
  if (metric === "totalGoalScorerHits") return row.totalGoalScorerHits ?? 0;
  return row.totalPoints ?? 0;
}

function sortRows(
  rows: RankingApiRow[],
  metric: PeriodMetricKey,
  winRateMin: number,
  upsetWinRateGuard: boolean,
  period: Exclude<RankingPeriod, "season">
): RankingApiRow[] {
  const eligible =
    metric === "winRate"
      ? rows.filter((r) => (r.totalPosts ?? 0) >= winRateMin)
      : metric === "totalUpset" && upsetWinRateGuard
        ? rows.filter((r) =>
            isPeriodUpsetEligible({
              posts: r.totalPosts ?? 0,
              wins: r.totalWins ?? 0,
            })
          )
        : rows;
  return [...eligible].sort((a, b) => {
    const diff = metricValue(b, metric) - metricValue(a, metric);
    if (diff !== 0) return diff;
    if (isRankingEventPeriod(period) && metric === "totalPoints") {
      const hits =
        (b.totalGoalScorerHits ?? 0) - (a.totalGoalScorerHits ?? 0);
      if (hits !== 0) return hits;
    }
    if (metric === "winRate") {
      const postsDiff = (b.totalPosts ?? 0) - (a.totalPosts ?? 0);
      if (postsDiff !== 0) return postsDiff;
    }
    return (b.totalPoints ?? 0) - (a.totalPoints ?? 0);
  });
}

function rankTieKey(
  row: RankingApiRow,
  metric: PeriodMetricKey,
  period: Exclude<RankingPeriod, "season">
): string {
  if (isRankingEventPeriod(period) && metric === "totalPoints") {
    return `${row.totalPoints ?? 0}\t${row.totalGoalScorerHits ?? 0}`;
  }
  return String(metricValue(row, metric));
}

function assignRanks(
  sorted: RankingApiRow[],
  metric: PeriodMetricKey,
  period: Exclude<RankingPeriod, "season">
): Array<RankingApiRow & { rank: number }> {
  let lastKey: string | null = null;
  let lastRank = 0;
  return sorted.map((row, i) => {
    const key = rankTieKey(row, metric, period);
    const rank = lastKey != null && key === lastKey ? lastRank : i + 1;
    lastKey = key;
    lastRank = rank;
    return { ...row, rank };
  });
}

export type PeriodBulkMetricPayload = {
  ok: boolean;
  rows: Array<RankingApiRow & { rank: number }>;
  count: number;
  myRank: number | null;
  myRow: (RankingApiRow & { rank: number }) | null;
  /** 前日スナップショット比。ライブ集計フォールバック時は null */
  myRankDeltaPlaces: number | null;
};

export async function buildNbaPeriodRankingBulk(opts: {
  period: Exclude<RankingPeriod, "season">;
  uid?: string | null;
  now?: Date;
  division?: RankingDivision;
}): Promise<{
  ok: true;
  period: Exclude<RankingPeriod, "season">;
  division: RankingDivision;
  range: { startKey: string; endKey: string; labelKey: string };
  byMetric: Record<PeriodMetricKey, PeriodBulkMetricPayload>;
}> {
  const division = opts.division ?? "standard";
  const range = resolveRankingPeriodRange(opts.period, opts.now ?? new Date());
  let minPosts = periodMinPosts(opts.period);
  let winRateMin = periodWinRateMinPosts(opts.period);
  const db = getAdminDb();
  const todayKey = rankingPeriodTodayKey(opts.now ?? new Date());
  const asOfKey = todayKey < range.endKey ? todayKey : range.endKey;

  if (division === "standard" && periodWinRateUsesPickupParticipation(opts.period)) {
    const pickupSoFar = await countNbaPickupGamesSoFarAdmin({
      db,
      startKey: range.startKey,
      asOfKey,
    });
    const fromPickup = winRateMinPostsFromPickupCount(pickupSoFar);
    if (fromPickup > 0) winRateMin = fromPickup;
  }
  if (opts.period === "monthly") {
    const startedPickups = await countNbaPickupGamesSoFarAdmin({
      db,
      startKey: range.startKey,
      asOfKey,
      startedBeforeMs: (opts.now ?? new Date()).getTime(),
    });
    minPosts = monthlyMinPostsFromStartedPickups(startedPickups);
  }

  const countedDates = new Set(rankingPeriodCountedDateKeys(range));
  const map = new Map<string, Agg>();

  if (countedDates.size > 0 && range.startKey <= range.endKey) {
    const statsSnap = await db
      .collection("user_stats_v2_daily")
      .where("date", ">=", range.startKey)
      .where("date", "<=", range.endKey)
      .get();
    for (const doc of statsSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const dateKey = String(data.date ?? "");
      if (!countedDates.has(dateKey)) continue;
      const uid = uidFromDailyDocId(doc.id, dateKey);
      if (!uid) continue;
      const inc = pickNbaInc(data);
      if (!inc) continue;
      if (!map.has(uid)) map.set(uid, emptyAgg());
      addInc(map.get(uid)!, inc);
    }
  }

  const uids = [...map.keys()].filter(
    (uid) => (map.get(uid)?.posts ?? 0) >= minPosts
  );

  const profileByUid = new Map<
    string,
    {
      displayName: string;
      handle: string | null;
      photoURL: string | null;
      countryCode: string | null;
      plan: string | null;
    }
  >();

  // chunk getAll for cumulative_stats (has display fields) + users fallback
  const CHUNK = 80;
  for (let i = 0; i < uids.length; i += CHUNK) {
    const slice = uids.slice(i, i + CHUNK);
    const refs = slice.map((uid) => db.collection("cumulative_stats").doc(uid));
    const snaps = await db.getAll(...refs);
    for (const snap of snaps) {
      if (!snap.exists) continue;
      const d = snap.data() ?? {};
      profileByUid.set(snap.id, {
        displayName: String(d.displayName ?? "user"),
        handle: (d.handle as string | null | undefined) ?? null,
        photoURL: (d.photoURL as string | null | undefined) ?? null,
        countryCode: (d.countryCode as string | null | undefined) ?? null,
        plan: (d.plan as string | null | undefined) ?? null,
      });
    }
  }

  let baseRows: RankingApiRow[] = uids.map((uid) => {
    const agg = map.get(uid)!;
    const profile = profileByUid.get(uid);
    const winRate = agg.posts > 0 ? agg.wins / agg.posts : 0;
    return {
      uid,
      displayName: profile?.displayName ?? "user",
      handle: profile?.handle ?? null,
      photoURL: profile?.photoURL ?? null,
      countryCode: profile?.countryCode ?? null,
      plan: profile?.plan ?? null,
      totalPosts: agg.posts,
      totalWins: agg.wins,
      totalPoints: agg.totalPoints,
      totalUpset: agg.totalUpset,
      totalGoalScorerHits: agg.totalGoalScorerHits,
      totalPrecision: 0,
      activeWinStreak: 0,
      winRate,
    } as RankingApiRow & { winRate: number };
  });

  // plan を users から最新化してから無差別級フィルタ
  const planProbe = {
    _probe: {
      rows: baseRows as unknown[],
      myRow: null as unknown,
    },
  };
  await mergeUserPlansIntoBulkByMetric(planProbe);
  baseRows = (planProbe._probe.rows as RankingApiRow[]) ?? baseRows;
  if (division === "open") {
    baseRows = baseRows.filter((r) => r.plan === "pro");
  }

  const upsetWinRateGuard = opts.period === "monthly";
  const byMetric = {} as Record<PeriodMetricKey, PeriodBulkMetricPayload>;

  for (const metric of PERIOD_METRICS) {
    const sorted = sortRows(
      baseRows,
      metric,
      winRateMin,
      upsetWinRateGuard,
      opts.period
    );
    const ranked = assignRanks(sorted, metric, opts.period).filter(
      (row) => row.rank <= RANKING_LIST_MAX_RANK
    );
    const fullRanks = assignRanks(sorted, metric, opts.period);
    const myUid = opts.uid ?? null;
    const myFull = myUid
      ? fullRanks.find((r) => r.uid === myUid) ?? null
      : null;
    const myInTop = myUid
      ? ranked.find((r) => r.uid === myUid) ?? null
      : null;

    byMetric[metric] = {
      ok: true,
      rows: ranked,
      count: sorted.length,
      myRank: myFull?.rank ?? null,
      myRow: myFull ?? myInTop,
      myRankDeltaPlaces: null,
    };
  }

  await mergeUserPlansIntoBulkByMetric(byMetric);

  return {
    ok: true,
    period: opts.period,
    division,
    range: {
      startKey: range.startKey,
      endKey: range.endKey,
      labelKey: range.labelKey,
    },
    byMetric,
  };
}
