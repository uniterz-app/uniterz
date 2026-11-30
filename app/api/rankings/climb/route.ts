import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import { loadWeeklyScoreClimb } from "@/lib/rankings/server/loadWeeklyScoreClimb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireUid(req: Request): Promise<string> {
  const authz = req.headers.get("authorization") ?? req.headers.get("Authorization");
  const token = authz?.startsWith("Bearer ") ? authz.slice(7) : null;
  if (!token) throw new Error("unauthorized");
  const decoded = await getAdminAuth().verifyIdToken(token);
  return decoded.uid;
}

/** ログイン中のユーザーの、PICK UP 週間スコアの順位演出。 */
export async function GET(req: Request) {
  try {
    const uid = await requireUid(req);
    const climb = await loadWeeklyScoreClimb(uid);
    return NextResponse.json(
      { ok: true, ...climb },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "unauthorized") {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    console.error("[rankings/climb]", e);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
