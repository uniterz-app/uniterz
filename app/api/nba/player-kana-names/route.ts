export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getNbaPublicReadDb } from "@/lib/nba/nbaPublicReadDb";
import { nbaStatsSnapshotCacheControl } from "@/lib/nba/nbaStatsSnapshotCacheControl";
import { loadNbaPlayerKanaNamesApiPayload } from "@/lib/nba/ask/loadNbaPlayerKanaNamesApi";

/**
 * GET /api/nba/player-kana-names
 *
 * 認証不要。Firestore `nbaPlayerKanaNames` + EXTRA（BDL ライブ禁止）。
 * クイズの選手名サジェスト（カタカナ入力）用。
 */
export async function GET() {
  try {
    const payload = await loadNbaPlayerKanaNamesApiPayload(
      getNbaPublicReadDb()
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
    console.error("[api/nba/player-kana-names]", e);
    return NextResponse.json(
      { ok: false, error: "internal" },
      { status: 500 }
    );
  }
}
