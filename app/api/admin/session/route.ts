import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin/requireAdminUid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  try {
    const { claimSynced } = await requireAdminSession(req);
    return NextResponse.json({ ok: true, admin: true, claimSynced }, { headers });
  } catch (error) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 403) {
      return NextResponse.json(
        { ok: false, admin: false, error: "forbidden" },
        { status: 403, headers }
      );
    }
    if (status === 401) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers });
    }
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 500, headers });
  }
}
