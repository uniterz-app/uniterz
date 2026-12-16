export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getNbaPublicReadDb } from "@/lib/nba/nbaPublicReadDb";
import { nbaStatsSnapshotCacheControl } from "@/lib/nba/nbaStatsSnapshotCacheControl";
import { loadNbaQuizCareerKitSnapshot } from "@/lib/nba/quiz/nbaQuizCareerKitSnapshot";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

/**
 * GET /api/nba/quiz-career-kit?season=2025-26
 *
 * 認証不要。Firestore `nbaQuizCareerKit` のみ（BDL ライブ禁止）。
 * データ投入は POST /api/admin/nba-quiz-career-kit-ingest。
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const season =
      (url.searchParams.get("season") ?? CURRENT_NBA_SEASON_KEY).trim() ||
      CURRENT_NBA_SEASON_KEY;

    const payload = await loadNbaQuizCareerKitSnapshot(
      getNbaPublicReadDb(),
      season
    );

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": nbaStatsSnapshotCacheControl({
          source: payload.source,
          updatedAt: payload.updatedAt
            ? new Date(payload.updatedAt)
            : null,
        }),
      },
    });
  } catch (e) {
    console.error("[api/nba/quiz-career-kit]", e);
    return NextResponse.json(
      { ok: false, error: "internal" },
      { status: 500 }
    );
  }
}
