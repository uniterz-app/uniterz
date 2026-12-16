/**
 * クイズ用: 候補選手のキャリアを読んで
 * 移籍パス／得点推移／同チーム出場キーを自動生成。
 * 公開 API（Firestore のみ）を並列取得。BDL なし。
 *
 * Native 本番は `fetchNbaQuizCareerKitSnapshot`（1 GET）を使う。
 * ここは audit スクリプト用のフォールバック。
 */
import { fetchPlayerCareerSeasons } from "@/lib/nba/playerDetail/fetchPlayerCareerSeasonsClient";
import type { NbaPlayerStatLeaderRow } from "@/lib/predict/nbaPlayerStatLeadersMocks";
import { buildNbaQuizCareerKitFromCareers } from "./buildNbaQuizCareerKitFromCareers";
import {
  EMPTY_NBA_QUIZ_CAREER_KIT,
  type NbaQuizCareerKit,
} from "./nbaQuizCareerKit";
import {
  NBA_QUIZ_CAREER_PATH_CANDIDATES,
  type NbaQuizCareerPathItem,
} from "./nbaQuizCareerPaths";

const CONCURRENCY = 8;
/** 1 挑戦で読む上限（転送・待ち時間）。移籍組を厚くするため少し多め */
const MAX_CANDIDATES = 72;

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
      const item = items[idx]!;
      try {
        const r = await fn(item);
        if (r) out.push(r);
      } catch {
        // 1 人失敗しても続行
      }
    }
  }
  const n = Math.min(concurrency, Math.max(1, items.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
  return out;
}

/**
 * 移籍パス／推移／チームメイト用の候補 ID。
 * 移籍が多い選手 ID を先に入れ、リーダー上位を足す。
 */
export function nbaQuizCareerCandidateIds(
  playerLeaders: Partial<Record<string, readonly NbaPlayerStatLeaderRow[]>>,
  extraPlayerIds?: readonly string[] | null
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  const push = (raw: string) => {
    const id = String(raw ?? "").trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };

  for (const item of NBA_QUIZ_CAREER_PATH_CANDIDATES) {
    for (const id of item.playerIds) push(id);
  }
  for (const id of extraPlayerIds ?? []) push(id);

  for (const metric of ["pts", "reb", "ast", "stl", "blk", "fg3m"] as const) {
    for (const row of playerLeaders[metric] ?? []) {
      push(String(row.playerId ?? ""));
      if (ids.length >= MAX_CANDIDATES) return ids;
    }
  }
  return ids;
}

/** @deprecated 互換: paths だけ欲しいとき用 */
export async function fetchNbaQuizCareerPaths(options: {
  apiBaseUrl?: string | null;
  playerIds: readonly string[];
  signal?: AbortSignal;
}): Promise<NbaQuizCareerPathItem[]> {
  const kit = await fetchNbaQuizCareerKit(options);
  return [...kit.paths];
}

function resolvePlayerName(
  playerId: string,
  apiName: string | null | undefined,
  nameByPlayerId?: ReadonlyMap<string, string> | null
): string {
  const fromMap = nameByPlayerId?.get(playerId)?.trim();
  if (fromMap) return fromMap;
  const fromApi = String(apiName ?? "").trim();
  if (fromApi) return fromApi;
  return "";
}

/** audit 用。本番 Native は `fetchNbaQuizCareerKitSnapshot`。 */
export async function fetchNbaQuizCareerKit(options: {
  apiBaseUrl?: string | null;
  playerIds: readonly string[];
  /** リーダー／ロスター由来。キャリア doc に名前が無いとき用 */
  nameByPlayerId?: ReadonlyMap<string, string> | null;
  signal?: AbortSignal;
}): Promise<NbaQuizCareerKit> {
  const ids = [
    ...new Set(options.playerIds.map((id) => String(id).trim()).filter(Boolean)),
  ];
  if (ids.length === 0) return EMPTY_NBA_QUIZ_CAREER_KIT;

  const rows = await mapPool(ids, CONCURRENCY, async (playerId) => {
    const data = await fetchPlayerCareerSeasons({
      playerId,
      apiBaseUrl: options.apiBaseUrl,
      signal: options.signal,
    });
    const playerName = resolvePlayerName(
      playerId,
      data.playerName,
      options.nameByPlayerId
    );
    if (!playerName) return null;
    return {
      playerId,
      playerName,
      regular: data.careerSeasons.regular,
    };
  });

  return buildNbaQuizCareerKitFromCareers(rows);
}
