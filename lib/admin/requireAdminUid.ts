import { getAdminAuth } from "@/lib/firebaseAdmin";
import {
  hasAdminClaim,
  isAdminAllowlistedUid,
} from "@/lib/admin/adminAllowlist";
import { ensureAdminCustomClaims } from "@/lib/admin/ensureAdminCustomClaims";

export async function requireAdminSession(req: Request) {
  const authz =
    req.headers.get("authorization") || req.headers.get("Authorization");
  const token = authz?.startsWith("Bearer ") ? authz.slice(7) : null;
  if (!token) {
    const err = new Error("unauthorized");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  const auth = getAdminAuth();
  let decoded: Awaited<ReturnType<typeof auth.verifyIdToken>>;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch {
    const err = new Error("unauthorized");
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  const claims = decoded as unknown as Record<string, unknown>;

  if (hasAdminClaim(claims)) {
    return { uid: decoded.uid, claimSynced: false };
  }

  // 移行期: 許可リストなら claim を付与して通す（次回から claim のみで可）
  if (isAdminAllowlistedUid(decoded.uid)) {
    const synced = await ensureAdminCustomClaims(auth, decoded.uid);
    if (synced.admin) return { uid: decoded.uid, claimSynced: synced.refreshed };
  }

  const err = new Error("forbidden");
  (err as Error & { status?: number }).status = 403;
  throw err;
}

export async function requireAdminUid(req: Request): Promise<string> {
  return (await requireAdminSession(req)).uid;
}
