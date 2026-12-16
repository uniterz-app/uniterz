/**
 * クイズ用: 候補選手のキャリアを読んで
 * 移籍パス／得点推移／同チーム出場キーを自動生成。
 * 公開 API（Firestore のみ）を並列取得。BDL なし。
 */
import { fetchPlayerCareerSeasons } from "@/lib/nba/playerDetail/fetchPlayerCareerSeasonsClient";
import type { NbaPlayerStatLeaderRow } from "@/lib/predict/nbaPlayerStatLeadersMocks";
import {
  EMPTY_NBA_QUIZ_CAREER_KIT,
  type NbaQuizCareerKit,
  type NbaQuizCareerMembership,
  type NbaQuizCareerTrail,
} from "./nbaQuizCareerKit";
import {
  NBA_QUIZ_CAREER_PATH_CANDIDATES,
  type NbaQuizCareerPathItem,
} from "./nbaQuizCareerPaths";
import { nbaQuizCareerPathFromSeasons } from "./nbaQuizCareerPathFromSeasons";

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

type CareerBundle = {
  path: NbaQuizCareerPathItem | null;
  trail: NbaQuizCareerTrail | null;
  membership: NbaQuizCareerMembership | null;
};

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

  const bundles = await mapPool(ids, CONCURRENCY, async (playerId) => {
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
    // 名前が無い選手はパス／推移／チームメイトに使わない（Player 9 表示を避ける）
    if (!playerName) return null;
    const regular = data.careerSeasons.regular;

    const path = nbaQuizCareerPathFromSeasons({
      playerId,
      playerName,
      regular,
    });

    let trail: NbaQuizCareerTrail | null = null;
    const withGames = regular
      .filter((r) => r.games >= 15 && Number.isFinite(r.pts))
      .sort((a, b) => a.seasonStart - b.seasonStart);
    const last5 = withGames.slice(-5);
    // 3 季あれば推移クイズに使える（normal 側の下限と揃える）
    if (last5.length >= 3) {
      trail = {
        playerId,
        name: playerName,
        pts: last5.map((r) => ({
          seasonStart: r.seasonStart,
          value: r.pts,
        })),
      };
    }

    const keySet = new Set<string>();
    for (const r of regular) {
      const tid = String(r.teamId ?? "").trim();
      if (!tid || !Number.isFinite(r.seasonStart)) continue;
      if (r.games < 5) continue;
      keySet.add(`${r.seasonStart}:${tid}`);
    }
    const membership: NbaQuizCareerMembership | null =
      keySet.size > 0
        ? { playerId, name: playerName, keys: [...keySet] }
        : null;

    const out: CareerBundle = { path, trail, membership };
    return out;
  });

  const pathSeen = new Set<string>();
  const paths: NbaQuizCareerPathItem[] = [];
  const trails: NbaQuizCareerTrail[] = [];
  const memberships: NbaQuizCareerMembership[] = [];

  for (const b of bundles) {
    if (b.path) {
      const key = `${b.path.path}::${b.path.playerIds?.[0] ?? b.path.id}`;
      if (!pathSeen.has(key)) {
        pathSeen.add(key);
        paths.push(b.path);
      }
    }
    if (b.trail) trails.push(b.trail);
    if (b.membership) memberships.push(b.membership);
  }

  return { paths, trails, memberships };
}
