export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { checkJobSecret } from "@/lib/security/assertJobSecret";
import { revalidateNbaDocCache } from "@/lib/nba/nbaPublicReadDb";
import { writeNbaDraftCapitalSnapshot } from "@/lib/nba/draftPicks/nbaDraftCapitalStore";

/**
 * POST /api/admin/nba-draft-capital-ingest
 * コードの指名権表をチームごとの Firestore doc に写す。
 */
export async function POST(req: Request) {
  try {
    if (!checkJobSecret(req)) await requireAdminUid(req);
    const result = await writeNbaDraftCapitalSnapshot(getAdminDb());
    revalidateNbaDocCache(["nbaDraftCapital"]);
    return NextResponse.json({ ok: true, ...result });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "unauthorized" || msg === "forbidden") {
      return NextResponse.json({ ok: false, error: msg }, { status: 401 });
    }
    console.error("[nba-draft-capital-ingest]", e);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
