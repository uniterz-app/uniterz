/**
 * 課金シークレットは users/{uid}/secure/billing に隔離（公開 users ドキュメントから外す）。
 * Admin SDK のみ書き込み。クライアントは本人 read のみ。
 */
import { createHash } from "node:crypto";
import { FieldValue, type Firestore } from "firebase-admin/firestore";

export const USER_BILLING_SECURE_DOC = "billing";

export type UserBillingSecureFields = {
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  googlePurchaseToken?: string | null;
  appleOriginalTransactionId?: string | null;
  appleTransactionId?: string | null;
  applePurchaseMs?: number | null;
  billingProvider?: string | null;
  nextPlanType?: string | null;
};

export function userBillingSecureRef(db: Firestore, uid: string) {
  return db.collection("users").doc(uid).collection("secure").doc(USER_BILLING_SECURE_DOC);
}

export function stripeCustomerIndexRef(db: Firestore, customerId: string) {
  return db.collection("stripeCustomerIndex").doc(customerId);
}

export function stripeSubscriptionIndexRef(db: Firestore, subscriptionId: string) {
  return db.collection("stripeSubscriptionIndex").doc(subscriptionId);
}

export function appleOriginalTransactionIndexRef(
  db: Firestore,
  originalTransactionId: string
) {
  return db
    .collection("appleOriginalTransactionIndex")
    .doc(originalTransactionId);
}

/** purchaseToken は長く記号を含むため sha256 を doc ID にする */
export function googlePurchaseTokenIndexRef(db: Firestore, purchaseToken: string) {
  const id = createHash("sha256").update(purchaseToken).digest("hex");
  return db.collection("googlePurchaseTokenIndex").doc(id);
}

/** purchaseToken → uid（RTDN / 再検証） */
export async function resolveUidByGooglePurchaseToken(
  db: Firestore,
  purchaseToken: string
): Promise<string | null> {
  const token = String(purchaseToken ?? "").trim();
  if (!token) return null;
  const idx = await googlePurchaseTokenIndexRef(db, token).get();
  if (!idx.exists) return null;
  const uid = String(idx.data()?.uid ?? "").trim();
  return uid || null;
}

const LEGACY_BILLING_ROOT_KEYS = [
  "stripeCustomerId",
  "stripeSubscriptionId",
  "googlePurchaseToken",
  "appleOriginalTransactionId",
] as const;

/** 公開 users に残る旧課金フィールドを secure へ移し、ルートから削除 */
export async function migrateLegacyUserBillingIfNeeded(
  db: Firestore,
  uid: string,
  userData?: FirebaseFirestore.DocumentData | null
): Promise<boolean> {
  const data =
    userData ??
    (await db.collection("users").doc(uid).get()).data() ??
    null;
  if (!data) return false;

  const fields: UserBillingSecureFields = {};
  let need = false;
  for (const key of LEGACY_BILLING_ROOT_KEYS) {
    const raw = data[key];
    if (raw == null) continue;
    const s = String(raw).trim();
    if (!s) continue;
    fields[key] = s;
    need = true;
  }
  if (!need) return false;
  await writeUserBillingSecure(db, uid, fields);
  return true;
}

/** Portal / 管理用: secure 優先、旧 users ルートフィールドにフォールバック（見つけたら移行） */
export async function readUserStripeCustomerId(
  db: Firestore,
  uid: string,
  userData?: FirebaseFirestore.DocumentData | null
): Promise<string | null> {
  const secureSnap = await userBillingSecureRef(db, uid).get();
  const fromSecure = String(secureSnap.data()?.stripeCustomerId ?? "").trim();
  if (fromSecure) {
    // secure にあるがルートに残骸があれば scrub
    if (
      userData &&
      LEGACY_BILLING_ROOT_KEYS.some((k) => userData[k] != null && String(userData[k]).trim())
    ) {
      void migrateLegacyUserBillingIfNeeded(db, uid, userData).catch(() => {});
    }
    return fromSecure;
  }
  const legacy = String(userData?.stripeCustomerId ?? "").trim();
  if (legacy) {
    void migrateLegacyUserBillingIfNeeded(db, uid, userData).catch(() => {});
  }
  return legacy || null;
}

/** customerId → uid（Webhook）。index 優先、旧 users クエリにフォールバック */
export async function resolveUidByStripeCustomerId(
  db: Firestore,
  customerId: string
): Promise<string | null> {
  const id = String(customerId ?? "").trim();
  if (!id) return null;
  const idx = await stripeCustomerIndexRef(db, id).get();
  if (idx.exists) {
    const uid = String(idx.data()?.uid ?? "").trim();
    if (uid) return uid;
  }
  const legacy = await db
    .collection("users")
    .where("stripeCustomerId", "==", id)
    .limit(1)
    .get();
  if (legacy.empty) return null;
  const uid = legacy.docs[0]!.id;
  void migrateLegacyUserBillingIfNeeded(db, uid, legacy.docs[0]!.data()).catch(
    () => {}
  );
  return uid;
}

/** originalTransactionId → uid（Apple ASN / 復元） */
export async function resolveUidByAppleOriginalTransactionId(
  db: Firestore,
  originalTransactionId: string
): Promise<string | null> {
  const id = String(originalTransactionId ?? "").trim();
  if (!id) return null;
  const idx = await appleOriginalTransactionIndexRef(db, id).get();
  if (!idx.exists) return null;
  const uid = String(idx.data()?.uid ?? "").trim();
  return uid || null;
}

/** 購入索引の持ち主が退会済み（墓標）か。退会前に索引を外していなかった旧データの付け替え判定用 */
export async function isBillingOwnerDeleted(
  db: Firestore,
  ownerUid: string
): Promise<boolean> {
  const [snap] = await db.getAll(db.collection("users").doc(ownerUid), {
    fieldMask: ["deletedAt"],
  });
  return !snap?.exists || snap.get("deletedAt") != null;
}

export async function resolveUidByStripeSubscriptionId(
  db: Firestore,
  subscriptionId: string
): Promise<string | null> {
  const id = String(subscriptionId ?? "").trim();
  if (!id) return null;
  const idx = await stripeSubscriptionIndexRef(db, id).get();
  if (idx.exists) {
    const uid = String(idx.data()?.uid ?? "").trim();
    if (uid) return uid;
  }
  const legacy = await db
    .collection("users")
    .where("stripeSubscriptionId", "==", id)
    .limit(1)
    .get();
  if (legacy.empty) return null;
  const uid = legacy.docs[0]!.id;
  void migrateLegacyUserBillingIfNeeded(db, uid, legacy.docs[0]!.data()).catch(
    () => {}
  );
  return uid;
}

export type BillingMatch =
  | { provider: "apple"; id: string; transactionId?: string; maxPurchaseMs?: number }
  | { provider: "google"; id: string; linked?: string }
  | { provider: "stripe"; id: string };

export function matchesBilling(data: FirebaseFirestore.DocumentData, match: BillingMatch): boolean {
  if (!match.id || (data.billingProvider && data.billingProvider !== match.provider)) return false;
  if (match.provider === "apple") {
    if (data.appleOriginalTransactionId !== match.id) return false;
    if (match.maxPurchaseMs && data.applePurchaseMs > match.maxPurchaseMs) return false;
    return !match.transactionId || !data.appleTransactionId || data.appleTransactionId === match.transactionId;
  }
  if (match.provider === "google") {
    return data.googlePurchaseToken === match.id ||
      (!!match.linked && data.googlePurchaseToken === match.linked);
  }
  return data.stripeSubscriptionId === match.id;
}

/** 通知の対象と現在の契約を同一トランザクションで照合する。 */
export async function patchCurrentBilling(
  db: Firestore, uid: string, match: BillingMatch, patch: FirebaseFirestore.DocumentData
): Promise<boolean> {
  return db.runTransaction(async tx => {
    const userRef = db.doc(`users/${uid}`);
    const [secure, user] = await Promise.all([tx.get(userBillingSecureRef(db, uid)), tx.get(userRef)]);
    if (!user.exists || user.get("deletedAt") != null ||
        !matchesBilling({ ...user.data(), ...secure.data() }, match)) return false;
    tx.set(userRef, patch, { merge: true });
    return true;
  });
}

export class PurchaseOwnerConflict extends Error {}

/** 購入索引・非公開契約情報・公開プランを一括で反映する。 */
export async function writeUserBillingSecure(
  db: Firestore,
  uid: string,
  fields: UserBillingSecureFields,
  userPatch: FirebaseFirestore.DocumentData = {},
  match?: BillingMatch
): Promise<{ applied: boolean; before?: FirebaseFirestore.DocumentData }> {
  const refs: FirebaseFirestore.DocumentReference[] = [];
  if (fields.stripeCustomerId) refs.push(stripeCustomerIndexRef(db, fields.stripeCustomerId.trim()));
  if (fields.stripeSubscriptionId) refs.push(stripeSubscriptionIndexRef(db, fields.stripeSubscriptionId.trim()));
  if (fields.googlePurchaseToken) refs.push(googlePurchaseTokenIndexRef(db, fields.googlePurchaseToken.trim()));
  if (fields.appleOriginalTransactionId) refs.push(appleOriginalTransactionIndexRef(db, fields.appleOriginalTransactionId.trim()));
  const userRef = db.doc(`users/${uid}`);
  const secureRef = userBillingSecureRef(db, uid);
  return db.runTransaction(async tx => {
    const [user, secure, ...indexes] = await Promise.all(
      [userRef, secureRef, ...refs].map(ref => tx.get(ref))
    );
    const before = user.data();
    if (before?.deletedAt != null) return { applied: false };
    const current = { ...before, ...secure.data() };
    // 保留購入の初回完了通知だけは、まだsecureにトークンがない。
    const completingPending = match?.provider === "google" &&
      indexes.some(index => index.get("pending") === true && index.get("uid") === uid);
    if (match && !completingPending && !matchesBilling(current, match)) return { applied: false };
    if (fields.appleOriginalTransactionId && current.appleOriginalTransactionId === fields.appleOriginalTransactionId &&
        fields.applePurchaseMs && current.applePurchaseMs > fields.applePurchaseMs) return { applied: false };
    for (const index of indexes) {
      const owner = index.get("uid");
      if (owner && owner !== uid) {
        const prior = await tx.get(db.doc(`users/${owner}`));
        if (prior.exists && prior.get("deletedAt") == null) throw new PurchaseOwnerConflict();
      }
    }
    const updatedAt = FieldValue.serverTimestamp();
    const root: FirebaseFirestore.DocumentData = { ...userPatch, updatedAt };
    const privateFields: FirebaseFirestore.DocumentData = { updatedAt };
    for (const [key, value] of Object.entries(fields)) {
      privateFields[key] = value ?? null;
      root[key] = FieldValue.delete();
    }
    for (const ref of refs) {
      const clearPending = fields.googlePurchaseToken ? { pending: false } : {};
      tx.set(ref, { uid, updatedAt, ...clearPending }, { merge: true });
    }
    tx.set(secureRef, privateFields, { merge: true });
    tx.set(userRef, root, { merge: true });
    return { applied: true, before };
  });
}
