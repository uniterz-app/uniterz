/**
 * プロフィールの進行中予想。試合日は Result Drop と同じ。
 */
import { useEffect, useState } from "react";
import { withTimeout } from "../../../../../lib/async/withTimeout";
import { peekLatestNbaSlateDateKey } from "../../../../../lib/games/latestNbaSlate";
import { useLatestNbaSlateDateKey } from "../../../../../lib/games/useLatestNbaSlateDateKey";
import type { PostWithMillis } from "../../../../../lib/result/result-page-data";
import { fetchLiveLockedPostsNative } from "../../lib/myPostsApiNative";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";

type CacheEntry = {
  posts: PostWithMillis[];
  resolved: boolean;
  fetchedAtMs?: number;
  promise?: Promise<PostWithMillis[]>;
};

const cache = new Map<string, CacheEntry>();
const TIMEOUT_MS = 15_000;
const TTL_MS = 60_000;

function isFresh(entry: CacheEntry | undefined): boolean {
  return (
    entry?.resolved === true &&
    entry.fetchedAtMs != null &&
    Date.now() - entry.fetchedAtMs < TTL_MS
  );
}

function cacheKey(uid: string, dateKey: string): string {
  return `${dateKey}:${uid}`;
}

async function loadOnce(uid: string, slate: string, key: string): Promise<PostWithMillis[]> {
  const cached = cache.get(key);
  if (isFresh(cached)) return cached!.posts;
  if (cached?.promise) return cached.promise;
  const promise = withTimeout(
    fetchLiveLockedPostsNative({ slate, uid }),
    TIMEOUT_MS,
    "live-locked-timeout"
  )
    .then((posts) => {
      cache.set(key, { posts, resolved: true, fetchedAtMs: Date.now() });
      return posts;
    })
    .catch((err) => {
      const prev = cache.get(key);
      if (prev?.resolved) cache.set(key, { ...prev, promise: undefined });
      else cache.delete(key);
      throw err;
    });
  cache.set(key, { posts: cached?.posts ?? [], resolved: cached?.resolved === true, promise });
  return promise;
}

export function useNativeProfileLivePicks(uid: string | null | undefined, enabled = true) {
  const dateKey = useLatestNbaSlateDateKey(getUniterzApiBaseUrl());
  const safeUid = typeof uid === "string" ? uid.trim() : "";
  const requestKey = enabled && safeUid ? cacheKey(safeUid, dateKey) : null;
  const [posts, setPosts] = useState<PostWithMillis[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!requestKey || !safeUid) {
      setPosts([]);
      setLoading(false);
      return;
    }
    const key = requestKey;
    const hit = cache.get(key);
    if (isFresh(hit)) {
      setPosts(hit!.posts);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(hit?.posts?.length ? false : true);
    if (hit?.posts?.length) setPosts(hit.posts);
    void loadOnce(safeUid, dateKey, key)
      .then((list) => {
        if (alive) {
          setPosts(list);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!alive) return;
        setPosts(cache.get(key)?.posts ?? []);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [dateKey, requestKey, safeUid]);

  return { posts, loading, slateDateKey: dateKey || peekLatestNbaSlateDateKey(getUniterzApiBaseUrl()) };
}
