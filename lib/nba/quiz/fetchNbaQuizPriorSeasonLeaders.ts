/**
 * クイズ用: 過去シーズンの選手リーダー（得点王など）。
 * 公開 `/api/nba/league-player-stats?season=` のみ。CDN あり・BDL なし。
 */
import { fetchPlayerStatLeaders } from "@/lib/nba/playerStatLeaders/fetchPlayerStatLeadersClient";
import {
  CURRENT_NBA_SEASON_KEY,
  nbaLeagueStatsSeasonKeys,
} from "@/lib/rankings/nbaSeason";
import type { NbaPlayerStatLeaderRow } from "@/lib/predict/nbaPlayerStatLeadersMocks";

/** 過去季クイズで使う指標 */
export const NBA_QUIZ_PRIOR_METRICS = [
  "pts",
  "reb",
  "ast",
  "fg3m",
  "stl",
  "blk",
] as const;

export type NbaQuizPriorMetricId = (typeof NBA_QUIZ_PRIOR_METRICS)[number];

export type NbaQuizPriorSeasonBoard = Partial<
  Record<NbaQuizPriorMetricId, readonly NbaPlayerStatLeaderRow[]>
>;

export type NbaQuizPriorSeasonLeaders = Record<string, NbaQuizPriorSeasonBoard>;

const CONCURRENCY = 3;

async function mapPool<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T) => Promise<R | null>
): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i;
      i += 1;
      try {
        const r = await fn(items[idx]!);
        if (r) out.push(r);
      } catch {
        // 1 季失敗しても続行
      }
    }
  }
  const n = Math.min(concurrency, Math.max(1, items.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
  return out;
}

/** 今季を除く過去季キー（新しい順） */
export function nbaQuizPriorSeasonKeys(
  fromSeasonKey: string = CURRENT_NBA_SEASON_KEY
): string[] {
  return nbaLeagueStatsSeasonKeys(fromSeasonKey).filter(
    (s) => s !== fromSeasonKey
  );
}

export async function fetchNbaQuizPriorSeasonLeaders(options: {
  apiBaseUrl?: string | null;
  /** 省略時は 2020-21〜前季 */
  seasonKeys?: readonly string[];
  signal?: AbortSignal;
}): Promise<NbaQuizPriorSeasonLeaders> {
  const keys = options.seasonKeys ?? nbaQuizPriorSeasonKeys();
  if (keys.length === 0) return {};

  const rows = await mapPool(keys, CONCURRENCY, async (season) => {
    const data = await fetchPlayerStatLeaders({
      apiBaseUrl: options.apiBaseUrl,
      season,
      signal: options.signal,
    });
    const board: NbaQuizPriorSeasonBoard = {};
    for (const id of NBA_QUIZ_PRIOR_METRICS) {
      const list = data.bundle.season[id];
      if (list && list.length >= 4) board[id] = list;
    }
    if (Object.keys(board).length === 0) return null;
    return { season, board };
  });

  const out: NbaQuizPriorSeasonLeaders = {};
  for (const r of rows) out[r.season] = r.board;
  return out;
}
