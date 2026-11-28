export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { revalidateNbaDocCache } from "@/lib/nba/nbaPublicReadDb";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { checkJobSecret } from "@/lib/security/assertJobSecret";
import { ingestNbaCupStandings } from "@/lib/nba/ingest/nbaCupStandingsIngest";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

/**
 * POST /api/admin/nba-cup-standings-ingest
 * games（istStage）または BDL IST → Firestore `nbaCupStandings/{seasonKey}`。
 * body: { seasonKey?: "2026-27" }
 */
export async function POST(req: Request) {
  try {
    if (!checkJobSecret(req)) {
      await requireAdminUid(req);
    }

    const body = (await req.json().catch(() => ({}))) as {
      seasonKey?: string;
    };
    const seasonKey =
      typeof body.seasonKey === "string" && body.seasonKey.trim()
        ? body.seasonKey.trim()
        : CURRENT_NBA_SEASON_KEY;

    const result = await ingestNbaCupStandings(getAdminDb(), { seasonKey });
    revalidateNbaDocCache(["nbaCupStandings"]);
    // GET /api/nba/cup-standings の unstable_cache
    revalidateTag("nba-cup-standings", { expire: 0 });
    revalidateTag(`nba-cup-standings:${seasonKey}`, { expire: 0 });
    return NextResponse.json(result);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "unauthorized" || msg === "forbidden") {
      return NextResponse.json({ ok: false, error: msg }, { status: 401 });
    }
    console.error("[nba-cup-standings-ingest]", e);
    return NextResponse.json(
      { ok: false, error: "ingest_failed", message: msg },
      { status: 500 }
    );
  }
}
