import {
  NotificationTypeV2,
  Subtype,
  type ResponseBodyV2DecodedPayload,
} from "@apple/app-store-server-library";
import type { Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebaseAdmin";
import {
  verifyAndDecodeAppleNotificationJws,
  verifyAndDecodeAppleRenewalInfoJws,
  verifyAndDecodeAppleTransactionJws,
} from "@/lib/billing/apple/appleSignedDataVerifier";
import {
  applyAppleTransactionEntitlement,
  applyAppleTransactionEntitlementByOriginalTxId,
} from "@/lib/billing/apple/applyAppleTransactionEntitlement";
import { revokeProEntitlement } from "@/lib/billing/applyProEntitlement";
import { resolveUidByAppleOriginalTransactionId, patchCurrentBilling } from "@/lib/billing/userBillingSecure";

async function decodeTxFromNotification(
  notification: ResponseBodyV2DecodedPayload
) {
  const signed = notification.data?.signedTransactionInfo;
  if (!signed) return null;
  const { tx } = await verifyAndDecodeAppleTransactionJws(signed);
  return tx;
}

async function decodeRenewalAutoRenewStatus(
  notification: ResponseBodyV2DecodedPayload
): Promise<boolean | null> {
  const signed = notification.data?.signedRenewalInfo;
  if (!signed) return null;
  try {
    const { renewal } = await verifyAndDecodeAppleRenewalInfoJws(signed);
    if (typeof renewal.autoRenewStatus === "number") {
      return renewal.autoRenewStatus === 1;
    }
  } catch {
    return null;
  }
  return null;
}

export async function handleAppleServerNotification(
  signedPayload: string,
  db: Firestore = getAdminDb()
): Promise<void> {
  const { notification } = await verifyAndDecodeAppleNotificationJws(
    signedPayload
  );
  const type = notification.notificationType;
  const subtype = notification.subtype;
  const tx = await decodeTxFromNotification(notification);
  const originalTransactionId = String(tx?.originalTransactionId ?? "").trim();

  if (!type) return;

  switch (type) {
    case NotificationTypeV2.SUBSCRIBED:
    case NotificationTypeV2.DID_RENEW:
    case NotificationTypeV2.OFFER_REDEEMED:
    case NotificationTypeV2.RENEWAL_EXTENDED:
    case NotificationTypeV2.REFUND_DECLINED: {
      if (!tx || !originalTransactionId) return;
      const uid = await resolveUidByAppleOriginalTransactionId(
        db,
        originalTransactionId
      );
      if (!uid) return;
      await applyAppleTransactionEntitlement(db, uid, tx, {
        notification: true,
        cancelAtPeriodEnd: false,
      });
      return;
    }
    case NotificationTypeV2.DID_CHANGE_RENEWAL_STATUS: {
      if (!originalTransactionId) return;
      const uid = await resolveUidByAppleOriginalTransactionId(
        db,
        originalTransactionId
      );
      if (!uid) return;
      const autoRenew = await decodeRenewalAutoRenewStatus(notification);
      const disabled = subtype === Subtype.AUTO_RENEW_DISABLED || subtype === Subtype.VOLUNTARY;
      if (autoRenew == null && !disabled && subtype !== Subtype.AUTO_RENEW_ENABLED) return;
      await patchCurrentBilling(db, uid, {
        provider: "apple", id: originalTransactionId, maxPurchaseMs: tx?.purchaseDate,
      }, { cancelAtPeriodEnd: autoRenew == null ? disabled : !autoRenew, updatedAt: new Date() });
      return;
    }
    case NotificationTypeV2.EXPIRED:
    case NotificationTypeV2.GRACE_PERIOD_EXPIRED:
    case NotificationTypeV2.REFUND:
    case NotificationTypeV2.REVOKE: {
      if (!originalTransactionId) return;
      const uid = await resolveUidByAppleOriginalTransactionId(
        db,
        originalTransactionId
      );
      if (!uid || !tx?.transactionId) return;
      await revokeProEntitlement(db, uid, {
        provider: "apple", id: originalTransactionId, transactionId: tx.transactionId,
        maxPurchaseMs: tx.purchaseDate,
      });
      return;
    }
    case NotificationTypeV2.DID_FAIL_TO_RENEW: {
      const signed = notification.data?.signedRenewalInfo;
      if (subtype !== Subtype.GRACE_PERIOD || !tx || !originalTransactionId || !signed) return;
      const { renewal } = await verifyAndDecodeAppleRenewalInfoJws(signed);
      const graceUntil = renewal.gracePeriodExpiresDate;
      if (graceUntil && graceUntil > Date.now()) {
        await applyAppleTransactionEntitlementByOriginalTxId(db, originalTransactionId, tx, { graceUntil });
      }
      return;
    }
    case NotificationTypeV2.DID_CHANGE_RENEWAL_PREF: {
      if (tx && originalTransactionId) {
        await applyAppleTransactionEntitlementByOriginalTxId(db, originalTransactionId, tx);
      }
      return;
    }
    default:
      return;
  }
}
