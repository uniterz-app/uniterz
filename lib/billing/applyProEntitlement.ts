import { Timestamp, type Firestore } from "firebase-admin/firestore";
import {
  writeUserBillingSecure,
  patchCurrentBilling,
  type BillingMatch,
  type UserBillingSecureFields,
} from "@/lib/billing/userBillingSecure";
import type { ProIapPlan } from "@/lib/pro/iapProductIds";
import { revalidateRankingUserFields } from "@/lib/rankings/rankingCommentCache";
import { userDataIsPro } from "@/lib/pro/userPlanActive";

export type ApplyProEntitlementInput = {
  planType: ProIapPlan | string;
  proUntil: Date;
  cancelAtPeriodEnd?: boolean;
  billing?: UserBillingSecureFields;
  trialEndAt?: Date | null;
  match?: BillingMatch;
};

/** 購入・更新後に users.plan を Pro へ（Stripe / IAP 共通） */
export async function applyProEntitlement(
  db: Firestore,
  uid: string,
  input: ApplyProEntitlementInput
): Promise<boolean> {
  if (!Number.isFinite(input.proUntil.getTime()) || input.proUntil.getTime() <= Date.now()) return false;
  const cancelAtPeriodEnd = input.cancelAtPeriodEnd ?? false;
  const userPatch: Record<string, unknown> = {
    plan: "pro",
    planType: input.planType,
    proUntil: Timestamp.fromDate(input.proUntil),
    cancelAtPeriodEnd,
    updatedAt: new Date(),
  };
  userPatch.trialEndAt = input.trialEndAt ? Timestamp.fromDate(input.trialEndAt) : null;
  const result = await writeUserBillingSecure(db, uid, input.billing ?? {}, userPatch, input.match);
  if (!result.applied) return false;
  if (!userDataIsPro(result.before)) revalidateRankingUserFields();

  try {
    const { ensureUserPlanStartDate } = await import(
      "@/lib/pro/ensureUserPlanStartDate"
    );
    await ensureUserPlanStartDate(db, uid);
  } catch (err) {
    console.warn("[applyProEntitlement] planStartDate ensure failed:", err);
  }

  try {
    const { applyProSkinUnlocksAfterProUpgrade } = await import(
      "@/lib/profile/applyProSkinUnlocksAfterProUpgrade"
    );
    await applyProSkinUnlocksAfterProUpgrade(db, uid);
  } catch (err) {
    console.warn("[applyProEntitlement] pro-skin upgrade merge failed:", err);
  }
  return true;
}

/** 対象契約の失効・返金のみ Free に反映。 */
export async function revokeProEntitlement(
  db: Firestore, uid: string, match: BillingMatch
): Promise<boolean> {
  const applied = await patchCurrentBilling(db, uid, match, {
    plan: "free", planType: null, proUntil: null, cancelAtPeriodEnd: false,
    trialEndAt: null, updatedAt: new Date(),
  });
  if (applied) revalidateRankingUserFields();
  return applied;
}
