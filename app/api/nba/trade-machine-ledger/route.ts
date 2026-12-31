export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { clientErrorResponse } from "@/lib/security/clientErrorResponse";
import { getNbaPublicReadDb } from "@/lib/nba/nbaPublicReadDb";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import {
  loadNbaTradeMachineLedgerSnapshot,
  publicNbaTradeMachineLedgerPayload,
} from "@/lib/nba/tradeMachine/nbaTradeMachineLedgerSnapshot";

const CDN = "public, s-maxage=60, stale-while-revalidate=300";

function etagOf(updatedAtMs: number | null): string {
  return updatedAtMs != null && updatedAtMs > 0 ? `"${updatedAtMs}"` : '"0"';
}

/**
 * GET /api/nba/trade-machine-ledger
 * Firestore 1 doc。BDL なし。
 */
export async function GET(req: Request) {
  try {
    const doc = await loadNbaTradeMachineLedgerSnapshot(
      getNbaPublicReadDb(),
      CURRENT_NBA_SEASON_KEY
    );
    const payload = publicNbaTradeMachineLedgerPayload(
      doc,
      CURRENT_NBA_SEASON_KEY
    );
    const etag = etagOf(payload.updatedAtMs);
    const headers = { "Cache-Control": CDN, ETag: etag };
    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers });
    }
    return NextResponse.json(payload, { headers });
  } catch (e) {
    return clientErrorResponse(e, "GET /api/nba/trade-machine-ledger");
  }
}
