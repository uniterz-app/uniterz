/**
 * クイズ連勝ランキング。
 * GET  ?scope=league|team&teamId= — ボード
 * POST Bearer + { streak, teamId? } — ベスト更新
 */
import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "@/lib/nba/nbaConferenceTeams";
import {
  loadNbaQuizStreakBoard,
  readUserPublicChrome,
  upsertNbaQuizStreak,
} from "@/lib/nba/quiz/nbaQuizStreakServer";
import type { NbaQuizStreakScope } from "@/lib/nba/quiz/nbaQuizStreakTypes";
import { clientErrorResponse } from "@/lib/security/clientErrorResponse";

export const runtime = "nodejs";

const TEAM_IDS = new Set<string>([...NBA_EAST_TEAM_IDS, ...NBA_WEST_TEAM_IDS]);

async function requireUid(req: Request): Promise<string> {
  const authz =
    req.headers.get("authorization") ?? req.headers.get("Authorization");
  const token = authz?.startsWith("Bearer ") ? authz.slice(7) : null;
  if (!token) throw new Error("unauthorized");
  const decoded = await getAdminAuth().verifyIdToken(token);
  return decoded.uid;
}

function parseScope(raw: string | null): NbaQuizStreakScope {
  return raw === "team" ? "team" : "league";
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const scope = parseScope(url.searchParams.get("scope"));
    const teamId = String(url.searchParams.get("teamId") ?? "").trim();
    if (scope === "team") {
      if (!teamId || !TEAM_IDS.has(teamId)) {
        return NextResponse.json(
          { ok: false, error: "invalid_team" },
          { status: 400 }
        );
      }
    }
    const board = await loadNbaQuizStreakBoard(
      getAdminDb(),
      scope,
      scope === "team" ? teamId : null
    );
    return NextResponse.json(
      { ok: true, board },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (e: unknown) {
    return clientErrorResponse(e, "GET /api/nba/quiz-streak");
  }
}

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const body = (await req.json().catch(() => null)) as {
      streak?: unknown;
      teamId?: unknown;
    } | null;
    const streak = Math.floor(Number(body?.streak));
    if (!Number.isFinite(streak) || streak < 1 || streak > 10_000) {
      return NextResponse.json(
        { ok: false, error: "invalid_streak" },
        { status: 400 }
      );
    }
    const teamId = String(body?.teamId ?? "").trim();
    const scope: NbaQuizStreakScope = teamId ? "team" : "league";
    if (scope === "team" && !TEAM_IDS.has(teamId)) {
      return NextResponse.json(
        { ok: false, error: "invalid_team" },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const chrome = await readUserPublicChrome(db, uid);
    const result = await upsertNbaQuizStreak(db, {
      uid,
      displayName: chrome.displayName,
      handle: chrome.handle,
      photoURL: chrome.photoURL,
      plan: chrome.plan,
      planProBgVariant: chrome.planProBgVariant,
      bestStreak: streak,
      scope,
      teamId: scope === "team" ? teamId : null,
    });

    return NextResponse.json(
      {
        ok: true,
        updated: result.updated,
        myRank: result.myRank,
        myBest: result.myBest,
        board: result.board,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "unauthorized") {
      return NextResponse.json(
        { ok: false, error: "unauthorized" },
        { status: 401 }
      );
    }
    return clientErrorResponse(e, "POST /api/nba/quiz-streak");
  }
}
