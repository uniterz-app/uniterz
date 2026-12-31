import type { Auth } from "firebase-admin/auth";
import { isDeepStrictEqual } from "node:util";
import { ADMIN_CLAIM, hasAdminClaim, isAdminAllowlistedUid } from "./adminAllowlist";

type AdminAuth = Pick<Auth, "getUser" | "setCustomUserClaims" | "revokeRefreshTokens">;

export function parseRevocation(args: string[], project: string | undefined) {
  const [target, remaining, flag, confirmation] = args;
  if (!project || !/^[a-z0-9-]+$/.test(project)) throw Error("invalid-project");
  if (![target, remaining].every(uid => uid && /^[A-Za-z0-9_-]{1,128}$/.test(uid))
      || target === remaining) throw Error("two-distinct-uids-required");
  if (args.length === 2) return { target, remaining, apply: false };
  if (args.length !== 4 || flag !== "--apply" || confirmation !== project + "/" + target)
    throw Error("invalid-confirmation");
  return { target, remaining, apply: true };
}

// Server-side operator tool only. Never expose this as a client endpoint.
export async function revokeAdmin(
  auth: AdminAuth,
  { target, remaining, apply }: ReturnType<typeof parseRevocation>,
) {
  if (target === remaining || isAdminAllowlistedUid(target)) throw Error("protected-target");
  if (!isAdminAllowlistedUid(remaining)) throw Error("unlisted-remaining-admin");
  const keeper = await auth.getUser(remaining);
  if (keeper.uid !== remaining || keeper.disabled || !hasAdminClaim(keeper.customClaims))
    throw Error("remaining-admin-not-active");

  const user = await auth.getUser(target);
  if (user.uid !== target || !hasAdminClaim(user.customClaims)) throw Error("target-not-admin");
  if (!apply) return "dry-run";

  const next = { ...user.customClaims };
  delete next[ADMIN_CLAIM];
  await auth.setCustomUserClaims(target, next);
  try {
    await auth.revokeRefreshTokens(target);
    const updated = await auth.getUser(target);
    if (updated.uid !== target || !isDeepStrictEqual(updated.customClaims ?? {}, next))
      throw Error("unexpected-claims");
  } catch {
    throw Error("claims-written-check-session-and-claims");
  }
  return "revoked";
}
