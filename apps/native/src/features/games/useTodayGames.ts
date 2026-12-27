import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveGameStatus } from "@uniterz/shared";
import {
  TIMEZONE_JST,
  getDayRangeInTimeZone,
  getPlusMinusDaysRangeInTimeZone,
  parseDateKeyInTimeZone,
  toDateKeyInTimeZone,
} from "../../../../../lib/time/zonedTime";
import { fetchGamesWindowShared } from "../../../../../lib/games/fetchGamesWindowShared";
import { GAME_SCHEDULE_SEASON } from "../../../../../lib/games/gameScheduleSeason";
import { GAMES_WINDOW_PLUS_MINUS_DEFAULT } from "../../../../../lib/games/gamesWindowConstants";
import { snapGamesWindowAnchorKey } from "../../../../../lib/games/gamesWindowRange";
import {
  GAMES_WINDOW_LIVE_REFRESH_MS,
  liveScoreRefreshGameIds,
  planGamesWindowLiveRefresh,
} from "../../../../../lib/games/gamesWindowLiveRefresh";
import { fetchLiveGameCardPatches } from "../../../../../lib/games/fetchLiveGameCardPatches";
import { applyLiveGameCardPatches } from "../../../../../lib/games/liveGameCardPatch";
import { useScreenActiveNative } from "../../hooks/useScreenActiveNative";
import {
  buildGamesWindowRowsCacheKey,
  findCoveringGamesWindowRows,
  readGamesWindowRowsCache,
  writeGamesWindowRowsCache,
} from "../../../../../lib/games/gamesWindowRowsMemoryCache";
import { toDateOrNull } from "../../../../../lib/games/transform";
import { scheduleNearbyGameIds } from "../../../../../lib/games/scheduleNearbyGameIds";
import { sortGamesByKickoffAsc } from "../../../../../lib/games/sortGamesByKickoff";
import {
  nbaGamesDefaultDateKey,
} from "../../../../../lib/games/nbaOpeningNightPreviewGames";
import { getUniterzApiBaseUrl } from "./submitPredictionApi";

export type SupportedLeague = "nba" | "bj" | "j1" | "pl" | "wc";

/** Web `useGameDays` 相当: アンカー±5日（計11暦日）。窓外の日を選んだらその日を基準に取り直す */
const GAME_DAYS_PLUS_MINUS = GAMES_WINDOW_PLUS_MINUS_DEFAULT;

/** メモリ上の窓が selectedDateKey を覆うか（end は半開区間） */
function windowBoundsCoverDateKey(
  bounds: { startKey: string; endKey: string },
  selectedDateKey: string
): boolean {
  return (
    !!bounds.startKey &&
    !!bounds.endKey &&
    selectedDateKey >= bounds.startKey &&
    selectedDateKey < bounds.endKey
  );
}

export type NativeGameRow = {
  id: string;
  [key: string]: unknown;
};

function filterGamesForDay(rows: NativeGameRow[], day: Date, timeZone: string): NativeGameRow[] {
  const { start, end } = getDayRangeInTimeZone(day, timeZone);
  const startTs = start.getTime();
  const endTs = end.getTime();
  return rows.filter((g) => {
    const d = toDateOrNull(g.startAtJst);
    if (!d) return false;
    const t = d.getTime();
    return t >= startTs && t < endTs;
  });
}

function startOfLocalDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * ローカル暦で「今日」を見ているとき、その日の試合がすべて終了なら次の試合日へ寄せる。
 * フェッチ完了と同一バッチで適用し、画面が一度「今日」で描画されてから翌日へ跳ぶガタつきを防ぐ。
 */
function pickLandingDateAfterFetch(selectedBefore: Date, rows: NativeGameRow[], timeZone: string): Date {
  const todayStart = startOfLocalDay(new Date());
  const selStart = startOfLocalDay(selectedBefore);
  if (!isSameLocalDay(selStart, todayStart)) return selectedBefore;
  const dayGames = filterGamesForDay(rows, selectedBefore, timeZone);
  if (dayGames.length === 0) return selectedBefore;
  const allFinal = dayGames.every(
    (g) => resolveGameStatus(g as Record<string, unknown>) === "final"
  );
  if (!allFinal) return selectedBefore;
  /** 翌日が試合なしだと月頭の試合日へ飛ぶため、窓内の次の試合日へ。無ければ画面側が日インデックスで送る */
  const selectedKey = toDateKeyInTimeZone(selectedBefore, timeZone);
  const nextKey = sortedUniqueDateKeysFromRows(rows, timeZone).find(
    (k) => k > selectedKey
  );
  return (nextKey ? parseDateKeyInTimeZone(nextKey, timeZone) : null) ?? selectedBefore;
}

/** Web `GamesPage.findInitialGameDay` 相当 */
function findInitialGameDay(params: {
  gameDays: Date[];
  stateSelected: Date | null;
  todayKey: string;
  timeZone: string;
}): Date | null {
  const { gameDays, stateSelected, todayKey, timeZone } = params;
  if (!gameDays.length) return null;

  if (stateSelected) {
    const wantedKey = toDateKeyInTimeZone(stateSelected, timeZone);
    const hit = gameDays.find(
      (d) => toDateKeyInTimeZone(d, timeZone) === wantedKey
    );
    if (hit) return hit;
    const monthPrefix = wantedKey.slice(0, 7);
    const inMonth = gameDays
      .filter((d) => toDateKeyInTimeZone(d, timeZone).startsWith(monthPrefix))
      .sort((a, b) => a.getTime() - b.getTime());
    /** 試合なしの日からは近い側（以降の最初 → 無ければ直前）。月頭へ戻さない */
    const onOrAfter = inMonth.find(
      (d) => toDateKeyInTimeZone(d, timeZone) >= wantedKey
    );
    if (onOrAfter) return onOrAfter;
    if (inMonth.length) return inMonth[inMonth.length - 1] ?? null;
    return null;
  }

  const sorted = [...gameDays].sort((a, b) => a.getTime() - b.getTime());
  return (
    sorted.find((d) => toDateKeyInTimeZone(d, timeZone) >= todayKey) ??
    sorted[sorted.length - 1] ??
    null
  );
}

function gameDaysFromRows(rows: NativeGameRow[], timeZone: string): Date[] {
  return sortedUniqueDateKeysFromRows(rows, timeZone)
    .map((key) => parseDateKeyInTimeZone(key, timeZone))
    .filter((d): d is Date => d != null);
}

function resolveLandingDate(
  rows: NativeGameRow[],
  preferred: Date | null,
  timeZone: string
): Date | null {
  const gameDays = gameDaysFromRows(rows, timeZone);
  if (!gameDays.length) return preferred;
  const todayKey = toDateKeyInTimeZone(new Date(), timeZone);
  const initial = findInitialGameDay({
    gameDays,
    stateSelected: preferred,
    todayKey,
    timeZone,
  });
  if (!initial) return preferred;
  return pickLandingDateAfterFetch(initial, rows, timeZone);
}

export function sortedUniqueDateKeysFromRows(rows: NativeGameRow[], timeZone: string = TIMEZONE_JST): string[] {
  const keys = new Set<string>();
  for (const g of rows) {
    const d = toDateOrNull(g.startAtJst);
    if (!d) continue;
    keys.add(toDateKeyInTimeZone(d, timeZone));
  }
  return Array.from(keys).sort();
}

export function gameCountsByDateKeyFromRows(
  rows: NativeGameRow[],
  timeZone: string = TIMEZONE_JST
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of rows) {
    const d = toDateOrNull(g.startAtJst);
    if (!d) continue;
    const k = toDateKeyInTimeZone(d, timeZone);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

type UseTodayGamesOptions = {
  /** false の間はフェッチしない（優先リーグ確定待ち） */
  enabled?: boolean;
  /** 登録国/言語から解決した表示・窓用 IANA TZ */
  timeZone?: string;
};

export function useTodayGames(options: UseTodayGamesOptions = {}) {
  const enabled = options.enabled ?? true;
  const timeZone = options.timeZone ?? TIMEZONE_JST;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windowRows, setWindowRows] = useState<NativeGameRow[]>([]);
  const [peerRowsForSeries, setPeerRowsForSeries] = useState<NativeGameRow[]>([]);
  const [selectedDate, setSelectedDateState] = useState<Date>(
    () =>
      parseDateKeyInTimeZone(nbaGamesDefaultDateKey(timeZone), timeZone) ??
      new Date()
  );
  const [selectedLeague, setSelectedLeagueState] = useState<SupportedLeague>("nba");
  const [refreshNonce, setRefreshNonce] = useState(0);

  const windowBoundsRef = useRef<{
    /** 取得時のアンカー日キー（キャッシュキーと一致） */
    windowKey: string;
    startKey: string;
    endKey: string;
  } | null>(null);
  const wcWindowLoadedRef = useRef(false);
  const prevLeagueRef = useRef(selectedLeague);
  const lastSuccessfulRefreshNonceRef = useRef<number | null>(null);
  const selectedByLeagueRef = useRef<Partial<Record<SupportedLeague, Date>>>({});

  const setSelectedDate = useCallback(
    (value: Date | ((prev: Date) => Date)) => {
      setSelectedDateState((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        selectedByLeagueRef.current[selectedLeague] = next;
        return next;
      });
    },
    [selectedLeague]
  );

  const setSelectedLeague = useCallback(
    (next: SupportedLeague) => {
      const normalized: SupportedLeague = next === "wc" ? "nba" : next;
      if (normalized === selectedLeague) return;
      selectedByLeagueRef.current[selectedLeague] = selectedDate;
      setSelectedLeagueState(normalized);
    },
    [selectedDate, selectedLeague]
  );

  const dateKey = useMemo(
    () => toDateKeyInTimeZone(selectedDate, timeZone),
    [selectedDate, timeZone]
  );

  /** 非 WC: Web `useGameDays` と同じアンカー日キー。WC は固定窓 */
  const fetchWindowKey = useMemo(
    () =>
      selectedLeague === "wc"
        ? "wc-page-window-v1"
        : snapGamesWindowAnchorKey(dateKey),
    [selectedLeague, dateKey]
  );

  const displayRows = useMemo(
    () => windowRows as NativeGameRow[],
    [windowRows]
  );

  const displayPeerRows = useMemo(
    () => peerRowsForSeries as NativeGameRow[],
    [peerRowsForSeries]
  );

  const games = useMemo(
    () =>
      sortGamesByKickoffAsc(filterGamesForDay(displayRows, selectedDate, timeZone)),
    [displayRows, selectedDate, timeZone]
  );

  // スコア更新だけなら同じID列を再利用し、予想の再読込を起こさない。
  const scheduleKey = useMemo(() => {
    const days = new Map<string, string[]>();
    for (const row of displayRows) {
      const start = toDateOrNull(row.startAtJst);
      if (!start || !row.id) continue;
      const key = toDateKeyInTimeZone(start, timeZone);
      const ids = days.get(key) ?? [];
      ids.push(String(row.id));
      days.set(key, ids);
    }
    return JSON.stringify([...days]);
  }, [displayRows, timeZone]);
  const idsByDay = useMemo(() => new Map<string, string[]>(JSON.parse(scheduleKey)), [scheduleKey]);
  const dateKeysWithGames = useMemo(() => [...idsByDay.keys()].sort(), [idsByDay]);
  const windowGameIds = useMemo(
    () => scheduleNearbyGameIds(idsByDay, dateKeysWithGames, dateKey),
    [idsByDay, dateKeysWithGames, dateKey]
  );

  const hasWindowData = displayRows.length > 0;
  const peerGamesForSeries = displayPeerRows;

  function moveDay(offset: number) {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + offset);
      return next;
    });
  }

  function refresh() {
    setRefreshNonce((prev) => prev + 1);
  }

  useEffect(() => {
    if (!enabled) {
      setLoading(true);
      return;
    }

    let alive = true;

    const leagueChanged = prevLeagueRef.current !== selectedLeague;
    const isWc = false;
    if (leagueChanged) {
      prevLeagueRef.current = selectedLeague;
      windowBoundsRef.current = null;
      wcWindowLoadedRef.current = false;
      lastSuccessfulRefreshNonceRef.current = null;
      setWindowRows([]);
      setPeerRowsForSeries([]);
    }

    const forceRefresh =
      lastSuccessfulRefreshNonceRef.current !== null &&
      lastSuccessfulRefreshNonceRef.current !== refreshNonce;

    /** すでにメモリ上の窓が選択日を覆っていれば再取得しない（日付チップ連打の主因を止める） */
    const loaded = windowBoundsRef.current;
    const memoryCovers =
      !forceRefresh &&
      !leagueChanged &&
      loaded != null &&
      lastSuccessfulRefreshNonceRef.current === refreshNonce &&
      (isWc
        ? wcWindowLoadedRef.current
        : windowBoundsRef.current != null &&
          windowBoundsCoverDateKey(windowBoundsRef.current, dateKey));

    if (memoryCovers) {
      setLoading(false);
      setError(null);
      return;
    }

    const covering = !forceRefresh
      ? findCoveringGamesWindowRows({
          league: selectedLeague,
          timeZone: timeZone,
          selectedDateKey: dateKey,
          plusMinus: GAME_DAYS_PLUS_MINUS,
        })
      : null;
    if (covering) {
      setWindowRows(covering.rows as NativeGameRow[]);
      setPeerRowsForSeries(
        (covering.peerRows.length
          ? covering.peerRows
          : covering.rows) as NativeGameRow[]
      );
      windowBoundsRef.current = {
        windowKey: covering.windowKey,
        startKey: covering.startKey,
        endKey: covering.endKey,
      };
      if (isWc) wcWindowLoadedRef.current = true;
      lastSuccessfulRefreshNonceRef.current = refreshNonce;
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = buildGamesWindowRowsCacheKey({
      league: selectedLeague,
      timeZone: timeZone,
      windowKey: fetchWindowKey,
      plusMinus: GAME_DAYS_PLUS_MINUS,
      isWc,
    });
    const cached = readGamesWindowRowsCache(cacheKey);

    /** Web `useGameDays` 相当: TTL 内ならネット再取得しない */
    if (cached && !forceRefresh) {
      setWindowRows(cached.rows as NativeGameRow[]);
      setPeerRowsForSeries(
        (cached.peerRows.length
          ? cached.peerRows
          : cached.rows) as NativeGameRow[]
      );
      windowBoundsRef.current = {
        windowKey: cached.windowKey,
        startKey: cached.startKey,
        endKey: cached.endKey,
      };
      if (isWc) wcWindowLoadedRef.current = true;
      lastSuccessfulRefreshNonceRef.current = refreshNonce;
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const ac = new AbortController();

    void (async () => {
      try {
        const apiBase = getUniterzApiBaseUrl();
        if (!apiBase) {
          throw new Error("games_window_api_base_missing");
        }

        let rows: NativeGameRow[];
        let peerRows: NativeGameRow[];
        let rangeStartKey = "";
        let rangeEndKey = "";

        try {
          const payload = await fetchGamesWindowShared({
            league: selectedLeague,
            anchorDateKey: fetchWindowKey,
            timeZone: timeZone,
            plusMinus: GAME_DAYS_PLUS_MINUS,
            apiBaseUrl: apiBase,
            season: GAME_SCHEDULE_SEASON,
            signal: ac.signal,
            force: forceRefresh,
          });
          if (!alive) return;
          rows = payload.rows as NativeGameRow[];
          peerRows = (payload.peerRows.length
            ? payload.peerRows
            : payload.rows) as NativeGameRow[];
          rangeStartKey = payload.range.startKey;
          rangeEndKey = payload.range.endKey;
        } catch (apiErr) {
          if (
            !alive ||
            ac.signal.aborted ||
            (apiErr instanceof Error && apiErr.name === "AbortError")
          ) {
            return;
          }
          throw apiErr;
        }

        if (!rangeStartKey || !rangeEndKey) {
          const { start, end } = getPlusMinusDaysRangeInTimeZone(
            selectedDate,
            timeZone,
            GAME_DAYS_PLUS_MINUS
          );
          rangeStartKey = toDateKeyInTimeZone(start, timeZone);
          rangeEndKey = toDateKeyInTimeZone(end, timeZone);
        }

        windowBoundsRef.current = {
          windowKey: fetchWindowKey,
          startKey: rangeStartKey,
          endKey: rangeEndKey,
        };
        if (isWc) wcWindowLoadedRef.current = true;
        lastSuccessfulRefreshNonceRef.current = refreshNonce;
        setWindowRows(rows);
        setPeerRowsForSeries(peerRows);

        writeGamesWindowRowsCache(cacheKey, {
          rows,
          peerRows,
          windowKey: fetchWindowKey,
          startKey: rangeStartKey,
          endKey: rangeEndKey,
        });

        const preferred =
          leagueChanged
            ? (selectedByLeagueRef.current[selectedLeague] ?? null)
            : selectedDate;
        const landing = resolveLandingDate(
          rows as NativeGameRow[],
          preferred,
          timeZone
        );
        if (landing) {
          setSelectedDateState(landing);
          selectedByLeagueRef.current[selectedLeague] = landing;
        }

        if (alive) setLoading(false);
      } catch (e: unknown) {
        if (!alive || ac.signal.aborted) return;
        setError(e instanceof Error ? e.message : "unknown error");
        windowBoundsRef.current = null;
        lastSuccessfulRefreshNonceRef.current = null;
        setWindowRows([]);
        setPeerRowsForSeries([]);
        // 以前は NBA で error を消して NO DATA だけになって原因が見えなかった
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      ac.abort();
    };
  }, [enabled, fetchWindowKey, selectedDate, selectedLeague, refreshNonce, dateKey, timeZone]);

  /** Web `useGameDays` 相当: 開始済み・未終了があるときだけ live-cards を足す（非ライブはポーリングしない） */
  const screenActive = useScreenActiveNative();
  const [liveWakeTick, setLiveWakeTick] = useState(0);
  const windowRowsRef = useRef(windowRows);
  const peerRowsRef = useRef(peerRowsForSeries);
  windowRowsRef.current = windowRows;
  peerRowsRef.current = peerRowsForSeries;
  const livePlan = planGamesWindowLiveRefresh(windowRows, Date.now());
  useEffect(() => {
    if (!enabled || !screenActive || selectedLeague === "wc") return;
    const bounds = windowBoundsRef.current;
    if (!bounds || bounds.windowKey !== fetchWindowKey) return;
    if (windowRows.length === 0) return;
    if (!livePlan.active) {
      if (livePlan.wakeAtMs == null) return;
      const wake = setTimeout(
        () => setLiveWakeTick((n) => n + 1),
        Math.max(1_000, livePlan.wakeAtMs - Date.now() + 30_000)
      );
      return () => clearTimeout(wake);
    }

    const apiBase = getUniterzApiBaseUrl();
    if (!apiBase) return;
    let alive = true;
    const cacheKey = buildGamesWindowRowsCacheKey({
      league: selectedLeague,
      timeZone,
      windowKey: fetchWindowKey,
      plusMinus: GAME_DAYS_PLUS_MINUS,
    });

    const refreshScores = async () => {
      const currentRows = windowRowsRef.current;
      const currentPeers = peerRowsRef.current;
      const ids = liveScoreRefreshGameIds(currentRows, Date.now());
      if (ids.length === 0) return;
      try {
        const patches = await fetchLiveGameCardPatches({ ids, apiBaseUrl: apiBase });
        if (!alive || windowBoundsRef.current?.windowKey !== fetchWindowKey) return;
        if (patches.length === 0) return;
        const rows = applyLiveGameCardPatches(currentRows, patches);
        const peerRows = applyLiveGameCardPatches(currentPeers, patches);
        if (rows === currentRows && peerRows === currentPeers) return;
        const latestBounds = windowBoundsRef.current ?? bounds;
        writeGamesWindowRowsCache(cacheKey, {
          rows,
          peerRows,
          windowKey: fetchWindowKey,
          startKey: latestBounds.startKey,
          endKey: latestBounds.endKey,
        });
        if (rows !== currentRows) setWindowRows(rows);
        if (peerRows !== currentPeers) setPeerRowsForSeries(peerRows);
      } catch {
        /* 次の周期で再試行 */
      }
    };

    void refreshScores();
    const interval = setInterval(
      () => void refreshScores(),
      GAMES_WINDOW_LIVE_REFRESH_MS
    );
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [
    enabled,
    screenActive,
    selectedLeague,
    fetchWindowKey,
    timeZone,
    windowRows.length,
    livePlan.active,
    livePlan.wakeAtMs,
    liveWakeTick,
  ]);

  /** 引っ張って更新: 表示中の行を残したまま窓を取り直す（loading にしない） */
  const pullRefresh = useCallback(async () => {
    const apiBase = getUniterzApiBaseUrl();
    if (!apiBase) return;
    const windowKey = fetchWindowKey;
    const league = selectedLeague;
    try {
      const payload = await fetchGamesWindowShared({
        league,
        anchorDateKey: windowKey,
        timeZone,
        plusMinus: GAME_DAYS_PLUS_MINUS,
        apiBaseUrl: apiBase,
        season: GAME_SCHEDULE_SEASON,
        force: true,
      });
      const prev = windowBoundsRef.current;
      if (prev && prev.windowKey !== windowKey) return;
      const rows = payload.rows as NativeGameRow[];
      const peerRows = (payload.peerRows.length
        ? payload.peerRows
        : payload.rows) as NativeGameRow[];
      const startKey = payload.range.startKey || prev?.startKey || "";
      const endKey = payload.range.endKey || prev?.endKey || "";
      if (startKey && endKey) {
        windowBoundsRef.current = { windowKey, startKey, endKey };
        writeGamesWindowRowsCache(
          buildGamesWindowRowsCacheKey({
            league,
            timeZone,
            windowKey,
            plusMinus: GAME_DAYS_PLUS_MINUS,
          }),
          { rows, peerRows, windowKey, startKey, endKey }
        );
      }
      setWindowRows(rows);
      setPeerRowsForSeries(peerRows);
      setError(null);
    } catch {
      /* 失敗時は表示中の行を維持 */
    }
  }, [fetchWindowKey, selectedLeague, timeZone]);

  useEffect(() => {
    if (loading) return;
    /** 窓外の日を選んだ直後（再取得前）の古い行で着地させない */
    const bounds = windowBoundsRef.current;
    if (!bounds || !windowBoundsCoverDateKey(bounds, dateKey)) return;
    const selectedMonthKey = dateKey.slice(0, 7);
    const windowHasSelectedMonth = dateKeysWithGames.some((key) =>
      key.startsWith(selectedMonthKey)
    );
    if (dateKeysWithGames.length > 0 && !windowHasSelectedMonth) return;
    if (dateKeysWithGames.length === 0) return;
    if (dateKeysWithGames.includes(dateKey)) return;

    const landing = resolveLandingDate(displayRows, selectedDate, timeZone);
    if (!landing) return;
    const landingKey = toDateKeyInTimeZone(landing, timeZone);
    if (landingKey === dateKey) return;
    setSelectedDateState(landing);
    selectedByLeagueRef.current[selectedLeague] = landing;
  }, [loading, dateKeysWithGames, dateKey, displayRows, selectedDate, selectedLeague, timeZone]);

  return {
    loading,
    error,
    games,
    windowGameIds,
    peerGamesForSeries,
    dateKeysWithGames,
    hasWindowData,
    selectedDate,
    setSelectedDate,
    selectedLeague,
    dateKey,
    setSelectedLeague,
    goPrevDay: () => moveDay(-1),
    goNextDay: () => moveDay(1),
    goToday: () => setSelectedDate(new Date()),
    refresh,
    pullRefresh,
  };
}
