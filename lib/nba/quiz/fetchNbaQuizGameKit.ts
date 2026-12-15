/**
 * クイズ用の試合結果キット。
 * games/days + daily-leaders + games/window（点差）+ standings（連勝）。
 * BDL なし・公開 API のみ。
 */
import { fetchGamesWindowShared } from "@/lib/games/fetchGamesWindowShared";
import { fetchNbaConferenceStandings } from "@/lib/nba/standings/fetchNbaConferenceStandingsClient";
import type { DailyLeaderRow } from "@/lib/nba/dailyLeaders/buildDailyLeaders";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

export type NbaQuizGameKit = {
  /** 直近の開始済み試合日（東部） */
  latestDateKey: string | null;
  topScorers: DailyLeaderRow[];
  /** 終了試合の点差ランキング */
  biggestMargins: Array<{
    gameId: string;
    winnerTeamId: string;
    loserTeamId: string;
    margin: number;
    winnerScore: number;
    loserScore: number;
  }>;
  /** 連勝中のチーム（多い順） */
  winStreaks: Array<{
    teamId: string;
    count: number;
  }>;
};

function root(base: string | null | undefined): string {
  return (base ?? "").replace(/\/$/, "");
}

function ymdInTz(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

/** `YYYY-MM-DD` を 1 日進める（窓の to 用・半開） */
function nextDateKey(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

async function fetchDays(apiBaseUrl: string | null | undefined, signal?: AbortSignal) {
  const path = `/api/games/days?${new URLSearchParams({
    league: "nba",
    season: CURRENT_NBA_SEASON_KEY,
  })}`;
  const url = root(apiBaseUrl) ? `${root(apiBaseUrl)}${path}` : path;
  const res = await fetch(url, { method: "GET", signal });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    starts?: number[];
  };
  if (!res.ok || data.ok === false) return [] as number[];
  return Array.isArray(data.starts) ? data.starts.map(Number).filter(Number.isFinite) : [];
}

async function fetchDailyLeaders(
  apiBaseUrl: string | null | undefined,
  dateKey: string,
  signal?: AbortSignal
): Promise<DailyLeaderRow[]> {
  const qs = new URLSearchParams({
    date: dateKey,
    tz: "America/New_York",
  });
  const path = `/api/nba/daily-leaders?${qs}`;
  const url = root(apiBaseUrl) ? `${root(apiBaseUrl)}${path}` : path;
  const res = await fetch(url, { method: "GET", signal });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    boards?: { pts?: DailyLeaderRow[] };
  };
  if (!res.ok || data.ok === false) return [];
  return data.boards?.pts ?? [];
}

export async function fetchNbaQuizGameKit(options: {
  apiBaseUrl?: string | null;
  signal?: AbortSignal;
}): Promise<NbaQuizGameKit> {
  const empty: NbaQuizGameKit = {
    latestDateKey: null,
    topScorers: [],
    biggestMargins: [],
    winStreaks: [],
  };
  try {
    const now = Date.now();
    const starts = await fetchDays(options.apiBaseUrl, options.signal);
    const started = starts.filter((ms) => ms <= now).sort((a, b) => b - a);
    const latestMs = started[0] ?? null;
    const latestDateKey = latestMs
      ? ymdInTz(latestMs, "America/New_York")
      : null;

    const [topScorers, windowPayload, standings] = await Promise.all([
      latestDateKey
        ? fetchDailyLeaders(options.apiBaseUrl, latestDateKey, options.signal)
        : Promise.resolve([] as DailyLeaderRow[]),
      latestDateKey
        ? fetchGamesWindowShared({
            apiBaseUrl: options.apiBaseUrl,
            league: "nba",
            timeZone: "America/New_York",
            fromDateKey: latestDateKey,
            toDateKey: nextDateKey(latestDateKey),
            includePeers: false,
            season: CURRENT_NBA_SEASON_KEY,
            limit: 40,
            signal: options.signal,
          }).catch(() => null)
        : Promise.resolve(null),
      fetchNbaConferenceStandings({
        apiBaseUrl: options.apiBaseUrl,
        signal: options.signal,
      }).catch(() => null),
    ]);

    const margins: NbaQuizGameKit["biggestMargins"] = [];
    const rows = windowPayload?.rows ?? [];
    for (const g of rows) {
      const status = String(g.status ?? "").toLowerCase();
      const final =
        g.final === true ||
        g.final === 1 ||
        status === "final" ||
        status === "ended" ||
        status === "closed";
      if (!final) continue;
      const homeId = String(g.homeTeamId ?? "").trim();
      const awayId = String(g.awayTeamId ?? "").trim();
      const hs = Number(g.homeScore);
      const as = Number(g.awayScore);
      if (!homeId || !awayId || !Number.isFinite(hs) || !Number.isFinite(as)) {
        continue;
      }
      const margin = Math.abs(hs - as);
      if (margin < 1) continue;
      const homeWins = hs > as;
      margins.push({
        gameId: String(g.id ?? `${homeId}-${awayId}`),
        winnerTeamId: homeWins ? homeId : awayId,
        loserTeamId: homeWins ? awayId : homeId,
        margin,
        winnerScore: Math.max(hs, as),
        loserScore: Math.min(hs, as),
      });
    }
    margins.sort((a, b) => b.margin - a.margin);

    const winStreaks: NbaQuizGameKit["winStreaks"] = [];
    const board = standings?.board;
    const allTeams = [...(board?.east ?? []), ...(board?.west ?? [])];
    for (const t of allTeams) {
      const teamId = String(t.teamId ?? "").trim();
      const streak = t.streak;
      if (!teamId || !streak || streak.kind !== "W") continue;
      const count = Number(streak.count) || 0;
      if (count < 2) continue;
      winStreaks.push({ teamId, count });
    }
    winStreaks.sort((a, b) => b.count - a.count);

    return {
      latestDateKey,
      topScorers: topScorers.slice(0, 12),
      biggestMargins: margins.slice(0, 20),
      winStreaks: winStreaks.slice(0, 15),
    };
  } catch {
    return empty;
  }
}
