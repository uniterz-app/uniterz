/**
 * Web `lib/profile/profileSettledTodayPosts.ts` 相当（Native Firestore）。
 */
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from "firebase/firestore";
import { enrichSettledPostsFromGames } from "../../../../../lib/profile/enrichSettledPostsFromGames";
import {
  filterSettledRowsForScope,
  isSettledPostInSlate,
} from "../../../../../lib/profile/profileSettledTodayPosts";
import { nbaSlateDayRange } from "../../../../../lib/games/latestNbaSlate";
import type { SettledPostRow } from "../../../../../lib/profile/profileStreakPostsCompute";
import type { ProfileStatsStreakContext } from "../../../../../lib/profile/profileStreakScope";
import { sortResultPostsForDisplay } from "../../../../../lib/result/resultPostDaySort";
import type { PostWithMillis as LibPostWithMillis } from "../../../../../lib/result/result-page-data";
import { db } from "../../lib/firebase";
import { fetchSettledTodayPostsNative } from "../../lib/myPostsApiNative";
import {
  mapDocToPostWithMillis,
  type PostWithMillis,
} from "../results/nativeResultModel";

const SLATE_FETCH_LIMIT = 48;

function settledRowFromPost(post: PostWithMillis): SettledPostRow | null {
  const raw = post as PostWithMillis & Record<string, unknown>;
  const settledAtMs = post.settledAtMillis;
  const isWin = (post.stats as { isWin?: unknown } | undefined)?.isWin;
  if (typeof settledAtMs !== "number" || !Number.isFinite(settledAtMs)) {
    return null;
  }
  if (typeof isWin !== "boolean") return null;
  return {
    postId: post.id,
    gameId: typeof post.gameId === "string" ? post.gameId : null,
    settledAtMs,
    isWin,
    league: post.league as string | null | undefined,
    seasonPhase: raw.seasonPhase,
    wcStage: raw.wcStage,
  };
}

function sortSettledTodayPosts(posts: PostWithMillis[]): PostWithMillis[] {
  return sortResultPostsForDisplay(
    posts as unknown as LibPostWithMillis[]
  ) as unknown as PostWithMillis[];
}

/**
 * 最新の NBA 試合日（米国東部の暦日）に始まった試合の確定投稿を、プロフィールのリーグ／WC スコープで絞り込み。
 */
export async function loadProfileSettledTodayResultPostsNative(
  uid: string,
  ctx: ProfileStatsStreakContext,
  slateDateKey: string
): Promise<PostWithMillis[]> {
  const safeUid = uid.trim();
  if (!safeUid) return [];
  const wcStage = typeof ctx.wcStage === "string" ? ctx.wcStage : undefined;
  return fetchSettledTodayPostsNative({
    slate: slateDateKey,
    uid: safeUid,
    wcStage,
  }) as Promise<PostWithMillis[]>;
}
