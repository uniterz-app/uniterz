/**
 * イベントランキング専用。通常の連勝は触らず、イベント内だけで 0 から数え直す。
 * 予想しなかった試合では連勝を切らない（通常の Pick Up と同じ）。
 */

export type EventLocalStreakPost = {
  uid: string;
  gameId: string;
  isWin: boolean;
  points: number;
  streakBonus: number;
  upsetPoints: number;
  goalScorerHit: boolean;
  countedForPickup: boolean;
  countedForRanking: boolean;
};

export type EventLocalStreakAgg = {
  posts: number;
  wins: number;
  totalPoints: number;
  totalUpset: number;
  totalGoalScorerHits: number;
};

export function calcEventStreakBonus(activeWinStreak: number): number {
  if (!Number.isFinite(activeWinStreak) || activeWinStreak < 3) return 0;
  if (activeWinStreak >= 7) return 3;
  if (activeWinStreak >= 5) return 2;
  return 1;
}

export function eventLocalPoints(
  points: number,
  storedStreakBonus: number,
  eventStreakAfterGame: number
): number {
  const base = Number.isFinite(points) ? points : 0;
  const stored = Number.isFinite(storedStreakBonus) ? storedStreakBonus : 0;
  return base - stored + calcEventStreakBonus(eventStreakAfterGame);
}

function emptyAgg(): EventLocalStreakAgg {
  return {
    posts: 0,
    wins: 0,
    totalPoints: 0,
    totalUpset: 0,
    totalGoalScorerHits: 0,
  };
}

/**
 * games はイベント内の確定順（finalAt → start → id）。
 * division standard は pickup 投稿だけ、open はランキング対象の全投稿。
 */
export function aggregateEventLocalStreakPoints(opts: {
  gameIdsInOrder: readonly string[];
  posts: readonly EventLocalStreakPost[];
  division: "standard" | "open";
}): Map<string, EventLocalStreakAgg> {
  const postsByGame = new Map<string, EventLocalStreakPost[]>();
  for (const post of opts.posts) {
    if (!post.uid || !post.gameId) continue;
    if (!post.countedForRanking) continue;
    if (opts.division === "standard" && !post.countedForPickup) continue;
    const list = postsByGame.get(post.gameId) ?? [];
    list.push(post);
    postsByGame.set(post.gameId, list);
  }

  const streakByUid = new Map<string, number>();
  const aggByUid = new Map<string, EventLocalStreakAgg>();

  for (const gameId of opts.gameIdsInOrder) {
    const gamePosts = postsByGame.get(gameId) ?? [];
    const seen = new Set<string>();
    for (const post of gamePosts) {
      if (seen.has(post.uid)) continue;
      seen.add(post.uid);
      const prev = streakByUid.get(post.uid) ?? 0;
      const nextStreak = post.isWin ? prev + 1 : 0;
      streakByUid.set(post.uid, nextStreak);
      const agg = aggByUid.get(post.uid) ?? emptyAgg();
      agg.posts += 1;
      agg.wins += post.isWin ? 1 : 0;
      agg.totalPoints += eventLocalPoints(
        post.points,
        post.streakBonus,
        nextStreak
      );
      agg.totalUpset += Number.isFinite(post.upsetPoints) ? post.upsetPoints : 0;
      agg.totalGoalScorerHits += post.goalScorerHit ? 1 : 0;
      aggByUid.set(post.uid, agg);
    }
  }

  return aggByUid;
}
