import { auth } from "../../lib/firebase";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import type {
  WeeklyScoreClimb,
  WeeklyScoreClimbPerson,
} from "../../../../../lib/rankings/weeklyScoreClimbTypes";

function parseClimb(json: unknown): WeeklyScoreClimb | null {
  if (!json || typeof json !== "object") return null;
  const body = json as {
    ok?: unknown;
    play?: unknown;
    slotKey?: unknown;
    fromRank?: unknown;
    toRank?: unknown;
    me?: unknown;
    rows?: unknown;
  };
  if (body.ok !== true) return null;
  const slotKey =
    typeof body.slotKey === "string" && body.slotKey.trim()
      ? body.slotKey.trim()
      : null;
  if (body.play !== true) {
    return { play: false, slotKey };
  }
  const fromRank =
    typeof body.fromRank === "number" && Number.isFinite(body.fromRank)
      ? Math.floor(body.fromRank)
      : null;
  const toRank =
    typeof body.toRank === "number" && Number.isFinite(body.toRank)
      ? Math.floor(body.toRank)
      : null;
  if (fromRank == null || toRank == null || fromRank < 1 || toRank < 1) {
    return { play: false, slotKey };
  }
  if (!body.me || typeof body.me !== "object") {
    return { play: false, slotKey };
  }
  const meRaw = body.me as {
    name?: unknown;
    photo?: unknown;
    points?: unknown;
  };
  const name =
    typeof meRaw.name === "string" && meRaw.name.trim()
      ? meRaw.name.trim()
      : null;
  const points =
    typeof meRaw.points === "number" && Number.isFinite(meRaw.points)
      ? meRaw.points
      : null;
  if (!name || points == null) return { play: false, slotKey };
  const rows: WeeklyScoreClimbPerson[] = [];
  if (Array.isArray(body.rows)) {
    for (const raw of body.rows) {
      if (!raw || typeof raw !== "object") continue;
      const row = raw as {
        rank?: unknown;
        name?: unknown;
        photo?: unknown;
        points?: unknown;
      };
      const rank =
        typeof row.rank === "number" && Number.isFinite(row.rank)
          ? Math.floor(row.rank)
          : null;
      const rowName =
        typeof row.name === "string" && row.name.trim()
          ? row.name.trim()
          : null;
      const rowPoints =
        typeof row.points === "number" && Number.isFinite(row.points)
          ? row.points
          : null;
      if (rank == null || rank < 1 || !rowName || rowPoints == null) continue;
      rows.push({
        rank,
        name: rowName,
        photo:
          typeof row.photo === "string" && row.photo.trim()
            ? row.photo.trim()
            : null,
        points: rowPoints,
      });
    }
  }
  return {
    play: true,
    slotKey: slotKey ?? "unknown",
    fromRank,
    toRank,
    me: {
      name,
      photo:
        typeof meRaw.photo === "string" && meRaw.photo.trim()
          ? meRaw.photo.trim()
          : null,
      points,
    },
    rows,
  };
}

/** ログイン中ユーザーの PICK UP 週間スコア順位演出 */
export async function fetchWeeklyScoreClimbNative(): Promise<WeeklyScoreClimb | null> {
  const base = getUniterzApiBaseUrl();
  if (!base) return null;
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) return null;
  try {
    const res = await fetch(`${base}/api/rankings/climb`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return parseClimb(json);
  } catch {
    return null;
  }
}
