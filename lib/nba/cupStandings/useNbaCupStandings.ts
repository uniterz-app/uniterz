"use client";

import { useEffect, useState } from "react";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { fetchNbaCupStandings } from "./fetchNbaCupStandingsClient";
import { nbaCupStandingsSnapshotCache } from "./nbaCupStandingsSnapshotCache";
import { nbaSnapshotCacheKey } from "@/lib/nba/snapshotFetchCache";
import {
  EMPTY_NBA_CUP_STANDINGS,
  type NbaCupStandingsBoard,
} from "./nbaCupStandingsTypes";

export type UseNbaCupStandingsOptions = {
  apiBaseUrl?: string | null;
  season?: string;
};

export function useNbaCupStandings(options: UseNbaCupStandingsOptions = {}): {
  board: NbaCupStandingsBoard;
  asOfLabel: string;
  loading: boolean;
  error: string | null;
} {
  const [board, setBoard] = useState<NbaCupStandingsBoard>(EMPTY_NBA_CUP_STANDINGS);
  const [asOfLabel, setAsOfLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    const season = options.season?.trim() || CURRENT_NBA_SEASON_KEY;
    const key = nbaSnapshotCacheKey(options.apiBaseUrl, season);
    let cached = nbaCupStandingsSnapshotCache.peek(key);
    // 未消化の scheduled が残っているキャッシュは試合終了後に古いままになるので捨てる
    if (
      cached &&
      cached.board.groups.some((g) =>
        g.matrix.cells.some((row) =>
          row.some((c) => c.kind === "scheduled")
        )
      )
    ) {
      nbaCupStandingsSnapshotCache.invalidate(key);
      cached = null;
    }
    if (cached) {
      setBoard(cached.board);
      setAsOfLabel(cached.asOfLabel);
      setLoading(false);
    } else {
      setLoading(true);
      setBoard(EMPTY_NBA_CUP_STANDINGS);
      setAsOfLabel("");
    }

    void nbaCupStandingsSnapshotCache
      .load(key, () =>
        fetchNbaCupStandings({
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
        setError(e instanceof Error ? e.message : "cup standings load failed");
        if (!cached) setBoard(EMPTY_NBA_CUP_STANDINGS);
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
