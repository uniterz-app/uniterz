export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getNbaPublicReadDb } from "@/lib/nba/nbaPublicReadDb";
import {
  loadNbaCupBracket,
  nbaCupBracketCacheControl,
  normalizeCupBracketSeasonKey,
} from "@/lib/nba/cupBracket/loadNbaCupBracket";

/**
 * GET /api/nba/cup-bracket?season=2026-27
 * Firestore `nbaCupBracket/{season}` のみ（BDL ライブなし）。
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const season = normalizeCupBracketSeasonKey(url.searchParams.get("season"));

    const cached = unstable_cache(
      async () => loadNbaCupBracket(getNbaPublicReadDb(), season),
      ["nba-cup-bracket", season],
      { revalidate: 120, tags: ["nba-cup-bracket", `nba-cup-bracket:${season}`] }
    );

    const payload = await cached();
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": nbaCupBracketCacheControl(),
      },
    });
  } catch (e: unknown) {
    console.error("[api/nba/cup-bracket]", e);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}
