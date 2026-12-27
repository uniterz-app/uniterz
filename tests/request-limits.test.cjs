const test = require("node:test");
const assert = require("node:assert/strict");

function mockModule(path, exports) {
  const id = require.resolve(path);
  assert.ok(!require.cache[id]);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

const counters = new Map();
const db = {
  collection(name) {
    assert.equal(name, "rate_limits");
    return { doc: key => key };
  },
  async runTransaction(run) {
    return run({
      get: async key => ({ data: () => counters.get(key) }),
      set: (key, data) => counters.set(key, data),
    });
  },
};
const auth = { verifyIdToken: async uid => ({ uid, admin: uid.startsWith("operator") }) };
mockModule("../lib/firebaseAdmin", {
  getAdminDb: () => db, adminDb: db, getAdminAuth: () => auth, adminAuth: auth,
});
const searchPath = "../lib/users/searchUsersByHandle";
const { normalizeUserSearchQuery } = require(searchPath);
const lookup = test.mock.fn(async () => []);
require.cache[require.resolve(searchPath)].exports = {
  normalizeUserSearchQuery, searchUsersByExactHandle: lookup, searchUsersByDisplayNamePrefix: lookup,
};
const { GET: search } = require("../app/api/users/search/route");
const { limitAdminWrite } = require("../lib/admin/limitAdminWrite");
const partners = require("../app/api/admin/referral-partners/route");
const redeem = require("../app/api/admin/redemptions/route");
const battle = require("../app/api/admin/group-battles/route");
const phase = require("../app/api/admin/group-battles/[battleId]/phase/route");

function request(uid, q = "demo", ip = "") {
  const headers = {};
  if (uid) headers.authorization = "Bearer " + uid;
  if (ip) headers["x-forwarded-for"] = ip;
  return new Request("https://offline.invalid/?q=" + q, { headers });
}
test.beforeEach(t => {
  counters.clear();
  lookup.mock.resetCalls();
  t.mock.method(Date, "now", () => 600001);
});

test("検索：未認証と対象外の文字数はカウンタを消費しない", async () => {
  assert.equal((await search(request(null))).status, 401);
  assert.equal((await search(request("one", "a"))).status, 200);
  assert.equal((await search(request("one", "a".repeat(41)))).status, 400);
  assert.equal(counters.size, 0);
  assert.equal(lookup.mock.callCount(), 0);
});

test("検索：同一UIDは10分60回、回線が同じ別ユーザーは独立", async () => {
  for (let i = 0; i < 60; i++) {
    assert.equal((await search(request("one", "demo", "192.0.2.1"))).status, 200);
  }
  const blocked = await search(request("one"));
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "600");
  assert.equal(lookup.mock.callCount(), 120);
  assert.equal((await search(request("two", "demo", "192.0.2.1"))).status, 200);
  assert.equal(counters.size, 2);
});

test("管理更新：本人・分野別の固定枠、次の分で再開", async () => {
  for (let i = 0; i < 30; i++) assert.equal(await limitAdminWrite("operator", "partners"), null);
  Date.now.mock.mockImplementation(() => 659999);
  const blocked = await limitAdminWrite("operator", "partners");
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "1");
  assert.equal([...counters.values()][0].count, 30);
  assert.equal(await limitAdminWrite("operator2", "partners"), null);
  assert.equal(await limitAdminWrite("operator", "battles"), null);
  Date.now.mock.mockImplementation(() => 660000);
  assert.equal(await limitAdminWrite("operator", "partners"), null);
});

test("管理更新：認証失敗は集計せず、上限では本文処理前に拒否", async () => {
  assert.equal((await partners.POST(request("member"))).status, 403);
  assert.equal((await partners.PATCH(request(null))).status, 401);
  assert.equal(counters.size, 0);
  for (const area of ["partners", "redemptions", "battles"]) {
    for (let i = 0; i < 30; i++) await limitAdminWrite("operator", area);
  }
  for (const handler of [partners.POST, partners.PATCH, redeem.PATCH, battle.POST, phase.POST]) {
    const res = await handler(request("operator"));
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("retry-after"), "60");
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await res.json(), { ok: false, error: "rate_limited" });
  }
});

test("管理更新：カウンタ障害時は保存を保留し内部情報を隠す", async t => {
  t.mock.method(db, "runTransaction", async () => { throw Error("private"); });
  const res = await redeem.PATCH(request("operator"));
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, error: "unavailable" });
});

test("台帳：手動更新は上限を適用し、認証済みジョブは別扱い", async t => {
  const key = "INTERNAL_JOB_SECRET";
  const old = process.env[key];
  process.env[key] = "demo-job";
  t.after(() => {
    if (old === undefined) delete process.env[key];
    else process.env[key] = old;
  });
  const write = test.mock.fn(async () => ({ seasonKey: "2026-27", teams: [] }));
  mockModule("../lib/nba/tradeMachine/nbaTradeMachineLedgerSnapshot", {
    writeNbaTradeMachineLedgerSnapshot: write,
  });
  mockModule("../lib/nba/nbaPublicReadDb", { revalidateNbaDocCache: () => {} });
  const ledger = require("../app/api/admin/nba-trade-machine-ledger/route");
  for (let i = 0; i < 30; i++) await limitAdminWrite("operator", "ledger");
  assert.equal((await ledger.POST(request("operator"))).status, 429);
  assert.equal(write.mock.callCount(), 0);
  assert.equal((await ledger.POST(request("demo-job"))).status, 200);
  assert.equal(write.mock.callCount(), 1);
  assert.equal(write.mock.calls[0].arguments[1].actorUid, undefined);
  assert.equal(counters.size, 1);
});
