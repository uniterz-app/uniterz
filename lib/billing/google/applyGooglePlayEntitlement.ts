import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  applyProEntitlement,
  revokeProEntitlement,
} from "@/lib/billing/applyProEntitlement";
import {
  acknowledgeGoogleProduct,
  acknowledgeGoogleSubscription,
  fetchGoogleProductPurchase,
  fetchGoogleSubscriptionV2,
  type GoogleSubscriptionPurchaseV2,
} from "@/lib/billing/google/googlePlayApi";
import {
  googlePurchaseTokenIndexRef,
  isBillingOwnerDeleted,
  resolveUidByGooglePurchaseToken,
  PurchaseOwnerConflict,
} from "@/lib/billing/userBillingSecure";
import {
  isSubscriptionPlan,
  planForProductId,
  stubProUntilForPlan,
  type ProIapPlan,
} from "@/lib/pro/iapProductIds";
import { ensureProUntilCoversFirstWeeklyReport } from "@/lib/reports/weeklyReportTrialGuarantee";

export type ApplyGooglePlayResult =
  | { ok: true; planType: ProIapPlan; proUntil: Date }
  | {
      ok: false;
      reason:
        | "unknown_product"
        | "product_mismatch"
        | "token_owned_by_other_user"
        | "pending"
        | "not_active"
        | "revoked";
    };

function subscriptionProductId(sub: GoogleSubscriptionPurchaseV2): string {
  return String(sub.lineItems?.[0]?.productId ?? "").trim();
}

function subscriptionExpiry(sub: GoogleSubscriptionPurchaseV2): Date | null {
  const times = (sub.lineItems ?? [])
    .map((li) => (li.expiryTime ? Date.parse(li.expiryTime) : NaN))
    .filter((t) => Number.isFinite(t));
  if (times.length === 0) return null;
  return new Date(Math.max(...times));
}

/** 別ユーザーに紐付いたトークンの使い回しを拒否（linkedPurchaseToken の旧持ち主は同一人物として許可） */
async function tokenOwnerConflict(
  db: Firestore,
  uid: string,
  purchaseToken: string
): Promise<boolean> {
  const owner = await resolveUidByGooglePurchaseToken(db, purchaseToken);
  if (owner == null || owner === uid) return false;
  return !(await isBillingOwnerDeleted(db, owner));
}

async function grantGooglePro(
  db: Firestore,
  uid: string,
  planType: ProIapPlan,
  proUntil: Date,
  purchaseToken: string,
  cancelAtPeriodEnd: boolean,
  linked?: string
): Promise<boolean> {
  return applyProEntitlement(db, uid, {
    match: linked === undefined ? undefined : { provider: "google", id: purchaseToken, linked },
    planType,
    proUntil,
    cancelAtPeriodEnd,
    billing: {
      billingProvider: "google",
      googlePurchaseToken: purchaseToken,
      nextPlanType: null,
    },
  });
}

/** 今の課金元がこのトークンのときだけ Free に落とす（Stripe / Apple / 別トークンの Pro を巻き込まない） */
export async function revokeGoogleProIfCurrent(
  db: Firestore,
  uid: string,
  purchaseToken: string
): Promise<boolean> {
  return revokeProEntitlement(db, uid, { provider: "google", id: purchaseToken });
}

async function applySubscription(
  db: Firestore,
  uid: string,
  purchaseToken: string,
  expectedProductId: string | null
): Promise<ApplyGooglePlayResult> {
  const sub = await fetchGoogleSubscriptionV2(purchaseToken);
  const productId = subscriptionProductId(sub);
  if (expectedProductId && productId && productId !== expectedProductId) {
    return { ok: false, reason: "product_mismatch" };
  }
  const planType = planForProductId(productId);
  if (!planType || !isSubscriptionPlan(planType)) return { ok: false, reason: "unknown_product" };

  const state = sub.subscriptionState;
  const expiry = subscriptionExpiry(sub);
  const now = new Date();

  if (state === "SUBSCRIPTION_STATE_PENDING") {
    return { ok: false, reason: "pending" };
  }

  const stillEntitled =
    state === "SUBSCRIPTION_STATE_ACTIVE" ||
    state === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" ||
    (state === "SUBSCRIPTION_STATE_CANCELED" && expiry != null && expiry > now);

  if (!stillEntitled || !expiry || expiry <= now) {
    await revokeGoogleProIfCurrent(db, uid, purchaseToken);
    return { ok: false, reason: "not_active" };
  }

  const autoRenew = sub.lineItems?.[0]?.autoRenewingPlan?.autoRenewEnabled;
  const cancelAtPeriodEnd =
    state === "SUBSCRIPTION_STATE_CANCELED" || autoRenew === false;
  const started = Date.parse(sub.startTime ?? "");
  const proUntil = Number.isFinite(started) && started <= now.getTime()
    ? ensureProUntilCoversFirstWeeklyReport(expiry, new Date(started))
    : expiry;

  const applied = await grantGooglePro(db, uid, planType, proUntil, purchaseToken, cancelAtPeriodEnd,
    expectedProductId === null ? (sub.linkedPurchaseToken ?? "") : undefined);
  if (!applied) return { ok: false, reason: "not_active" };
  const ackProductId = productId || expectedProductId;
  if (sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING" && ackProductId) {
    await acknowledgeGoogleSubscription(ackProductId, purchaseToken).catch((e) => {
      console.warn("[google-play] subscription acknowledge failed", e);
    });
  }
  return { ok: true, planType, proUntil };
}

async function applyOneTime(
  db: Firestore,
  uid: string,
  productId: string,
  purchaseToken: string
): Promise<ApplyGooglePlayResult> {
  const planType = planForProductId(productId);
  if (planType !== "season") return { ok: false, reason: "unknown_product" };

  const purchase = await fetchGoogleProductPurchase(productId, purchaseToken);
  if (purchase.purchaseState === 2) return { ok: false, reason: "pending" };
  if (purchase.purchaseState !== 0) {
    await revokeGoogleProIfCurrent(db, uid, purchaseToken);
    return { ok: false, reason: "revoked" };
  }

  const purchasedAt = new Date(Number(purchase.purchaseTimeMillis));
  if (!(purchasedAt.getTime() > 0 && purchasedAt.getTime() <= Date.now())) {
    return { ok: false, reason: "not_active" };
  }
  const proUntil = stubProUntilForPlan(planType, purchasedAt);
  if (proUntil.getTime() <= Date.now()) return { ok: false, reason: "not_active" };
  const applied = await grantGooglePro(db, uid, planType, proUntil, purchaseToken, false);
  if (!applied) return { ok: false, reason: "not_active" };
  if (purchase.acknowledgementState === 0) {
    await acknowledgeGoogleProduct(productId, purchaseToken).catch((e) => {
      console.warn("[google-play] product acknowledge failed", e);
    });
  }
  return { ok: true, planType, proUntil };
}

/** アプリからの購入確認：Google Play に照会してから users.plan を更新 */
export async function verifyAndApplyGooglePurchase(
  db: Firestore,
  uid: string,
  productId: string,
  purchaseToken: string
): Promise<ApplyGooglePlayResult> {
  try {
    const planType = planForProductId(productId);
    if (!planType) return { ok: false, reason: "unknown_product" };
    if (await tokenOwnerConflict(db, uid, purchaseToken)) {
      return { ok: false, reason: "token_owned_by_other_user" };
    }
    const result = isSubscriptionPlan(planType)
      ? await applySubscription(db, uid, purchaseToken, productId)
      : await applyOneTime(db, uid, productId, purchaseToken);
    if (!result.ok && result.reason === "pending") {
      /** 支払い完了の RTDN（アプリが閉じていても届く）で持ち主を引けるよう先に索引だけ置く */
      const ref = googlePurchaseTokenIndexRef(db, purchaseToken);
      await db.runTransaction(async tx => {
        const index = await tx.get(ref);
        const owner = index.get("uid");
        if (owner && owner !== uid) {
          const prior = await tx.get(db.doc(`users/${owner}`));
          if (prior.exists && prior.get("deletedAt") == null) throw new PurchaseOwnerConflict();
        }
        tx.set(ref, { uid, pending: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      });
    }
    return result;
  } catch (err) {
    if (err instanceof PurchaseOwnerConflict) return { ok: false, reason: "token_owned_by_other_user" };
    throw err;
  }
}

/** RTDN から：保留だった一回払いの支払い完了などを反映 */
export async function refreshGoogleOneTimeByToken(
  db: Firestore,
  productId: string,
  purchaseToken: string
): Promise<ApplyGooglePlayResult | { ok: false; reason: "uid_not_found" }> {
  const uid = await resolveUidByGooglePurchaseToken(db, purchaseToken);
  if (!uid) return { ok: false, reason: "uid_not_found" };
  return applyOneTime(db, uid, productId, purchaseToken);
}

/** RTDN から：トークンの持ち主を引いて定期購入の最新状態を反映 */
export async function refreshGoogleSubscriptionByToken(
  db: Firestore,
  purchaseToken: string
): Promise<ApplyGooglePlayResult | { ok: false; reason: "uid_not_found" }> {
  let uid = await resolveUidByGooglePurchaseToken(db, purchaseToken);
  if (!uid) {
    // 再登録・プラン変更では新トークンが linkedPurchaseToken で旧トークンを指す
    const sub = await fetchGoogleSubscriptionV2(purchaseToken);
    const linked = String(sub.linkedPurchaseToken ?? "").trim();
    if (linked) uid = await resolveUidByGooglePurchaseToken(db, linked);
  }
  if (!uid) return { ok: false, reason: "uid_not_found" };
  return applySubscription(db, uid, purchaseToken, null);
}
