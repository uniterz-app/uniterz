import { PurchaseOwnerConflict } from "@/lib/billing/userBillingSecure";
import type { Firestore } from "firebase-admin/firestore";
import type { JWSTransactionDecodedPayload } from "@apple/app-store-server-library";
import {
  applyProEntitlement,
  revokeProEntitlement,
} from "@/lib/billing/applyProEntitlement";
import {
  appleBundleMatches,
  isAppleTransactionRevoked,
  proPlanTypeFromAppleProductId,
  proUntilFromAppleTransaction,
  trialEndAtFromAppleTransaction,
} from "@/lib/billing/apple/proUntilFromAppleTransaction";

export type ApplyAppleTransactionResult =
  | { ok: true; planType: string; proUntil: Date }
  | { ok: false; reason: string };

/** 検証済み Apple transaction から entitlement を反映 */
export async function applyAppleTransactionEntitlement(
  db: Firestore,
  uid: string,
  tx: JWSTransactionDecodedPayload,
  opts?: { cancelAtPeriodEnd?: boolean; notification?: boolean; graceUntil?: number }
): Promise<ApplyAppleTransactionResult> {
  if (!appleBundleMatches(tx)) {
    return { ok: false, reason: "bundle_mismatch" };
  }

  const productId = String(tx.productId ?? "").trim();
  const planType = proPlanTypeFromAppleProductId(productId);
  if (!planType) {
    return { ok: false, reason: "unknown_product" };
  }

  const originalTransactionId = String(tx.originalTransactionId ?? "").trim();
  const transactionId = String(tx.transactionId ?? "").trim();
  if (!originalTransactionId || !transactionId) return { ok: false, reason: "invalid_transaction" };
  const match = { provider: "apple" as const, id: originalTransactionId, maxPurchaseMs: tx.purchaseDate };
  if (isAppleTransactionRevoked(tx)) {
    await revokeProEntitlement(db, uid, { ...match, transactionId });
    return { ok: false, reason: "revoked" };
  }

  const proUntil = opts?.graceUntil ? new Date(opts.graceUntil) : proUntilFromAppleTransaction(tx, planType);
  if (!(proUntil.getTime() > Date.now())) return { ok: false, reason: "expired" };
  try {
    const applied = await applyProEntitlement(db, uid, {
      planType, proUntil,
      match: opts?.notification ? match : undefined,
      cancelAtPeriodEnd: opts?.cancelAtPeriodEnd ?? false,
      trialEndAt: trialEndAtFromAppleTransaction(tx),
      billing: {
        billingProvider: "apple",
        appleOriginalTransactionId: originalTransactionId,
        appleTransactionId: transactionId,
        applePurchaseMs: tx.purchaseDate ?? null,
        nextPlanType: null,
      },
    });
    if (!applied) return { ok: false, reason: "stale_transaction" };
  } catch (err) {
    if (err instanceof PurchaseOwnerConflict) return { ok: false, reason: "transaction_owned_by_other_user" };
    throw err;
  }

  return { ok: true, planType, proUntil };
}

export async function applyAppleTransactionEntitlementByOriginalTxId(
  db: Firestore,
  originalTransactionId: string,
  tx: JWSTransactionDecodedPayload,
  opts?: { cancelAtPeriodEnd?: boolean; notification?: boolean; graceUntil?: number }
): Promise<ApplyAppleTransactionResult | { ok: false; reason: "uid_not_found" }> {
  const { resolveUidByAppleOriginalTransactionId } = await import(
    "@/lib/billing/userBillingSecure"
  );
  const uid = await resolveUidByAppleOriginalTransactionId(
    db,
    originalTransactionId
  );
  if (!uid) return { ok: false, reason: "uid_not_found" };
  return applyAppleTransactionEntitlement(db, uid, tx, { ...opts, notification: true });
}
