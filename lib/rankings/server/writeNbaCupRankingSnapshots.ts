/**
 * NBA Cup ノックアウトの period_ranking_snapshots を書く。
 * 対象日は東部の試合日だけ。standard = ピックアップ、open = PRO LEAGUE。
 * 総合の同点は最多得点者的中が多い方。
 */
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import {
  periodRankingPeriodKey,
  periodRankingSnapshotDocId,
  type RankingDivision,
} from "@/lib/rankings/rankingDivision";
import {
  periodMinPosts,
  periodWinRateMinPosts,
  rankingPeriodCountedDateKeys,
  resolveRankingPeriodRangeForLabel,
} from "@/lib/rankings/rankingPeriod";
import { rankingEventSnapshotLabel } from "@/lib/rankings/rankingEvents";
import type { RankingEventPeriod } from "@/lib/rankings/rankingEvents";
import { rankingPeriodTodayKey } from "@/lib/rankings/rankingPeriodClock";
import { RANKING_LIST_MAX_RANK } from "@/lib/rankings/rankingDisplayRank";
import { userDataIsPro } from "@/lib/pro/userPlanActive";
import { bumpNbaRankingSnapshotGeneration } from "@/lib/rankings/server/loadRankingSnapshotGeneration";
import { loadEventLocalRankingAggs } from "@/lib/rankings/server/loadEventLocalRankingAggs";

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

type PeriodMetric =
  | "totalPoints"
  | "winRate"
  | "totalUpset"
  | "totalGoalScorerHits";

const PERIOD_METRICS: PeriodMetric[] = [
  "totalPoints",
  "winRate",
  "totalUpset",
  "totalGoalScorerHits",
];

type SnapshotRow = {
  uid: string;
  displayName: string;
  handle: string | null;
  photoURL: string | null;
  countryCode: string | null;
  plan: string | null;
  totalPosts: number;
  totalWins: number;
  totalPoints: number;
  totalUpset: number;
  totalGoalScorerHits: number;
  totalPrecision: number;
  activeWinStreak: number;
  winRate: number;
  rank: number;
  rankDeltaPlaces: number | null;
};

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
  agg.totalUpset += Number(inc.upsetPointsSum ?? 0) || 0;
  agg.totalGoalScorerHits += Number(inc.goalScorerHitCount ?? 0) || 0;
}

function pickNbaInc(
  data: Record<string, unknown>,
  division: RankingDivision
): DailyInc | null {
  if (division === "open") {
    const openBySeason = data.openRankingBySeason as
      | Record<string, DailyInc>
      | undefined;
    const openInc = openBySeason?.[CURRENT_NBA_SEASON_KEY];
    if (openInc && typeof openInc === "object") return openInc;
  }
  const bySeason = data.rankingBySeason as Record<string, DailyInc> | undefined;
  const seasonInc = bySeason?.[CURRENT_NBA_SEASON_KEY];
  if (seasonInc && typeof seasonInc === "object") return seasonInc;
  if (division === "open") {
    const leagues = data.leagues as { nba?: DailyInc } | undefined;
    if (leagues?.nba && typeof leagues.nba === "object") return leagues.nba;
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

function metricValue(
  row: Omit<SnapshotRow, "rank" | "rankDeltaPlaces">,
  metric: PeriodMetric
): number {
  if (metric === "winRate") return row.winRate;
  if (metric === "totalUpset") return row.totalUpset;
  if (metric === "totalGoalScorerHits") return row.totalGoalScorerHits;
  return row.totalPoints;
}

function rankTieKey(
  row: Omit<SnapshotRow, "rank" | "rankDeltaPlaces">,
  metric: PeriodMetric
): string {
  if (metric === "totalPoints") {
    return `${row.totalPoints}\t${row.totalGoalScorerHits}`;
  }
  return String(metricValue(row, metric));
}

type PrevRankBasis = {
  prevRanks: Record<string, number> | null;
  prevDateKey: string | null;
};

function resolvePrevRankBasis(
  existing: DocumentSnapshot,
  todayKey: string
): PrevRankBasis {
  if (!existing.exists) return { prevRanks: null, prevDateKey: null };
  const data = existing.data() ?? {};
  const snapshotDateKey =
    typeof data.snapshotDateKey === "string" ? data.snapshotDateKey : null;
  if (snapshotDateKey === todayKey) {
    const prev = data.prevRanks;
    return {
      prevRanks:
        prev && typeof prev === "object"
          ? (prev as Record<string, number>)
          : null,
      prevDateKey:
        typeof data.prevDateKey === "string" ? data.prevDateKey : null,
    };
  }
  const ranks = data.ranks;
  return {
    prevRanks:
      ranks && typeof ranks === "object"
        ? (ranks as Record<string, number>)
        : null,
    prevDateKey: snapshotDateKey,
  };
}

export async function writeNbaCupRankingSnapshots(
  now: Date = new Date(),
  period: RankingEventPeriod = "cup"
): Promise<{
  ok: true;
  period: RankingEventPeriod;
  label: string;
  dateKeys: string[];
  standard: number;
  open: number;
}> {
  const db = getAdminDb();
  const todayKey = rankingPeriodTodayKey(now);
  const label = rankingEventSnapshotLabel(period);
  const range = resolveRankingPeriodRangeForLabel(period, label, now);
  const countedDates = rankingPeriodCountedDateKeys(range);
  const minPosts = periodMinPosts(period);
  const winRateMin = periodWinRateMinPosts(period);

  const aggByUidStandard = new Map<string, Agg>();
  const aggByUidOpen = new Map<string, Agg>();

  if (countedDates.length > 0 && range.startKey <= range.endKey) {
    if (period === "christmas") {
      const eventAggs = await loadEventLocalRankingAggs(db, countedDates);
      for (const [uid, agg] of eventAggs.standard) {
        aggByUidStandard.set(uid, { ...agg });
      }
      for (const [uid, agg] of eventAggs.open) {
        aggByUidOpen.set(uid, { ...agg });
      }
    } else {
      const statsSnap = await db
        .collection("user_stats_v2_daily")
        .where("date", ">=", range.startKey)
        .where("date", "<=", range.endKey)
        .get();
      const allowed = new Set(countedDates);
      for (const doc of statsSnap.docs) {
        const data = doc.data() as Record<string, unknown>;
        const dateKey = String(data.date ?? "");
        if (!allowed.has(dateKey)) continue;
        const uid = uidFromDailyDocId(doc.id, dateKey);
        if (!uid) continue;
        const incStandard = pickNbaInc(data, "standard");
        if (incStandard) {
          if (!aggByUidStandard.has(uid)) aggByUidStandard.set(uid, emptyAgg());
          addInc(aggByUidStandard.get(uid)!, incStandard);
        }
        const incOpen = pickNbaInc(data, "open");
        if (incOpen) {
          if (!aggByUidOpen.has(uid)) aggByUidOpen.set(uid, emptyAgg());
          addInc(aggByUidOpen.get(uid)!, incOpen);
        }
      }
    }
  }

  const uidsStandard = [...aggByUidStandard.keys()].filter(
    (uid) => (aggByUidStandard.get(uid)?.posts ?? 0) >= minPosts
  );
  const uidsOpen = [...aggByUidOpen.keys()].filter(
    (uid) => (aggByUidOpen.get(uid)?.posts ?? 0) >= minPosts
  );
  const uids = [...new Set([...uidsStandard, ...uidsOpen])];
  const openPosterUids = [...aggByUidOpen.keys()].filter(
    (uid) => (aggByUidOpen.get(uid)?.posts ?? 0) > 0
  );
  const standardParticipantCount = [...aggByUidStandard.values()].filter(
    (agg) => agg.posts > 0
  ).length;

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

  const proUidSet = new Set<string>();
  const proCheckUids = [...new Set([...uids, ...openPosterUids])];
  for (let i = 0; i < proCheckUids.length; i += CHUNK) {
    const slice = proCheckUids.slice(i, i + CHUNK);
    const refs = slice.map((uid) => db.collection("users").doc(uid));
    const snaps = await db.getAll(...refs);
    for (let j = 0; j < snaps.length; j++) {
      const snap = snaps[j];
      const isPro = userDataIsPro(snap.exists ? snap.data() : undefined);
      if (isPro) proUidSet.add(slice[j]!);
      const profile = profileByUid.get(slice[j]!);
      if (profile) profile.plan = isPro ? "pro" : "free";
    }
  }

  const toBaseRows = (
    targetUids: string[],
    aggByUid: Map<string, Agg>
  ): Array<Omit<SnapshotRow, "rank" | "rankDeltaPlaces">> =>
    targetUids.map((uid) => {
      const agg = aggByUid.get(uid)!;
      const profile = profileByUid.get(uid);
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
        winRate: agg.posts > 0 ? agg.wins / agg.posts : 0,
      };
    });

  const standardBaseRows = toBaseRows(uidsStandard, aggByUidStandard);
  const openBaseRows = toBaseRows(uidsOpen, aggByUidOpen).filter((r) =>
    proUidSet.has(r.uid)
  );
  const openParticipantCount = openPosterUids.filter((uid) =>
    proUidSet.has(uid)
  ).length;

  await writeDivision({
    db,
    range,
    todayKey,
    division: "standard",
    baseRows: standardBaseRows,
    winRateMin,
    participantCount: standardParticipantCount,
  });
  await writeDivision({
    db,
    range,
    todayKey,
    division: "open",
    baseRows: openBaseRows,
    winRateMin,
    participantCount: openParticipantCount,
  });

  await bumpNbaRankingSnapshotGeneration();

  return {
    ok: true,
    period,
    label,
    dateKeys: countedDates,
    standard: standardBaseRows.length,
    open: openBaseRows.length,
  };
}

async function writeDivision(opts: {
  db: ReturnType<typeof getAdminDb>;
  range: ReturnType<typeof resolveRankingPeriodRangeForLabel>;
  todayKey: string;
  division: RankingDivision;
  baseRows: Array<Omit<SnapshotRow, "rank" | "rankDeltaPlaces">>;
  winRateMin: number;
  participantCount: number;
}): Promise<void> {
  const { db, range, todayKey, division, baseRows, winRateMin, participantCount } =
    opts;

  const metricRefs = PERIOD_METRICS.map((metric) =>
    db.collection("period_ranking_snapshots").doc(
      periodRankingSnapshotDocId({
        division,
        period: range.period === "christmas" ? "christmas" : "cup",
        label: range.labelKey,
        metric,
      })
    )
  );
  const existingSnaps = await db.getAll(...metricRefs);
  const prevBasisByMetric = new Map<PeriodMetric, PrevRankBasis>();
  PERIOD_METRICS.forEach((metric, i) => {
    prevBasisByMetric.set(
      metric,
      resolvePrevRankBasis(existingSnaps[i]!, todayKey)
    );
  });

  const batch = db.batch();
  PERIOD_METRICS.forEach((metric, metricIndex) => {
    const eligible =
      metric === "winRate"
        ? baseRows.filter((r) => r.totalPosts >= winRateMin)
        : baseRows;
    const sorted = [...eligible].sort((a, b) => {
      const diff = metricValue(b, metric) - metricValue(a, metric);
      if (diff !== 0) return diff;
      if (metric === "totalPoints") {
        const hits = b.totalGoalScorerHits - a.totalGoalScorerHits;
        if (hits !== 0) return hits;
      }
      if (metric === "winRate") {
        const postsDiff = b.totalPosts - a.totalPosts;
        if (postsDiff !== 0) return postsDiff;
      }
      return b.totalPoints - a.totalPoints;
    });

    const basis = prevBasisByMetric.get(metric) ?? {
      prevRanks: null,
      prevDateKey: null,
    };

    const ranks: Record<string, number> = {};
    let lastKey: string | null = null;
    let lastRank = 0;
    const rankedRows: SnapshotRow[] = [];
    let rewardableMaxRank = 0;
    sorted.forEach((row, i) => {
      const key = rankTieKey(row, metric);
      const rank = lastKey != null && key === lastKey ? lastRank : i + 1;
      lastKey = key;
      lastRank = rank;
      ranks[row.uid] = rank;
      const v = metricValue(row, metric);
      if (v > 0) rewardableMaxRank = rank;
      if (rank <= RANKING_LIST_MAX_RANK) {
        const prevRank = basis.prevRanks?.[row.uid];
        rankedRows.push({
          ...row,
          rank,
          rankDeltaPlaces:
            typeof prevRank === "number" && Number.isFinite(prevRank)
              ? prevRank - rank
              : null,
        });
      }
    });

    const eventPeriod = range.period === "christmas" ? "christmas" : "cup";
    batch.set(metricRefs[metricIndex]!, {
      league: "nba",
      division,
      period: eventPeriod,
      periodKey: periodRankingPeriodKey(division, eventPeriod),
      label: range.labelKey,
      metric,
      range: {
        startKey: range.startKey,
        endKey: range.endKey,
        dateKeys: range.dateKeys ?? [],
      },
      count: sorted.length,
      participantCount,
      rows: rankedRows,
      ranks,
      rewardableMaxRank,
      prevRanks: basis.prevRanks,
      prevDateKey: basis.prevDateKey,
      snapshotDateKey: todayKey,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
}
