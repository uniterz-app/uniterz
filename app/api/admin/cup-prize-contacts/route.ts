/**
 * NBA Cup KO 賞品連絡用: 期間ランキング上位の登録メール。
 * 認証: Admin Bearer、または当日キー（FIREBASE_PRIVATE_KEY 由来・クエリ k=）。
 * 使い終わったらこのルートを消してよい。
 */
export const runtime = "nodejs";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { checkJobSecret } from "@/lib/security/assertJobSecret";
import { timingSafeEqualString } from "@/lib/security/timingSafeEqualString";

const DOC = "period_ranking_snapshots/nba_cup_2026-12-ko_totalPoints";

function normalizePrivateKey(raw: string): string {
  return raw.trim().replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();
}

/** ローカルと同じ式で当日キーを出す */
function cupPrizeContactsDayKey(privateKey: string, dayIso = ""): string {
  const day = dayIso || new Date().toISOString().slice(0, 10);
  return createHash("sha256")
    .update(`cup-prize-contacts:${day}:${normalizePrivateKey(privateKey)}`)
    .digest("hex")
    .slice(0, 40);
}

function authorized(req: Request): boolean {
  if (checkJobSecret(req)) return true;
  const url = new URL(req.url);
  const k = url.searchParams.get("k")?.trim() || "";
  const pk = process.env.FIREBASE_PRIVATE_KEY || "";
  if (!k || !pk) return false;
  const expected = cupPrizeContactsDayKey(pk);
  return timingSafeEqualString(k, expected);
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) {
      await requireAdminUid(req);
    }

    const url = new URL(req.url);
    const topN = Math.max(
      1,
      Math.min(30, Number(url.searchParams.get("n") ?? 15) || 15)
    );

    const db = getAdminDb();
    const auth = getAdminAuth();
    const snap = await db.doc(DOC).get();
    if (!snap.exists) {
      return NextResponse.json(
        { ok: false, error: "snapshot_missing", doc: DOC },
        { status: 404 }
      );
    }
    const data = snap.data() as {
      rows?: Array<Record<string, unknown>>;
      participantCount?: unknown;
      snapshotDateKey?: unknown;
      updatedAt?: { toMillis?: () => number };
    };
    const byRank = [...(data.rows ?? [])]
      .filter((r) => Number(r.rank) >= 1 && String(r.uid ?? ""))
      .sort(
        (a, b) =>
          Number(a.rank) - Number(b.rank) ||
          String(a.uid).localeCompare(String(b.uid))
      )
      .slice(0, topN);

    const rows = [];
    for (const r of byRank) {
      const uid = String(r.uid ?? "");
      let email = "";
      let emailVerified: boolean | null = null;
      let authErr = "";
      try {
        const u = await auth.getUser(uid);
        email = u.email ?? "";
        emailVerified = u.emailVerified ?? null;
      } catch (e) {
        authErr = e instanceof Error ? e.message : String(e);
      }
      const displayName =
        (typeof r.displayName === "string" && r.displayName) ||
        (typeof r.handle === "string" && r.handle) ||
        "";
      rows.push({
        rank: Number(r.rank) || 0,
        points: Number(r.totalPoints) || 0,
        posts: Number(r.totalPosts) || 0,
        scorerHits: Number(r.totalGoalScorerHits) || 0,
        uid,
        displayName,
        email,
        emailVerified,
        ...(authErr ? { authErr } : {}),
      });
    }

    return NextResponse.json({
      ok: true,
      doc: DOC,
      snapshotDateKey: data.snapshotDateKey ?? null,
      participantCount: data.participantCount ?? null,
      updatedAtMs:
        typeof data.updatedAt?.toMillis === "function"
          ? data.updatedAt.toMillis()
          : null,
      count: rows.length,
      rows,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "unauthorized" || msg === "forbidden") {
      return NextResponse.json({ ok: false, error: msg }, { status: 401 });
    }
    console.error("[cup-prize-contacts]", e);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
