/**
 * BDL ライブ/当日試合 → Firestore `games` のスコア + liveStats。
 * 公開 API は Firestore のみ読む（都度 BDL 禁止）。
 */
import { isDeepStrictEqual } from "node:util";
import type { Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { fetchBdlGames, type BdlGame } from "@/lib/nba/bdl/fetchBdlGames";
import {
  fetchBdlBoxScoresForDate,
  fetchBdlLiveBoxScores,
  type BdlBoxScore,
} from "@/lib/nba/bdl/fetchBdlBoxScores";
import { fetchBdlGameStarterIds } from "@/lib/nba/bdl/fetchBdlGameLineups";
import {
  applyStarterIdsToLiveStats,
  bdlBoxMatchKey,
  lineScoreFromBdlPeriodFields,
  mapBdlBoxScoreToLiveStats,
  type MappedLiveBoxScore,
} from "@/lib/nba/bdl/mapBdlBoxScoreToLiveStats";
import {
  mapBdlGameToNbaGameDoc,
  nbaGameDocIdFromBdlId,
} from "@/lib/nba/bdl/mapBdlGameToNbaGameDoc";
import { normalizeLiveGameStatsDoc } from "@/lib/games/liveGameStats";
import { leadingScorersFromBox } from "@/lib/nba/topScorer";
import { fetchBdlGameAdvancedStats } from "@/lib/nba/bdl/fetchBdlGameAdvancedStats";
import { mergeGameAdvancedIntoLiveStatsDoc } from "@/lib/nba/bdl/mergeGameAdvancedIntoLiveStats";
import {
  detectLiveDisciplineAlerts,
  type LiveDisciplineGame,
} from "@/lib/nba/discipline/liveDisciplineAlerts";

/** 規律通知の play-by-play はこの間隔（分）ごと。ライブ ingest 自体は毎分 */
const DISCIPLINE_CHECK_EVERY_MIN = 2;

/** 開始からこの時間を過ぎても box の得点者が取れなければ、得点者なしで確定させる */
const FINAL_WITHOUT_LEADERS_AFTER_MS = 3.5 * 60 * 60 * 1000;

// 大きな liveStats を再取得せず、確定判定と試合前の差分確認に必要な項目だけ読む。
const PREVIOUS_GAME_FIELDS = [
  "final", "finalAt", "leadingScorers", "liveStarterIds", "liveSyncedAt",
  "league", "season", "seasonPhase", "status", "startAt", "startAtJst",
  "startAtJstIso", "roundLabel", "home", "away", "homeTeamId", "awayTeamId",
  "homeTeamName", "awayTeamName", "homeScore", "awayScore", "score",
  "countsForRanking", "bdlGameId", "bdlSeasonYear", "postponed", "istStage", "source",
];

function unchangedSchedule(previous: Record<string, unknown>, next: Record<string, unknown>) {
  if (previous.liveSyncedAt == null) return false;
  return Object.entries(next).every(([key, value]) => {
    if (key === "updatedAt" || key === "liveSyncedAt") return true;
    const old = previous[key];
    return value instanceof Timestamp
      ? old instanceof Timestamp && old.isEqual(value)
      : isDeepStrictEqual(old, value);
  });
}

type PrevGameState = {
  data: Record<string, unknown>;
  final: boolean;
  finalAt: boolean;
  hasLeadingScorers: boolean;
  /** `/nba/v1/lineups` で確定済みの先発（取れたら以後 BDL を叩かない） */
  starterIds: string[] | null;
};

export type IngestNbaLiveGamesResult = {
  ok: true;
  dates: string[];
  gamesFetched: number;
  gamesUpdated: number;
  /** この回で final になった試合。一覧の窓を捨てるのはこのときだけ */
  gamesFinalized: number;
  liveStatsWritten: number;
  skipped: number;
  /** お気に入り選手の試合中 TECH / FLAG / EJECT */
  disciplineAlerts: { gamesChecked: number; alertsCreated: number };
  dryRun: boolean;
  sampleGameIds: string[];
};

/** America/New_York の暦日 YYYY-MM-DD（NBA 日程の正） */
export function nbaScheduleDateKeysAroundNow(now = new Date()): string[] {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const today = fmt.format(now);
  const y = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterday = fmt.format(y);
  return yesterday === today ? [today] : [yesterday, today];
}

function gameMatchKey(g: BdlGame): string | null {
  const homeId = g.home_team?.id;
  const awayId = g.visitor_team?.id;
  if (homeId == null || awayId == null) return null;
  const date = String(g.date ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return bdlBoxMatchKey({
    date,
    homeBdlTeamId: homeId,
    awayBdlTeamId: awayId,
  });
}

async function collectBoxScores(dates: string[]): Promise<BdlBoxScore[]> {
  const byKey = new Map<string, BdlBoxScore>();
  const put = (row: BdlBoxScore) => {
    const mapped = mapBdlBoxScoreToLiveStats(row);
    if (!mapped) return;
    const key =
      mapped.bdlGameId != null
        ? `id:${mapped.bdlGameId}`
        : bdlBoxMatchKey({
            date: mapped.date,
            homeBdlTeamId: mapped.homeBdlTeamId,
            awayBdlTeamId: mapped.awayBdlTeamId,
          });
    byKey.set(key, row);
  };

  const variants = [{}, { seasonType: "preseason" as const }];
  for (const date of dates) {
    for (const opts of variants) {
      try {
        for (const row of await fetchBdlBoxScoresForDate(date, opts)) put(row);
      } catch (e) {
        console.warn("[nbaLiveGamesIngest] box_scores date failed", date, opts, e);
      }
    }
  }
  for (const opts of variants) {
    try {
      for (const row of await fetchBdlLiveBoxScores(opts)) put(row);
    } catch (e) {
      console.warn("[nbaLiveGamesIngest] box_scores/live failed", opts, e);
    }
  }
  return [...byKey.values()];
}

function findMappedBox(
  g: BdlGame,
  byGameId: Map<number, MappedLiveBoxScore>,
  byTeams: Map<string, MappedLiveBoxScore>
): MappedLiveBoxScore | null {
  if (g.id != null && byGameId.has(g.id)) return byGameId.get(g.id)!;
  const key = gameMatchKey(g);
  if (key && byTeams.has(key)) return byTeams.get(key)!;
  return null;
}

/**
 * 直近 NY 日付の試合スコアを更新し、取れる試合は liveStats も書く。
 * `final: true` は status=final のときだけ（onGameFinalV2 用）。
 */
export async function ingestNbaLiveGamesFromBdl(
  db: Firestore,
  input: { dryRun?: boolean; dates?: string[] } = {}
): Promise<IngestNbaLiveGamesResult> {
  const dryRun = input.dryRun === true;
  const dates =
    input.dates?.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) ??
    nbaScheduleDateKeysAroundNow();

  /** season_type 省略だとプレシーズンが返らないので別取得し、マップ時にヒントを渡す */
  const [mainGames, preseasonGames] = await Promise.all([
    fetchBdlGames({ dates }),
    fetchBdlGames({ dates, seasonType: "preseason" }),
  ]);
  const preseasonIds = new Set(preseasonGames.map((g) => g.id));
  const games = [
    ...mainGames.filter((g) => !preseasonIds.has(g.id)),
    ...preseasonGames,
  ];
  const boxRows = await collectBoxScores(dates);

  const mappedBoxes: MappedLiveBoxScore[] = [];
  const byGameId = new Map<number, MappedLiveBoxScore>();
  const byTeams = new Map<string, MappedLiveBoxScore>();
  for (const row of boxRows) {
    const mapped = mapBdlBoxScoreToLiveStats(row);
    if (!mapped) continue;
    mappedBoxes.push(mapped);
    if (mapped.bdlGameId != null) byGameId.set(mapped.bdlGameId, mapped);
    byTeams.set(
      bdlBoxMatchKey({
        date: mapped.date,
        homeBdlTeamId: mapped.homeBdlTeamId,
        awayBdlTeamId: mapped.awayBdlTeamId,
      }),
      mapped
    );
  }

  const bdlGameIds = [
    ...new Set(
      mappedBoxes
        .map((m) => m.bdlGameId)
        .filter((id): id is number => id != null && Number.isFinite(id))
    ),
  ];
  const advancedRows =
    bdlGameIds.length > 0 ? await fetchBdlGameAdvancedStats(bdlGameIds) : [];
  const advancedByGameId = new Map<number, typeof advancedRows>();
  for (const row of advancedRows) {
    const gid = row.game?.id;
    if (gid == null || !Number.isFinite(gid)) continue;
    const list = advancedByGameId.get(gid) ?? [];
    list.push(row);
    advancedByGameId.set(gid, list);
  }
  for (const mapped of mappedBoxes) {
    if (mapped.bdlGameId == null) continue;
    const rows = advancedByGameId.get(mapped.bdlGameId);
    if (!rows?.length) continue;
    mapped.liveStats = mergeGameAdvancedIntoLiveStatsDoc(mapped.liveStats, rows);
  }

  let gamesUpdated = 0;
  const finalizedGameIds = new Set<string>();
  let liveStatsWritten = 0;
  let skipped = 0;
  const sampleGameIds: string[] = [];
  const disciplineGames: LiveDisciplineGame[] = [];

  // 確定済みは再書き込みしない（onGameFinalV2 の再起動・final の巻き戻しを防ぐ）
  const prevByDocId = new Map<string, PrevGameState>();
  if (!dryRun) {
    const docIds = [
      ...new Set([
        ...games.map((g) => nbaGameDocIdFromBdlId(g.id)),
        ...mappedBoxes
          .filter((b) => b.bdlGameId != null)
          .map((b) => nbaGameDocIdFromBdlId(b.bdlGameId as number)),
      ]),
    ];
    const snaps = docIds.length
      ? await db.getAll(...docIds.map((id) => db.collection("games").doc(id)), {
          fieldMask: PREVIOUS_GAME_FIELDS,
        })
      : [];
    for (const snap of snaps) {
      const d = (snap.data() ?? {}) as Record<string, unknown>;
      prevByDocId.set(snap.id, {
        data: d,
        final: d.final === true,
        finalAt: d.finalAt != null,
        hasLeadingScorers:
          Array.isArray(d.leadingScorers) && d.leadingScorers.length > 0,
        starterIds:
          Array.isArray(d.liveStarterIds) && d.liveStarterIds.length > 0
            ? d.liveStarterIds.map(String)
            : null,
      });
    }
  }

  /** 新しく確定した先発だけ書く */
  const newStarterIdsByGameId = new Map<number, string[]>();
  {
    const needFetch = mappedBoxes
      .map((m) => m.bdlGameId)
      .filter((id): id is number => {
        if (id == null) return false;
        const prev = prevByDocId.get(nbaGameDocIdFromBdlId(id));
        return !prev?.starterIds && !(prev?.final && prev.finalAt);
      });
    if (needFetch.length > 0) {
      try {
        for (const [gid, ids] of await fetchBdlGameStarterIds(needFetch)) {
          newStarterIdsByGameId.set(gid, ids);
        }
      } catch (e) {
        console.warn("[nbaLiveGamesIngest] lineups failed", e);
      }
    }
    for (const mapped of mappedBoxes) {
      if (mapped.bdlGameId == null) continue;
      const ids =
        newStarterIdsByGameId.get(mapped.bdlGameId) ??
        prevByDocId.get(nbaGameDocIdFromBdlId(mapped.bdlGameId))?.starterIds;
      mapped.liveStats = applyStarterIdsToLiveStats(mapped.liveStats, ids);
    }
  }

  for (const g of games) {
    const mappedGame = mapBdlGameToNbaGameDoc(
      g,
      preseasonIds.has(g.id) ? { seasonType: "preseason" } : undefined
    );
    if (!mappedGame) {
      skipped += 1;
      continue;
    }
    const box = findMappedBox(g, byGameId, byTeams);
    if (box && !box.liveStats.lineScore) {
      const fromGame = lineScoreFromBdlPeriodFields(g);
      if (fromGame) {
        box.liveStats = { ...box.liveStats, lineScore: fromGame };
      }
    }
    const liveStats = box
      ? normalizeLiveGameStatsDoc(box.liveStats)
      : null;

    const status = box?.phase === "final" ? "final" : mappedGame.status;
    const homeScore = box?.homeScore ?? mappedGame.homeScore ?? null;
    const awayScore = box?.awayScore ?? mappedGame.awayScore ?? null;
    const score =
      homeScore != null && awayScore != null
        ? { home: homeScore, away: awayScore }
        : mappedGame.score;
    const isFinal = status === "final";
    const docId = nbaGameDocIdFromBdlId(g.id);
    const prev = prevByDocId.get(docId);

    // onGameFinalV2 は final=true になった 1 回だけ採点する。得点者が揃うまで final を立てない
    const leaders =
      isFinal && box?.phase === "final" && liveStats
        ? leadingScorersFromBox({
            homeTeamId: box.homeAppTeamId,
            awayTeamId: box.awayAppTeamId,
            home: liveStats.box.home,
            away: liveStats.box.away,
          })
        : [];
    const waitedTooLong =
      Date.now() - mappedGame.startAtMs > FINAL_WITHOUT_LEADERS_AFTER_MS;
    const settleNow =
      isFinal &&
      (leaders.length > 0 || prev?.hasLeadingScorers === true || waitedTooLong);

    const patch: Record<string, unknown> = {
      status,
      homeScore,
      awayScore,
      score,
      final: settleNow,
      updatedAt: FieldValue.serverTimestamp(),
      liveSyncedAt: FieldValue.serverTimestamp(),
    };
    if (box) {
      patch.periodLabel = box.periodLabel;
      patch.clock = box.clock;
    }
    if (liveStats) {
      patch.liveStats = liveStats;
    }
    const newStarters = newStarterIdsByGameId.get(g.id);
    if (newStarters) patch.liveStarterIds = newStarters;

    if (prev?.final && (prev.finalAt || !isFinal)) {
      skipped += 1;
      continue;
    }
    if (box && !preseasonIds.has(g.id)) {
      disciplineGames.push({
        bdlGameId: g.id,
        date: String(g.date ?? "").slice(0, 10),
        seasonType: g.postseason ? "playoffs" : "regular",
        homeAbbr: String(g.home_team?.abbreviation ?? ""),
        awayAbbr: String(g.visitor_team?.abbreviation ?? ""),
        box,
      });
    }
    if (settleNow) {
      finalizedGameIds.add(docId);
      patch.finalAt = FieldValue.serverTimestamp();
      if (leaders.length > 0 && !prev?.hasLeadingScorers) {
        patch.leadingScorers = leaders;
      }
    } else if (isFinal) {
      console.warn(
        `[nbaLiveGamesIngest] ${docId} final but leading scorers not ready; waiting`
      );
    }

    if (!dryRun) {
      const { id: _id, startAtMs, startAtJstIso, ...rest } = mappedGame;
      const ref = db.collection("games").doc(docId);
      const next = {
        ...rest,
        startAt: Timestamp.fromMillis(startAtMs),
        startAtJst: Timestamp.fromMillis(startAtMs),
        startAtJstIso,
        ...patch,
      };
      // 初回同期、ボックス取得時、試合中・確定時は従来どおり保存する。
      if (status === "scheduled" && !box && prev && unchangedSchedule(prev.data, next)) {
        skipped += 1;
        continue;
      }
      await ref.set(next, { merge: true });
    }
    if (sampleGameIds.length < 8) sampleGameIds.push(docId);
    gamesUpdated += 1;
    if (liveStats) liveStatsWritten += 1;
  }

  for (const box of mappedBoxes) {
    if (box.bdlGameId == null) continue;
    if (games.some((g) => g.id === box.bdlGameId)) continue;
    const liveStats = normalizeLiveGameStatsDoc(box.liveStats);
    if (!liveStats) continue;
    const docId = nbaGameDocIdFromBdlId(box.bdlGameId);
    const isFinalBox = box.phase === "final";
    const prevBox = prevByDocId.get(docId);
    if (prevBox?.final && (prevBox.finalAt || !isFinalBox)) {
      skipped += 1;
      continue;
    }
    if (!dryRun) {
      const ref = db.collection("games").doc(docId);
      const patchBox: Record<string, unknown> = {
        status: isFinalBox ? "final" : "live",
        final: isFinalBox,
        homeScore: box.homeScore,
        awayScore: box.awayScore,
        score: { home: box.homeScore, away: box.awayScore },
        homeTeamId: box.homeAppTeamId,
        awayTeamId: box.awayAppTeamId,
        periodLabel: box.periodLabel,
        clock: box.clock,
        liveStats,
        league: "nba",
        source: "bdl",
        bdlGameId: box.bdlGameId,
        updatedAt: FieldValue.serverTimestamp(),
        liveSyncedAt: FieldValue.serverTimestamp(),
      };
      const newBoxStarters = newStarterIdsByGameId.get(box.bdlGameId);
      if (newBoxStarters) patchBox.liveStarterIds = newBoxStarters;
      if (isFinalBox) {
        finalizedGameIds.add(docId);
        patchBox.finalAt = FieldValue.serverTimestamp();
        if (!prevBox?.hasLeadingScorers) {
          const leaders = leadingScorersFromBox({
            homeTeamId: box.homeAppTeamId,
            awayTeamId: box.awayAppTeamId,
            home: liveStats.box.home,
            away: liveStats.box.away,
          });
          if (leaders.length > 0) patchBox.leadingScorers = leaders;
        }
      }
      await ref.set(patchBox, { merge: true });
    }
    gamesUpdated += 1;
    liveStatsWritten += 1;
    if (sampleGameIds.length < 8) sampleGameIds.push(docId);
  }

  let disciplineAlerts = { gamesChecked: 0, alertsCreated: 0 };
  if (!dryRun && Math.floor(Date.now() / 60_000) % DISCIPLINE_CHECK_EVERY_MIN === 0) {
    try {
      disciplineAlerts = await detectLiveDisciplineAlerts(db, disciplineGames);
    } catch (e) {
      console.error("[nbaLiveGamesIngest] discipline alerts failed", e);
    }
  }

  return {
    ok: true,
    dates,
    disciplineAlerts,
    gamesFetched: games.length,
    gamesUpdated: dryRun ? 0 : gamesUpdated,
    gamesFinalized: dryRun ? 0 : finalizedGameIds.size,
    liveStatsWritten: dryRun ? 0 : liveStatsWritten,
    skipped,
    dryRun,
    sampleGameIds,
  };
}
