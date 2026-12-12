export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { clientErrorResponse } from "@/lib/security/clientErrorResponse";
import { getNbaPublicReadDb } from "@/lib/nba/nbaPublicReadDb";
import { loadNbaDraftCapital } from "@/lib/nba/draftPicks/nbaDraftCapitalStore";

const CDN = "public, s-maxage=300, stale-while-revalidate=86400";

/**
 * GET /api/nba/draft-capital?team=PHX
 * Firestore のチーム 1 doc。無いときは 404（アプリは同梱の表に戻る）。
 */
export async function GET(req: Request) {
  try {
    const team = new URL(req.url).searchParams.get("team")?.trim() ?? "";
    if (!team || team.length > 40) {
      return NextResponse.json({ ok: false, error: "team required" }, { status: 400 });
    }
    const capital = await loadNbaDraftCapital(getNbaPublicReadDb(), team);
    if (!capital) {
      return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, capital },
      { headers: { "Cache-Control": CDN } }
    );
  } catch (e: unknown) {
    return clientErrorResponse(e, "GET /api/nba/draft-capital");
  }
}
