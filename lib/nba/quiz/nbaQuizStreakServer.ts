/**
 * クイズ連勝ボードの読み書き（Firestore）。
 * 板は 1 doc（league / team_*）。複合 index 不要。
 */
import type { Firestore } from "firebase-admin/firestore";
import { parseEquippedProSkinFromUserDoc } from "@/lib/profile/profilePlanProBgVariantField";
import { userDataPlan } from "@/lib/pro/userPlanActive";
import {
  NBA_QUIZ_STREAK_BOARD_COLLECTION,
  nbaQuizStreakBoardDocId,
  nbaQuizStreakBoardTopN,
  type NbaQuizStreakBoard,
  type NbaQuizStreakRow,
  type NbaQuizStreakScope,
} from "./nbaQuizStreakTypes";

function asRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function parseRow(raw: unknown): NbaQuizStreakRow | null {
  const o = asRecord(raw);
  if (!o) return null;
  const uid = String(o.uid ?? "").trim();
  const bestStreak = Number(o.bestStreak);
  if (!uid || !Number.isFinite(bestStreak) || bestStreak < 1) return null;
  return {
    uid,
    displayName: String(o.displayName ?? "").trim() || "Player",
    handle: String(o.handle ?? "").trim() || undefined,
    photoURL:
      typeof o.photoURL === "string" && o.photoURL.trim()
        ? o.photoURL.trim()
        : null,
    bestStreak: Math.floor(bestStreak),
    updatedAtMs: Number(o.updatedAtMs) || 0,
  };
}

function parseBoard(
  raw: unknown,
  scope: NbaQuizStreakScope,
  teamId: string | null
): NbaQuizStreakBoard {
  const o = asRecord(raw);
  const rows = Array.isArray(o?.rows)
    ? o.rows.map(parseRow).filter((r): r is NbaQuizStreakRow => Boolean(r))
    : [];
  return {
    scope,
    teamId,
    rows,
    updatedAtMs: Number(o?.updatedAtMs) || 0,
  };
}

type RowChrome = Pick<
  NbaQuizStreakRow,
  "displayName" | "handle" | "photoURL" | "countryCode" | "plan" | "planProBgVariant"
>;

const CHROME_FIELDS = [
  "displayName",
  "handle",
  "photoURL",
  "countryCode",
  "plan",
  "proUntil",
  "planProBgVariant",
];
/** 板の表示用プロフィールを使い回す時間（users の読み取りを抑える） */
const CHROME_TTL_MS = 5 * 60_000;
const CHROME_CACHE_MAX = 2000;
const chromeCache = new Map<string, { at: number; chrome: RowChrome | null }>();

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

function chromeFromUser(data: Record<string, unknown>): RowChrome {
  const plan = userDataPlan(data);
  const skin = plan === "pro" ? parseEquippedProSkinFromUserDoc(data) : undefined;
  return {
    displayName: str(data.displayName) ?? str(data.handle) ?? "",
    handle: str(data.handle),
    photoURL: str(data.photoURL) ?? null,
    countryCode: str(data.countryCode)?.slice(0, 8) ?? null,
    plan,
    ...(skin ? { planProBgVariant: skin } : {}),
  };
}

/**
 * 板の行に、いまの Pro 状態・スキン・国旗・名前を載せる。返す値だけに足し、板には保存しない
 * （保存すると Pro の期限切れ後も古い表示が残る）。失敗しても板はそのまま返す。
 */
export async function enrichNbaQuizStreakRows(
  db: Firestore,
  rows: NbaQuizStreakRow[]
): Promise<NbaQuizStreakRow[]> {
  if (rows.length === 0) return rows;
  const now = Date.now();
  const missing = rows.filter((r) => {
    const hit = chromeCache.get(r.uid);
    return !hit || now - hit.at >= CHROME_TTL_MS;
  });
  if (missing.length > 0) {
    try {
      const snaps = await db.getAll(
        ...missing.map((r) => db.collection("users").doc(r.uid)),
        { fieldMask: CHROME_FIELDS }
      );
      if (chromeCache.size > CHROME_CACHE_MAX) chromeCache.clear();
      snaps.forEach((snap) => {
        chromeCache.set(snap.id, {
          at: now,
          chrome: snap.exists ? chromeFromUser(snap.data() ?? {}) : null,
        });
      });
    } catch (e) {
      console.warn("[nba-quiz-streak] enrich failed", e);
    }
  }
  return rows.map((row) => {
    const chrome = chromeCache.get(row.uid)?.chrome;
    if (!chrome) return row;
    return {
      ...row,
      ...chrome,
      displayName: chrome.displayName || row.displayName,
      handle: chrome.handle ?? row.handle,
      photoURL: chrome.photoURL ?? row.photoURL ?? null,
    };
  });
}

export async function loadNbaQuizStreakBoard(
  db: Firestore,
  scope: NbaQuizStreakScope,
  teamId?: string | null
): Promise<NbaQuizStreakBoard> {
  const tid = scope === "team" ? String(teamId ?? "").trim() || null : null;
  if (scope === "team" && !tid) {
    return { scope, teamId: null, rows: [], updatedAtMs: 0 };
  }
  const id = nbaQuizStreakBoardDocId(scope, tid);
  const snap = await db.collection(NBA_QUIZ_STREAK_BOARD_COLLECTION).doc(id).get();
  if (!snap.exists) {
    return { scope, teamId: tid, rows: [], updatedAtMs: 0 };
  }
  const board = parseBoard(snap.data(), scope, tid);
  return { ...board, rows: await enrichNbaQuizStreakRows(db, board.rows) };
}

function sortRows(rows: NbaQuizStreakRow[]): NbaQuizStreakRow[] {
  return [...rows].sort((a, b) => {
    if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
    return a.updatedAtMs - b.updatedAtMs;
  });
}

export type UpsertNbaQuizStreakInput = {
  uid: string;
  displayName: string;
  handle?: string;
  photoURL?: string | null;
  bestStreak: number;
  scope: NbaQuizStreakScope;
  teamId?: string | null;
};

export type UpsertNbaQuizStreakResult = {
  updated: boolean;
  board: NbaQuizStreakBoard;
  myRank: number | null;
  myBest: number;
};

/** 自分のベストが板より高ければ更新。同じなら名前だけ更新可 */
export async function upsertNbaQuizStreak(
  db: Firestore,
  input: UpsertNbaQuizStreakInput
): Promise<UpsertNbaQuizStreakResult> {
  const streak = Math.floor(Number(input.bestStreak));
  if (!Number.isFinite(streak) || streak < 1) {
    throw new Error("invalid_streak");
  }
  const scope = input.scope;
  const tid = scope === "team" ? String(input.teamId ?? "").trim() : "";
  if (scope === "team" && !tid) throw new Error("invalid_team");

  const docId = nbaQuizStreakBoardDocId(scope, tid || null);
  const ref = db.collection(NBA_QUIZ_STREAK_BOARD_COLLECTION).doc(docId);
  const now = Date.now();

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const prev = parseBoard(snap.data(), scope, tid || null);
    const existing = prev.rows.find((r) => r.uid === input.uid);
    const prevBest = existing?.bestStreak ?? 0;
    const improved = streak > prevBest;

    if (!improved && existing) {
      const rows = sortRows(prev.rows);
      const myRankIdx = rows.findIndex((r) => r.uid === input.uid);
      return {
        updated: false,
        board: { ...prev, rows },
        myRank: myRankIdx >= 0 ? myRankIdx + 1 : null,
        myBest: prevBest,
      };
    }

    const nextRow: NbaQuizStreakRow = {
      uid: input.uid,
      displayName: input.displayName.trim() || existing?.displayName || "Player",
      handle: input.handle?.trim() || existing?.handle,
      photoURL: input.photoURL ?? existing?.photoURL ?? null,
      bestStreak: streak,
      updatedAtMs: now,
    };
    const others = prev.rows.filter((r) => r.uid !== input.uid);
    const rows = sortRows([nextRow, ...others]).slice(
      0,
      nbaQuizStreakBoardTopN(scope)
    );
    const board: NbaQuizStreakBoard = {
      scope,
      teamId: tid || null,
      rows,
      updatedAtMs: now,
    };
    tx.set(ref, board, { merge: false });
    const myRankIdx = rows.findIndex((r) => r.uid === input.uid);
    return {
      updated: true,
      board,
      myRank: myRankIdx >= 0 ? myRankIdx + 1 : null,
      myBest: streak,
    };
  });

  return {
    ...result,
    board: {
      ...result.board,
      rows: await enrichNbaQuizStreakRows(db, result.board.rows),
    },
  };
}

export async function readUserPublicChrome(
  db: Firestore,
  uid: string
): Promise<{
  displayName: string;
  handle?: string;
  photoURL?: string | null;
}> {
  const snap = await db.collection("users").doc(uid).get();
  const d = snap.data() ?? {};
  const displayName =
    String(d.displayName ?? "").trim() ||
    String(d.handle ?? "").trim() ||
    "Player";
  const handle = String(d.handle ?? "").trim() || undefined;
  const photoURL =
    typeof d.photoURL === "string" && d.photoURL.trim()
      ? d.photoURL.trim()
      : null;
  return { displayName, handle, photoURL };
}
