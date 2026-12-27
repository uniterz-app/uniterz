const test = require("node:test");
const assert = require("node:assert/strict");
const { ADMIN_UID_ALLOWLIST } = require("../lib/admin/adminAllowlist");
const { resolveIsAdminClient } = require("../lib/admin/resolveIsAdminClient");

const id = require.resolve("../lib/firebaseAdmin");
assert.ok(!require.cache[id]);
const auth = {
  verifyIdToken: test.mock.fn(async (token, checkRevoked) => {
    if (token === "revoked" && checkRevoked) throw Error("private-reason");
    if (token === "member") return { uid: "member", admin: "true" };
    if (token === "sync") return { uid: ADMIN_UID_ALLOWLIST[0] };
    return { uid: "operator", admin: true };
  }),
  getUser: async () => ({ customClaims: { other: true } }),
  setCustomUserClaims: test.mock.fn(async () => {}),
};
require.cache[id] = { id, filename: id, loaded: true, exports: { getAdminAuth: () => auth } };
const { GET } = require("../app/api/admin/session/route");

async function session(token) {
  const response = await GET(new Request("https://offline.invalid/api/admin/session", {
    headers: token ? { Authorization: "Bearer " + token } : {},
  }));
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  return [response.status, await response.json()];
}

test("管理セッション：未認証と失効済みは401、一般会員は403", async () => {
  for (const token of [null, "revoked"]) {
    assert.deepEqual(await session(token), [401, { ok: false, error: "unauthorized" }]);
  }
  assert.deepEqual(await session("member"), [403, { ok: false, admin: false, error: "forbidden" }]);
  assert.equal(auth.setCustomUserClaims.mock.callCount(), 0);
});

test("管理セッション：既存管理者には書き込みなし、許可済みの同期では他属性を保持", async () => {
  assert.deepEqual(await session("operator"), [200, { ok: true, admin: true, claimSynced: false }]);
  assert.equal(auth.setCustomUserClaims.mock.callCount(), 0);
  assert.deepEqual(await session("sync"), [200, { ok: true, admin: true, claimSynced: true }]);
  assert.deepEqual(auth.setCustomUserClaims.mock.calls[0].arguments,
    [ADMIN_UID_ALLOWLIST[0], { other: true, admin: true }]);
  assert.ok(auth.verifyIdToken.mock.calls.every(call => call.arguments[1] === true));
});

test("管理セッション：同期障害は詳細を返さず500", async () => {
  auth.setCustomUserClaims.mock.mockImplementationOnce(async () => { throw Error("private-reason"); });
  assert.deepEqual(await session("sync"), [500, { ok: false, error: "unavailable" }]);
});

function user() {
  return {
    uid: "operator",
    getIdToken: async () => "operator",
    getIdTokenResult: async () => ({ claims: { admin: true } }),
  };
}

test("端末：拒否・通信失敗・不正な応答を古い権限で上書きしない", async t => {
  const account = user();
  const fetch = t.mock.method(global, "fetch", async () => { throw Error("offline"); });
  assert.equal(await resolveIsAdminClient(account), false);
  for (const status of [401, 403, 500, 200]) {
    fetch.mock.mockImplementationOnce(async () => Response.json({ ok: true, admin: "true" }, { status }));
    assert.equal(await resolveIsAdminClient(account), false);
  }
});

test("端末：同時確認のみ共有し、再確認の拒否を反映する", async t => {
  const account = user();
  const fetch = t.mock.method(global, "fetch", async () => Response.json({ ok: true, admin: true }));
  assert.deepEqual(await Promise.all([resolveIsAdminClient(account), resolveIsAdminClient(account)]), [true, true]);
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 403 }));
  assert.equal(await resolveIsAdminClient(account), false);
  assert.equal(fetch.mock.callCount(), 2);
});

test("端末：同一UIDの別セッションと別APIの判定は共有しない", async t => {
  const account = user();
  const fetch = t.mock.method(global, "fetch", async () => Response.json({ ok: true, admin: true }));
  await Promise.all([resolveIsAdminClient(account), resolveIsAdminClient(user()),
    resolveIsAdminClient(account, "https://other.invalid")]);
  assert.equal(fetch.mock.callCount(), 3);
});
