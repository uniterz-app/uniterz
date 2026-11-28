import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { buildNbaCupStandingsFromGames } from "@/lib/nba/cupStandings/buildNbaCupStandingsFromGames";
import { loadNbaSeasonGameRows } from "@/lib/nba/ingest/nbaSeasonGameRows";
import {
  EMPTY_CUP_MATRIX,
  EMPTY_NBA_CUP_STANDINGS,
  NBA_CUP_STANDINGS_COLLECTION,
  type NbaCupGroupBoard,
  type NbaCupGroupMatrix,
  type NbaCupMatrixCell,
  type NbaCupStandingsApiPayload,
  type NbaCupStandingsBoard,
} from "./nbaCupStandingsTypes";

/** 順位はあるのに ○× / スコアが欠けている（旧スナップショット） */
function matrixNeedsRebuild(board: NbaCupStandingsBoard): boolean {
  return board.groups.some((g) => {
    const played = g.rows.some((r) => r.wins + r.losses > 0);
    if (!played) return false;
    const n = g.matrix.teams.length;
    if (n === 0 || g.matrix.cells.length !== n) return true;
    const cells = g.matrix.cells.flat();
    const hasMatch = cells.some(
      (c) => c.kind === "final" || c.kind === "scheduled"
    );
    if (!hasMatch) return true;
    // final なのにスコア無し → 再構築
    return cells.some(
      (c) =>
        c.kind === "final" &&
        (c.pts == null || c.oppPts == null)
    );
  });
}

/**
 * Firestore はネスト配列（cells[][]）を拒否する。
 * 書き込みは 1 次元 + size、読みは 2 次元に戻す。
 */
function reshapeCellsFlat(
  flat: NbaCupMatrixCell[],
  size: number
): NbaCupMatrixCell[][] | null {
  if (!Number.isInteger(size) || size <= 0) return null;
  if (flat.length !== size * size) return null;
  const out: NbaCupMatrixCell[][] = [];
  for (let r = 0; r < size; r++) {
    out.push(flat.slice(r * size, (r + 1) * size));
  }
  return out;
}

function normalizeMatrix(raw: unknown): NbaCupGroupMatrix {
  if (!raw || typeof raw !== "object") return EMPTY_CUP_MATRIX;
  const m = raw as {
    teams?: unknown;
    cells?: unknown;
    cellsFlat?: unknown;
    size?: unknown;
  };
  if (!Array.isArray(m.teams)) return EMPTY_CUP_MATRIX;
  const teams = m.teams.filter(
    (t): t is { teamId: string; teamName: string } =>
      !!t &&
      typeof t === "object" &&
      typeof (t as { teamId?: unknown }).teamId === "string" &&
      typeof (t as { teamName?: unknown }).teamName === "string"
  );

  // 新形式: cellsFlat + size
  if (Array.isArray(m.cellsFlat)) {
    const size =
      typeof m.size === "number" && Number.isFinite(m.size)
        ? m.size
        : teams.length;
    const shaped = reshapeCellsFlat(m.cellsFlat as NbaCupMatrixCell[], size);
    if (shaped) return { teams, cells: shaped };
  }

  // 旧形式（ネスト配列が残っている場合）
  if (Array.isArray(m.cells) && m.cells.every((row) => Array.isArray(row))) {
    return { teams, cells: m.cells as NbaCupMatrixCell[][] };
  }

  return { teams, cells: [] };
}

/** Firestore 用に cells[][] を潰す（ネスト配列禁止） */
function boardForFirestore(board: NbaCupStandingsBoard): Record<string, unknown> {
  return {
    groups: board.groups.map((g) => {
      const n = g.matrix.teams.length;
      return {
        id: g.id,
        label: g.label,
        istStage: g.istStage,
        rows: g.rows,
        matrix: {
          teams: g.matrix.teams,
          size: n,
          cellsFlat: g.matrix.cells.flat(),
        },
      };
    }),
  };
}

export function normalizeCupStandingsSeasonKey(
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

function normalizeGroup(raw: unknown): NbaCupGroupBoard | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Partial<NbaCupGroupBoard> & { matrix?: unknown };
  if (typeof g.id !== "string" || !Array.isArray(g.rows)) return null;
  return {
    id: g.id,
    label: typeof g.label === "string" ? g.label : g.id,
    istStage: typeof g.istStage === "string" ? g.istStage : "",
    rows: g.rows,
    matrix: normalizeMatrix(g.matrix),
  };
}

function parseBoard(raw: unknown): NbaCupStandingsBoard | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.groups)) return null;
  const groups = o.groups
    .map(normalizeGroup)
    .filter((g): g is NbaCupGroupBoard => g != null);
  if (groups.length === 0) return null;
  return { groups };
}

export async function writeNbaCupStandingsSnapshot(
  db: Firestore,
  seasonKey: string,
  board: NbaCupStandingsBoard,
  updatedAt: ReturnType<typeof FieldValue.serverTimestamp> | number,
  asOfLabel: string,
  source: NbaCupStandingsApiPayload["source"]
): Promise<void> {
  // merge 禁止: 旧 matrix.cells（ネスト配列）が残ると次回読みが壊れる
  await db.collection(NBA_CUP_STANDINGS_COLLECTION).doc(seasonKey).set({
    season: seasonKey,
    board: boardForFirestore(board),
    asOfLabel,
    source,
    updatedAt,
  });
}

export async function loadNbaCupStandings(
  db: Firestore,
  seasonKey: string
): Promise<NbaCupStandingsApiPayload> {
  const season = normalizeCupStandingsSeasonKey(seasonKey);
  const snap = await db
    .collection(NBA_CUP_STANDINGS_COLLECTION)
    .doc(season)
    .get();

  if (!snap.exists) {
    return {
      ok: true,
      season,
      board: EMPTY_NBA_CUP_STANDINGS,
      asOfLabel: season,
      source: "firestore",
      updatedAt: null,
    };
  }

  const data = snap.data() as Record<string, unknown>;
  let board = parseBoard(data.board) ?? EMPTY_NBA_CUP_STANDINGS;
  const updatedAt = readUpdatedAtMs(data.updatedAt);
  let asOfLabel =
    typeof data.asOfLabel === "string" && data.asOfLabel.trim()
      ? data.asOfLabel.trim()
      : season;
  const sourceRaw = typeof data.source === "string" ? data.source : "firestore";
  let source: NbaCupStandingsApiPayload["source"] =
    sourceRaw === "bdl" || sourceRaw === "games" || sourceRaw === "firestore"
      ? sourceRaw
      : "firestore";

  // 旧 doc / 公開キャッシュで matrix が欠けているときだけ games から足す（BDL なし）
  if (matrixNeedsRebuild(board)) {
    try {
      const games = await loadNbaSeasonGameRows(db, season);
      const rebuilt = buildNbaCupStandingsFromGames(games);
      if (!matrixNeedsRebuild(rebuilt)) {
        board = rebuilt;
        source = "games";
        asOfLabel = `GAMES · ${season}`;
      }
    } catch (e) {
      console.error("[loadNbaCupStandings] matrix rebuild failed", e);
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

export function nbaCupStandingsCacheControl(): string {
  return "public, s-maxage=120, stale-while-revalidate=600";
}

export { FieldValue };
