import type { JWSTransactionDecodedPayload } from "@apple/app-store-server-library";
import { OfferDiscountType } from "@apple/app-store-server-library";
import {
  planForProductId,
  stubProUntilForPlan,
  type ProIapPlan,
} from "@/lib/pro/iapProductIds";
import { ensureProUntilCoversFirstWeeklyReport } from "@/lib/reports/weeklyReportTrialGuarantee";
import { appleIapBundleId } from "@/lib/billing/apple/appleIapEnv";

export function proPlanTypeFromAppleProductId(
  productId: string | undefined
): ProIapPlan | null {
  if (!productId) return null;
  return planForProductId(productId);
}

export function proUntilFromAppleTransaction(
  tx: JWSTransactionDecodedPayload,
  planType: ProIapPlan,
  now = new Date()
): Date {
  const purchased = Number(tx.purchaseDate);
  const validPurchase = Number.isFinite(purchased) && purchased > 0 && purchased <= now.getTime();
  if (typeof tx.expiresDate === "number" && tx.expiresDate > 0) {
    const expiry = new Date(tx.expiresDate);
    return validPurchase && tx.offerDiscountType === OfferDiscountType.FREE_TRIAL
      ? ensureProUntilCoversFirstWeeklyReport(expiry, new Date(purchased))
      : expiry;
  }
  // 買い切りの復元は購入時のシーズンに固定する。
  return planType === "season" && validPurchase
    ? stubProUntilForPlan(planType, new Date(purchased))
    : new Date(0);
}

export function trialEndAtFromAppleTransaction(
  tx: JWSTransactionDecodedPayload
): Date | null {
  if (tx.offerDiscountType !== OfferDiscountType.FREE_TRIAL) return null;
  if (typeof tx.expiresDate === "number" && tx.expiresDate > 0) {
    return new Date(tx.expiresDate);
  }
  return null;
}

export function isAppleTransactionRevoked(
  tx: JWSTransactionDecodedPayload
): boolean {
  return typeof tx.revocationDate === "number" && tx.revocationDate > 0;
}

export function appleBundleMatches(tx: JWSTransactionDecodedPayload): boolean {
  const expected = appleIapBundleId();
  const actual = String(tx.bundleId ?? "").trim();
  return !actual || actual === expected;
}
