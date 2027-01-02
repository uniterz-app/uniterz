/**
 * Games ページ用の共通試合窓ローダー（Admin SDK）。
 * 全ユーザー同一レスポンス → API + CDN で共有する。
 */

import type { Firestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import { normalizeLeague, type League } from "@/lib/leagues";
import { GAME_SCHEDULE_SEASON } from "@/lib/games/gameScheduleSeason";
import {
  GAMES_WINDOW_PLUS_MINUS_DEFAULT,
  GAMES_WINDOW_QUERY_LIMIT,
} from "@/lib/games/gamesWindowConstants";
import {
  getPlusMinusDaysRangeInTimeZone,
  parseDateKeyInTimeZone,
  toDateKeyInTimeZone,
} from "@/lib/time/zonedTime";
import { serializeGameDoc } from "@/lib/games/gameDocJson";
import { planGamesWindowLiveRefresh } from "@/lib/games/gamesWindowLiveRefresh";
import { mergePlayoffSeriesPeersForWindowGamesAdmin } from "@/lib/games/server/playoffSeriesPeersAdmin";

export {
  GAMES_WINDOW_PLUS_MINUS_DEFAULT,
  GAMES_WINDOW_QUERY_LIMIT,
} from "@/lib/games/gamesWindowConstants";

/**
 * 公開・認証なしの共有レスポンスに載せない。
 * Pro Insight は `/api/nba/matchup-insight`（Pro ゲート）経由のみ。
 */
const GAMES_WINDOW_OMIT_FIELDS = [
  "proInsightNarrative",
  "proInsightFacts",
  "proBrief",
  "predictorUids",
  // 通知処理の内部状態
  "pushPregame",
] as const;

/**
 * NBA の窓クエリで Firestore から受け取る項目。
 * liveStats（約 6KB）・pointsSummary（約 11KB、n だけ取る）・pointsDistribution・predictorUids は
 * 一覧で使わないのに 1 件の 9 割を占め、読むたびにインターネット転送量として課金される。
 * 一覧のカードで新しい games 項目を使うときはここに足す（足さないとレスポンスに載らない）。
 */
export const NBA_GAMES_WINDOW_FIELDS = [
  "league",
  "season",
  "seasonPhase",
  "source",
  "bdlGameId",
  "bdlSeasonYear",
  "startAt",
  "startAtJst",
  "startAtJstIso",
  "status",
  "final",
  "finalAt",
  "finalMeta",
  "liveMeta",
  "postponed",
  "periodLabel",
  "clock",
  "score",
  "homeScore",
  "awayScore",
  "home",
  "away",
  "homeTeamId",
  "awayTeamId",
  "homeTeamName",
  "awayTeamName",
  "venue",
  "roundLabel",
  "playoffRound",
  "istStage",
  "pickupWeekKey",
  "countsForRanking",
  "upsetMeta",
  "leadingScorers",
  "liveStarterIds",
  "market",
  "marketBias",
  "marketPickCounts",
  "marginPickCounts",
  "topScorerMarket",
  "predictorCount",
  "pointsSummary.n",
  "injuryReport",
  "injuryReportSyncedAt",
  "liveSyncedAt",
  "pushNotifiedFinalAt",
  "pushNotifiedDeadline10At",
  "pushNotifiedDeadline30At",
  "pushNotifiedDeadline60At",
  "resultComputedAt",
  "resultComputedAtV2",
  "ingestedAt",
  "updatedAt",
] as const;

/** 一覧が使うのは参加人数 n だけ（上位 50 人などは結果詳細が games を直接読む） */
function slimWindowRow(data: Record<string, unknown>): void {
  for (const key of GAMES_WINDOW_OMIT_FIELDS) delete data[key];
  const summary = data.pointsSummary;
  if (summary && typeof summary === "object") {
    const n = (summary as { n?: unknown }).n;
    data.pointsSummary = typeof n === "number" ? { n } : {};
  }
}

function isLiveGameRow(raw: Record<string, unknown>): boolean {
  if (raw.final === true || raw.final === 1) return false;
  const t = String(raw.status ?? "").toLowerCase();
  return t === "live" || t === "inprogress";
}

export type GamesWindowLoadParams = {
  league: League;
  timeZone: string;
  /** YYYY-MM-DD。from/to 未指定時に必須 */
  anchorDateKey?: string;
  plusMinus?: number;
  /** 半開区間 [from, to) — 端延長用 */
  fromDateKey?: string;
  toDateKey?: string;
  season?: string;
  limit?: number;
  /** false のときシリーズ peer を取らない（存在チェック用） */
  includePeers?: boolean;
};

export type GamesWindowPayload = {
  ok: true;
  league: League;
  season: string;
  timeZone: string;
  anchorDateKey: string | null;
  plusMinus: number | null;
  range: { startKey: string; endKey: string };
  rows: Record<string, unknown>[];
  peerRows: Record<string, unknown>[];
  hasLive: boolean;
};

export async function loadGamesWindow(
  db: Firestore,
  params: GamesWindowLoadParams
): Promise<GamesWindowPayload> {
  const league = normalizeLeague(params.league);
  const timeZone = params.timeZone || "Asia/Tokyo";
  const season = params.season ?? GAME_SCHEDULE_SEASON;
  const limitN = params.limit ?? GAMES_WINDOW_QUERY_LIMIT;

  let start: Date;
  let end: Date;
  let startKey: string;
  let endKey: string;
  let anchorDateKey: string | null = params.anchorDateKey ?? null;
  let plusMinus: number | null = null;

  if (params.fromDateKey && params.toDateKey) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(params.fromDateKey) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(params.toDateKey)
    ) {
      throw new Error("invalid_range");
    }
    if (params.fromDateKey >= params.toDateKey) {
      throw new Error("invalid_range");
    }
    const s = parseDateKeyInTimeZone(params.fromDateKey, timeZone);
    const e = parseDateKeyInTimeZone(params.toDateKey, timeZone);
    if (!s || !e) throw new Error("invalid_range");
    start = s;
    end = e;
    startKey = params.fromDateKey;
    endKey = params.toDateKey;
  } else {
    const anchorKey = params.anchorDateKey ?? "";
    const anchor = parseDateKeyInTimeZone(anchorKey, timeZone);
    if (!anchor) throw new Error("invalid_anchor");
    plusMinus = params.plusMinus ?? GAMES_WINDOW_PLUS_MINUS_DEFAULT;
    const range = getPlusMinusDaysRangeInTimeZone(
      anchor,
      timeZone,
      plusMinus
    );
    start = range.start;
    end = range.end;
    startKey = toDateKeyInTimeZone(start, timeZone);
    endKey = toDateKeyInTimeZone(end, timeZone);
    anchorDateKey = anchorKey;
  }

  const windowQuery = db
    .collection("games")
    .where("league", "==", league)
    .where("season", "==", season)
    .where("startAtJst", ">=", Timestamp.fromDate(start))
    .where("startAtJst", "<", Timestamp.fromDate(end))
    .orderBy("startAtJst", "asc")
    .limit(limitN);
  const snap = await (league === "nba"
    ? windowQuery.select(...NBA_GAMES_WINDOW_FIELDS)
    : windowQuery
  ).get();

  const windowRows = snap.docs.map((d) => {
    const data = { ...(d.data() as Record<string, unknown>) };
    slimWindowRow(data);
    return { id: d.id, ...data };
  });

  const peerRaw =
    params.includePeers === false
      ? windowRows
      : await mergePlayoffSeriesPeersForWindowGamesAdmin(
          db,
          windowRows,
          league === "nba" ? NBA_GAMES_WINDOW_FIELDS : undefined
        );

  const rows = windowRows.map((r) =>
    serializeGameDoc(String(r.id), r as Record<string, unknown>)
  );
  // 追加 peer が無ければ空。クライアントは空のとき rows にフォールバックする
  const peerRows =
    peerRaw.length === windowRows.length
      ? []
      : peerRaw.map((r) => {
          const data = { ...(r as Record<string, unknown>) };
          slimWindowRow(data);
          return serializeGameDoc(String(r.id ?? ""), data);
        });

  const hasLive =
    windowRows.some((r) => isLiveGameRow(r as Record<string, unknown>)) ||
    planGamesWindowLiveRefresh(windowRows, Date.now()).active;

  return {
    ok: true,
    league,
    season,
    timeZone,
    anchorDateKey,
    plusMinus,
    range: { startKey, endKey },
    rows,
    peerRows,
    hasLive,
  };
}

/** ライブ中: 予想比率（market）の鮮度。スコア本体は live-cards 側 */
const GAMES_WINDOW_CDN_LIVE_S_MAXAGE = 60;
const GAMES_WINDOW_CDN_LIVE_SWR = 300;
/** 非ライブ: 日程は ingest までほぼ変わらないので長め */
const GAMES_WINDOW_CDN_IDLE_S_MAXAGE = 300;
const GAMES_WINDOW_CDN_IDLE_SWR = 3600;

/**
 * CDN / オリジン共有キャッシュ用 Cache-Control。
 * ライブのスコアは `/api/games/live-cards` が足す。非ライブは窓を長く持つ。
 */
export function gamesWindowCacheControl(hasLive: boolean): string {
  if (hasLive) {
    return `public, s-maxage=${GAMES_WINDOW_CDN_LIVE_S_MAXAGE}, stale-while-revalidate=${GAMES_WINDOW_CDN_LIVE_SWR}`;
  }
  return `public, s-maxage=${GAMES_WINDOW_CDN_IDLE_S_MAXAGE}, stale-while-revalidate=${GAMES_WINDOW_CDN_IDLE_SWR}`;
}
