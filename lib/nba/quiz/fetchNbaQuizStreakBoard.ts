/**
 * クイズ連勝ランキング クライアント（公開 GET / 認証 POST）。
 */
import type {
  NbaQuizStreakBoard,
  NbaQuizStreakScope,
} from "./nbaQuizStreakTypes";

function root(base: string | null | undefined): string {
  return (base ?? "").replace(/\/$/, "");
}

export type NbaQuizStreakBoardResult = {
  board: NbaQuizStreakBoard;
  /** API が生きていて板を返せた */
  available: boolean;
  status: number;
};

function emptyBoard(
  scope: NbaQuizStreakScope,
  teamId?: string | null
): NbaQuizStreakBoard {
  return {
    scope,
    teamId: scope === "team" ? teamId ?? null : null,
    rows: [],
    updatedAtMs: 0,
  };
}

export async function fetchNbaQuizStreakBoard(options: {
  apiBaseUrl?: string | null;
  scope: NbaQuizStreakScope;
  teamId?: string | null;
  signal?: AbortSignal;
}): Promise<NbaQuizStreakBoardResult> {
  const empty = emptyBoard(options.scope, options.teamId);
  const qs = new URLSearchParams({ scope: options.scope });
  if (options.scope === "team" && options.teamId) {
    qs.set("teamId", options.teamId);
  }
  const path = `/api/nba/quiz-streak?${qs}`;
  const url = root(options.apiBaseUrl)
    ? `${root(options.apiBaseUrl)}${path}`
    : path;
  try {
    const res = await fetch(url, { method: "GET", signal: options.signal });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      board?: NbaQuizStreakBoard;
    };
    if (!res.ok || data.ok === false || !data.board) {
      return { board: empty, available: false, status: res.status };
    }
    return { board: data.board, available: true, status: res.status };
  } catch {
    return { board: empty, available: false, status: 0 };
  }
}

export type NbaQuizStreakSubmitResult = {
  ok: boolean;
  myRank: number | null;
  myBest: number;
  board: NbaQuizStreakBoard | null;
  /** unauthorized | invalid | unavailable | network | ok */
  reason:
    | "ok"
    | "unauthorized"
    | "invalid"
    | "unavailable"
    | "network";
  status: number;
};

export async function submitNbaQuizStreak(options: {
  apiBaseUrl?: string | null;
  idToken: string;
  streak: number;
  teamId?: string | null;
  signal?: AbortSignal;
}): Promise<NbaQuizStreakSubmitResult> {
  const path = `/api/nba/quiz-streak`;
  const url = root(options.apiBaseUrl)
    ? `${root(options.apiBaseUrl)}${path}`
    : path;
  try {
    const res = await fetch(url, {
      method: "POST",
      signal: options.signal,
      headers: {
        Authorization: `Bearer ${options.idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        streak: options.streak,
        teamId: options.teamId ?? undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      myRank?: number | null;
      myBest?: number;
      board?: NbaQuizStreakBoard;
      error?: string;
    };
    if (res.status === 401) {
      return {
        ok: false,
        myRank: null,
        myBest: 0,
        board: null,
        reason: "unauthorized",
        status: 401,
      };
    }
    if (res.status === 404 || res.status >= 500) {
      return {
        ok: false,
        myRank: null,
        myBest: 0,
        board: null,
        reason: "unavailable",
        status: res.status,
      };
    }
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        myRank: null,
        myBest: 0,
        board: null,
        reason: "invalid",
        status: res.status,
      };
    }
    return {
      ok: true,
      myRank: typeof data.myRank === "number" ? data.myRank : null,
      myBest: Number(data.myBest) || 0,
      board: data.board ?? null,
      reason: "ok",
      status: res.status,
    };
  } catch {
    return {
      ok: false,
      myRank: null,
      myBest: 0,
      board: null,
      reason: "network",
      status: 0,
    };
  }
}
