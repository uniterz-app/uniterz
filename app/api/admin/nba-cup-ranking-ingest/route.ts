export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { checkJobSecret } from "@/lib/security/assertJobSecret";
import { writeNbaCupRankingSnapshots } from "@/lib/rankings/server/writeNbaCupRankingSnapshots";

/**
 * POST /api/admin/nba-cup-ranking-ingest
 * ノックアウト試合日のピックアップ日次から CUP ランキングスナップショットを書く。
 */
export async function POST(req: Request) {
  try {
    if (!checkJobSecret(req)) {
      await requireAdminUid(req);
    }

    const cup = await writeNbaCupRankingSnapshots(new Date(), "cup");
    const christmas = await writeNbaCupRankingSnapshots(new Date(), "christmas");
    const result = { ok: true as const, cup, christmas };
    revalidateTag("period-ranking", {});
    revalidateTag("cumulative-ranking", {});
    return NextResponse.json(result);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "unauthorized" || msg === "forbidden") {
      return NextResponse.json({ ok: false, error: msg }, { status: 401 });
    }
    console.error("[nba-cup-ranking-ingest]", e);
    return NextResponse.json(
      { ok: false, error: "ingest_failed", message: msg },
      { status: 500 }
    );
  }
}
