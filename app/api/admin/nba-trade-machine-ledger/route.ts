import { limitAdminWrite } from "@/lib/admin/limitAdminWrite";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { checkJobSecret } from "@/lib/security/assertJobSecret";
import { revalidateNbaDocCache } from "@/lib/nba/nbaPublicReadDb";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import {
  loadNbaTradeMachineLedgerSnapshot,
  publicNbaTradeMachineLedgerPayload,
  writeNbaTradeMachineLedgerSnapshot,
} from "@/lib/nba/tradeMachine/nbaTradeMachineLedgerSnapshot";

function seasonFrom(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  return /^\d{4}-\d{2}$/.test(s) ? s : CURRENT_NBA_SEASON_KEY;
}

function errorResponse(e: unknown, tag: string) {
  const msg = e instanceof Error ? e.message : String(e);
  const status = Number((e as { status?: unknown } | null)?.status);
  if (msg === "unauthorized" || msg === "forbidden") {
    return NextResponse.json({ ok: false, error: msg }, { status: 401 });
  }
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
  console.error(`[nba-trade-machine-ledger] ${tag}`, e);
  return NextResponse.json({ ok: false, error: msg }, { status: 500 });
}

/**
 * GET /api/admin/nba-trade-machine-ledger?season=2025-26
 * POST { seasonKey?, asOfJst?, teams }
 */
export async function GET(req: Request) {
  try {
    await requireAdminUid(req);
    const url = new URL(req.url);
    const season = seasonFrom(url.searchParams.get("season"));
    const doc = await loadNbaTradeMachineLedgerSnapshot(getAdminDb(), season);
    const payload = publicNbaTradeMachineLedgerPayload(doc, season);
    return NextResponse.json({
      ok: true,
      ...payload,
    });
  } catch (e) {
    return errorResponse(e, "GET");
  }
}

export async function POST(req: Request) {
  try {
    const actorUid = checkJobSecret(req) ? undefined : await requireAdminUid(req);
    const limited = actorUid === undefined ? null : await limitAdminWrite(actorUid, "ledger");
    if (limited) return limited;
    const body = (await req.json().catch(() => ({}))) as {
      seasonKey?: string;
      asOfJst?: string;
      teams?: unknown;
      seed?: boolean;
    };
    const seasonKey = seasonFrom(body.seasonKey);
    const doc = await writeNbaTradeMachineLedgerSnapshot(getAdminDb(), {
      seasonKey,
      asOfJst: body.asOfJst,
      teams: body.teams,
      seed: body.seed === true,
      actorUid,
    });
    revalidateNbaDocCache(["nbaTradeMachineLedger"]);
    return NextResponse.json({
      ok: true,
      season: doc.seasonKey,
      asOfJst: doc.asOfJst,
      updatedAtMs: doc.updatedAtMs,
      teamCount: doc.teams.length,
    });
  } catch (e) {
    return errorResponse(e, "POST");
  }
}
