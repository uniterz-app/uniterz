import { getAdminDb } from "@/lib/firebaseAdmin";
import { consumeRateLimit, MINUTE_MS } from "@/lib/security/rateLimit";

type AdminWriteArea = "redemptions" | "partners" | "battles" | "ledger";

/** 認証後の手動更新だけを集計する。閲覧と定期ジョブは対象外。 */
export async function limitAdminWrite(uid: string, area: AdminWriteArea) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const result = await consumeRateLimit(
      getAdminDb(),
      { scope: "admin_write_" + area, limit: 30, windowMs: MINUTE_MS, rejectOnFailure: true },
      "uid:" + encodeURIComponent(uid)
    );
    if (result.allowed) return null;
    return Response.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { ...headers, "Retry-After": String(result.retryAfterSec) } }
    );
  } catch {
    return Response.json({ ok: false, error: "unavailable" }, { status: 503, headers });
  }
}
