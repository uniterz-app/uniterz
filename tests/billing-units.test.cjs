const test = require("node:test");
const unregister = require("tsx/esm/api").register();
test.after(() => unregister());
const assert = require("node:assert/strict");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { userDataIsPro } = require("../lib/pro/userPlanActive");
const functionsPro = require("../functions/src/shared/userPlanActive").userDataIsPro;
const { IAP_PRODUCT_IDS, planForProductId } = require("../lib/pro/iapProductIds");
const { applyAppleTransactionEntitlement: apple } = require("../lib/billing/apple/applyAppleTransactionEntitlement");
const { appleIapBundleId } = require("../lib/billing/apple/appleIapEnv");
const { proUntilFromAppleTransaction } = require("../lib/billing/apple/proUntilFromAppleTransaction");
const { patchCurrentBilling, writeUserBillingSecure, PurchaseOwnerConflict } = require("../lib/billing/userBillingSecure");
const { revokeProEntitlement } = require("../lib/billing/applyProEntitlement");
const { grantPreseasonBonus } = require("../lib/units/preseasonBonusServer");
const { adminUpdateRedemption, cancelRedemptionByUser, submitDraftRedemption, currentSeasonKey,
  createRedemptionRequest } = require("../lib/redemption/redemptionServer");
const apiPath = require.resolve("../lib/billing/google/googlePlayApi");
const offline = async () => { throw Error("unexpected store call"); };
const api = { fetchGoogleSubscriptionV2: offline, fetchGoogleProductPurchase: offline };
require.cache[apiPath] = { id: apiPath, filename: apiPath, loaded: true, exports: api };
const { verifyAndApplyGooglePurchase, revokeGoogleProIfCurrent } = require("../lib/billing/google/applyGooglePlayEntitlement");

const store = new Map();
const user = "users/u", secure = user + "/secure/billing", req = "unit_redemptions/a";
let serial;
const doc = path => ({ path, id: path.split("/").pop(), collection: key => collection(path + "/" + key),
  get: async () => snapshot(path) });
function snapshot(path) {
  const row = store.get(path);
  return { ...doc(path), exists: row != null, data: () => row, get: key => row?.[key] };
}
function collection(path) {
  return { doc: (id = "new" + ++serial) => doc(path + "/" + id),
    where(key, op, value) {
      assert.equal(op, "==");
      return { async get() {
        return { docs: [...store].filter(([p, row]) => p.startsWith(path + "/") && row[key] === value)
          .map(([p]) => snapshot(p)) };
      } };
    } };
}
const db = { doc, collection, async runTransaction(fn) {
  const writes = [];
  const result = await fn({
    get(ref) { assert.equal(writes.length, 0); return ref.get(); },
    create(ref, patch) { assert.ok(!store.has(ref.path)); writes.push([ref.path, patch]); },
    set(ref, patch) { writes.push([ref.path, patch]); },
  });
  for (const [path, patch] of writes) {
    const row = { ...store.get(path) };
    for (const [key, value] of Object.entries(patch)) {
      if (value instanceof FieldValue.increment(1).constructor) row[key] = (row[key] ?? 0) + value.operand;
      else if (value === FieldValue.delete()) delete row[key];
      else row[key] = value;
    }
    store.set(path, row);
  }
  return result;
} };
test.beforeEach(() => {
  store.clear();
  serial = 0;
  store.set(user, { displayName: "demo", unitBalance: 3000, unitReserved: 0, plan: "free" });
});
function admin(status) {
  const args = adminUpdateRedemption.length === 4 ? [db, "actor", "a"] : [db, "a"];
  return adminUpdateRedemption(...args, { status });
}
function seed(status, overrides = {}) {
  store.set(req, { uid: "u", unitsRequired: 300, productKind: "cap", status,
    seasonKey: currentSeasonKey(), ...overrides });
}
test("Pro期限はAPIとFunctionsで一致。未設定は互換維持、不正値と期限到達はFree", t => {
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  for (const check of [userDataIsPro, functionsPro]) {
    for (const proUntil of [Timestamp.fromMillis(now), now - 1, -1, 0, "", "bad", {}, Infinity]) {
      assert.equal(check({ plan: "pro", proUntil }), false);
    }
    for (const proUntil of [undefined, null, now + 1, new Date(now + 1), { seconds: now / 1000 + 1 }]) {
      assert.equal(check({ plan: "pro", proUntil }), true);
    }
  }
});
test("商品は登録IDだけを認識し旧年額は復元できる", () => {
  assert.equal(planForProductId("other_weekly"), null);
  assert.equal(planForProductId("uniterz_pro_annual"), "monthly");
  assert.equal(planForProductId(IAP_PRODUCT_IDS.season), "season");
});
test("Appleの復元日を変えても買い切りの終了日は変わらず、期限なし月額は拒否", async () => {
  const tx = { purchaseDate: Date.UTC(2025, 10, 1), productId: IAP_PRODUCT_IDS.monthly,
    transactionId: "one", originalTransactionId: "orig", bundleId: appleIapBundleId() };
  const end = proUntilFromAppleTransaction(tx, "season", new Date("2030-11-12"));
  assert.equal(end.getFullYear(), 2026);
  assert.equal((await apple(db, "u", tx)).reason, "expired");
  assert.equal((await apple(db, "u", { ...tx, expiresDate: Date.now() - 1 })).reason, "expired");
  assert.equal(store.has(secure), false);
});
test("同じApple購入の所有権を別の現役アカウントに上書きしない", async () => {
  const fields = { billingProvider: "apple", appleOriginalTransactionId: "orig" };
  await writeUserBillingSecure(db, "u", fields, { plan: "pro" });
  await assert.rejects(writeUserBillingSecure(db, "other", fields, { plan: "pro" }), PurchaseOwnerConflict);
  assert.equal(store.get("appleOriginalTransactionIndex/orig").uid, "u");
  assert.equal(store.has("users/other"), false);
  assert.equal(store.get(user).appleOriginalTransactionId, undefined);
});
test("Appleの旧更新分の返金と他社からの解約は現契約を維持する", async () => {
  await writeUserBillingSecure(db, "u", { billingProvider: "apple", appleOriginalTransactionId: "orig",
    appleTransactionId: "new", applePurchaseMs: 20 }, { plan: "pro" });
  const match = { provider: "apple", id: "orig" };
  assert.equal(await revokeProEntitlement(db, "u", { ...match, transactionId: "old" }), false);
  assert.equal(await patchCurrentBilling(db, "u", { ...match, maxPurchaseMs: 10 }, { cancelAtPeriodEnd: true }), false);
  assert.equal(await revokeGoogleProIfCurrent(db, "u", "old"), false);
  assert.equal(await patchCurrentBilling(db, "u", { provider: "stripe", id: "old" }, { plan: "free" }), false);
  assert.equal(store.get(user).plan, "pro");
  assert.equal(await revokeProEntitlement(db, "u", { ...match, transactionId: "new" }), true);
  assert.equal(store.get(user).plan, "free");
});
test("Googleの期限切れ・保留・購入日不明ではProを付与しない", async t => {
  const productId = IAP_PRODUCT_IDS.weekly;
  const sub = { subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
    lineItems: [{ productId, expiryTime: new Date(Date.now() - 1).toISOString() }] };
  t.mock.method(api, "fetchGoogleSubscriptionV2", async () => sub);
  t.mock.method(api, "fetchGoogleProductPurchase", async () => ({ purchaseState: 0 }));
  const verify = (sku = productId) => verifyAndApplyGooglePurchase(db, "u", sku, "token");
  assert.equal((await verify()).reason, "not_active");
  sub.subscriptionState = "SUBSCRIPTION_STATE_PENDING";
  assert.equal((await verify()).reason, "pending");
  assert.equal((await verify(IAP_PRODUCT_IDS.season)).reason, "not_active");
  assert.equal(store.get(user).plan, "free");
});
test("参加ボーナスは同じユーザーに1回だけ付与", async () => {
  assert.equal(await grantPreseasonBonus(db, "u", "auto"), true);
  assert.equal(await grantPreseasonBonus(db, "u", "active"), false);
  assert.equal(store.get(user).unitBalance, 3050);
  assert.equal([...store.keys()].filter(k => k.startsWith("unit_ledger/")).length, 1);
});
test("管理者による下書き提出も予約し、注文の再送で二重消費しない", async () => {
  seed("draft");
  assert.equal((await admin("pending")).ok, true);
  assert.equal(store.get(user).unitReserved, 300);
  assert.equal((await admin("approved")).ok, true);
  assert.equal((await admin("ordered")).ok, true);
  assert.equal((await admin("ordered")).ok, true);
  assert.equal(store.get(user).unitBalance, 2700);
  assert.equal(store.get(user).unitReserved, 0);
  assert.equal(store.get("unit_ledger/redemption:a:consume").amount, -300);
});
test("予約不足・予約なしの注文で他の申請の予約額を使わない", async () => {
  seed("approved", { unitsReserved: true });
  store.get(user).unitReserved = 299;
  assert.equal((await admin("ordered")).error, "invalid_reserved");
  seed("approved");
  store.get(user).unitReserved = 600;
  assert.equal((await admin("ordered")).error, "invalid_reserved");
  assert.equal(store.get(user).unitBalance, 3000);
  assert.equal(store.has("unit_ledger/redemption:a:consume"), false);
});
test("取消後に届いた承認を拒否し、予約の解放は1回だけ", async () => {
  seed("pending", { unitsReserved: true });
  store.get(user).unitReserved = 300;
  assert.equal((await cancelRedemptionByUser(db, "u", "a")).ok, true);
  assert.equal((await admin("approved")).error, "invalid_transition");
  assert.equal((await cancelRedemptionByUser(db, "u", "a")).ok, false);
  assert.equal(store.get(user).unitReserved, 0);
});
test("今季2000 Unitちょうどまで許可。旧シーズン下書きも今季上限で判定", async () => {
  seed("draft", { seasonKey: "previous" });
  const input = { productKind: "jersey", productName: "demo", productUrl: "https://example.invalid",
    storeName: "shop", size: "M", shippingName: "demo", shippingAddress: "demo", shippingPhone: "000" };
  const create = () => createRedemptionRequest(db, "u", input);
  assert.equal((await create()).ok, true);
  assert.equal((await create()).ok, true);
  assert.equal((await create()).error, "season_cap_exceeded");
  assert.equal((await submitDraftRedemption(db, "u", "a")).error, "season_cap_exceeded");
  assert.equal((await admin("pending")).error, "season_cap_exceeded");
  assert.equal(store.get(user).unitReserved, 2000);
});
test("Google自動更新停止後も期限まではPro。期限を再検証日から延長しない", async t => {
  const productId = IAP_PRODUCT_IDS.monthly;
  const expiry = new Date(Date.now() + 3600000);
  t.mock.method(api, "fetchGoogleSubscriptionV2", async () => ({
    subscriptionState: "SUBSCRIPTION_STATE_CANCELED",
    startTime: new Date(Date.now() - 30 * 86400000).toISOString(),
    lineItems: [{ productId, expiryTime: expiry.toISOString() }],
  }));
  const result = await verifyAndApplyGooglePurchase(db, "u", productId, "current");
  assert.equal(result.ok, true);
  assert.equal(store.get(user).cancelAtPeriodEnd, true);
  assert.equal(store.get(user).proUntil.toMillis(), expiry.getTime());
  assert.equal(await revokeGoogleProIfCurrent(db, "u", "previous"), false);
  assert.equal(await revokeGoogleProIfCurrent(db, "u", "current"), true);
});
test("Stripeの現契約だけに解約予約を反映し、別契約への切替後は無視", async () => {
  const current = { provider: "stripe", id: "sub1" };
  await writeUserBillingSecure(db, "u", { billingProvider: "stripe", stripeSubscriptionId: "sub1" },
    { plan: "pro" });
  assert.equal(await patchCurrentBilling(db, "u", current, { cancelAtPeriodEnd: true }), true);
  assert.equal(store.get(user).cancelAtPeriodEnd, true);
  await writeUserBillingSecure(db, "u", { billingProvider: "stripe", stripeSubscriptionId: "sub2" },
    { cancelAtPeriodEnd: false });
  assert.equal(await patchCurrentBilling(db, "u", current, { cancelAtPeriodEnd: true }), false);
  assert.equal(store.get(user).cancelAtPeriodEnd, false);
});
