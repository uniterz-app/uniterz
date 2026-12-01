"use client";

import { useEffect, useState } from "react";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { fetchNbaCupBracket } from "./fetchNbaCupBracketClient";
import { nbaCupBracketSnapshotCache } from "./nbaCupBracketSnapshotCache";
import { nbaSnapshotCacheKey } from "@/lib/nba/snapshotFetchCache";
import {
  cupBracketHasContent,
  EMPTY_NBA_CUP_BRACKET,
  type NbaCupBracketBoard,
} from "./nbaCupBracketTypes";

export type UseNbaCupBracketOptions = {
  apiBaseUrl?: string | null;
  season?: string;
};

export function useNbaCupBracket(options: UseNbaCupBracketOptions = {}): {
  board: NbaCupBracketBoard;
  asOfLabel: string;
  loading: boolean;
  error: string | null;
} {
  const [board, setBoard] = useState<NbaCupBracketBoard>(EMPTY_NBA_CUP_BRACKET);
  const [asOfLabel, setAsOfLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    const season = options.season?.trim() || CURRENT_NBA_SEASON_KEY;
    const key = nbaSnapshotCacheKey(options.apiBaseUrl, season);
    let cached = nbaCupBracketSnapshotCache.peek(key);
    // 空ボードのキャッシュだけ捨てる（投影済み QF は残す）
    if (cached && !cupBracketHasContent(cached.board)) {
      nbaCupBracketSnapshotCache.invalidate(key);
      cached = null;
    }
    if (cached) {
      setBoard(cached.board);
      setAsOfLabel(cached.asOfLabel);
      setLoading(false);
    } else {
      setLoading(true);
      setBoard(EMPTY_NBA_CUP_BRACKET);
      setAsOfLabel("");
    }

    void nbaCupBracketSnapshotCache
      .load(key, () =>
        fetchNbaCupBracket({
          apiBaseUrl: options.apiBaseUrl,
          season,
        })
      )
      .then((data) => {
        if (cancelled) return;
        setBoard(data.board);
        setAsOfLabel(data.asOfLabel);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "cup bracket load failed");
        if (!cached) setBoard(EMPTY_NBA_CUP_BRACKET);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [options.apiBaseUrl, options.season]);

  return { board, asOfLabel, loading, error };
}
