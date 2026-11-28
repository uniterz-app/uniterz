import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { buildNbaCupBracket } from "@/lib/nba/cupBracket/buildNbaCupBracket";
import { buildNbaCupStandingsFromGames } from "@/lib/nba/cupStandings/buildNbaCupStandingsFromGames";
import { loadNbaSeasonGameRows } from "@/lib/nba/ingest/nbaSeasonGameRows";
import {
  EMPTY_NBA_CUP_BRACKET,
  NBA_CUP_BRACKET_COLLECTION,
  type NbaCupBracketApiPayload,
  type NbaCupBracketBoard,
} from "./nbaCupBracketTypes";

/** QF に実 gameId が無い（空 / 投影のみ）→ games から組み直す */
function bracketNeedsRebuild(board: NbaCupBracketBoard): boolean {
  const qf = [...board.eastQf, ...board.westQf];
  return !qf.some((m) => Boolean(m.gameId));
}

export function normalizeCupBracketSeasonKey(
  raw: string | null | undefined
): string {
  const trimmed = (raw ?? "").trim();
  return trimmed || CURRENT_NBA_SEASON_KEY;
}

function readUpdatedAtMs(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "object") {
    const o = v as {
      __ts?: unknown;
      toMillis?: () => number;
      toDate?: () => Date;
    };
    if (typeof o.__ts === "number" && Number.isFinite(o.__ts)) return o.__ts;
    if (typeof o.toMillis === "function") {
      const n = o.toMillis();
      return Number.isFinite(n) ? n : null;
    }
    if (typeof o.toDate === "function") {
      const n = o.toDate().getTime();
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

function parseBoard(raw: unknown): NbaCupBracketBoard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.eastQf) || !Array.isArray(o.westQf)) return null;
  if (!o.eastSf || !o.westSf || !o.championship) return null;
  return o as NbaCupBracketBoard;
}

export async function writeNbaCupBracketSnapshot(
  db: Firestore,
  seasonKey: string,
  board: NbaCupBracketBoard,
  updatedAt: ReturnType<typeof FieldValue.serverTimestamp> | number,
  asOfLabel: string,
  source: NbaCupBracketApiPayload["source"]
): Promise<void> {
  await db.collection(NBA_CUP_BRACKET_COLLECTION).doc(seasonKey).set(
    {
      season: seasonKey,
      board,
      asOfLabel,
      source,
      updatedAt,
    },
    { merge: true }
  );
}

export async function loadNbaCupBracket(
  db: Firestore,
  seasonKey: string
): Promise<NbaCupBracketApiPayload> {
  const season = normalizeCupBracketSeasonKey(seasonKey);
  const snap = await db
    .collection(NBA_CUP_BRACKET_COLLECTION)
    .doc(season)
    .get();

  if (!snap.exists) {
    return {
      ok: true,
      season,
      board: EMPTY_NBA_CUP_BRACKET,
      asOfLabel: season,
      source: "firestore",
      updatedAt: null,
    };
  }

  const data = snap.data() as Record<string, unknown>;
  let board = parseBoard(data.board) ?? EMPTY_NBA_CUP_BRACKET;
  const updatedAt = readUpdatedAtMs(data.updatedAt);
  let asOfLabel =
    typeof data.asOfLabel === "string" && data.asOfLabel.trim()
      ? data.asOfLabel.trim()
      : season;
  const sourceRaw = typeof data.source === "string" ? data.source : "firestore";
  let source: NbaCupBracketApiPayload["source"] =
    sourceRaw === "bdl" ||
    sourceRaw === "games" ||
    sourceRaw === "firestore" ||
    sourceRaw === "projected"
      ? sourceRaw
      : "firestore";

  // 旧 doc / キャッシュで QF の gameId が無いときだけ games から足す（BDL なし）
  if (bracketNeedsRebuild(board)) {
    try {
      const games = await loadNbaSeasonGameRows(db, season);
      const standings = buildNbaCupStandingsFromGames(games);
      const rebuilt = buildNbaCupBracket(games, standings);
      if (!bracketNeedsRebuild(rebuilt)) {
        board = rebuilt;
        source = "games";
        asOfLabel = `GAMES · ${season}`;
      }
    } catch (e) {
      console.error("[loadNbaCupBracket] rebuild failed", e);
    }
  }

  return {
    ok: true,
    season,
    board,
    asOfLabel,
    source,
    updatedAt,
  };
}

export function nbaCupBracketCacheControl(): string {
  return "public, s-maxage=120, stale-while-revalidate=600";
}

export { FieldValue };
