const test = require("node:test");
const assert = require("node:assert/strict");

// node --test isolates this file in its own process. Never initialize Firebase.
const id = require.resolve("@/lib/firebaseAdmin");
assert.ok(!require.cache[id], "Firebase Admin already loaded");
const verify = test.mock.fn(async (token) => {
  if (token === "demo-admin") return { uid: "demo-a", admin: true };
  if (token === "demo-user") return { uid: "demo-u" };
  throw new Error("Rejected by test verifier");
});
require.cache[id] = {
  id, filename: id, loaded: true,
  exports: { getAdminAuth: () => ({ verifyIdToken: verify }) },
};
delete process.env.INTERNAL_JOB_SECRET;
delete process.env.GROUP_BATTLE_ADMIN_SECRET;
const { requireAdminUid } = require("./requireAdminUid");
const { checkJobSecret } = require("../security/assertJobSecret");

function request(token) {
  return new Request("https://offline.invalid/", {
    headers: token ? { authorization: "Bearer " + token } : {},
  });
}

test("管理者認証：未ログインは401", async () => {
  await assert.rejects(requireAdminUid(request()), { status: 401 });
  assert.equal(verify.mock.callCount(), 0);
});
test("管理者認証：検証失敗は401", async () => {
  await assert.rejects(requireAdminUid(request("demo-invalid")), { status: 401 });
});
test("管理者認証：一般ユーザーは403", async () => {
  await assert.rejects(requireAdminUid(request("demo-user")), { status: 403 });
});
test("管理者認証：失効確認を指定し、管理者のUIDを返す", async () => {
  assert.equal(await requireAdminUid(request("demo-admin")), "demo-a");
  assert.deepEqual(verify.mock.calls.at(-1).arguments, ["demo-admin", true]);
});

test("自動処理：サーバー側で未設定なら拒否", () => {
  assert.equal(checkJobSecret(request("demo-job")), false);
});
for (const [name, token, expected] of [
  ["未指定は拒否", undefined, false],
  ["不一致は拒否", "demo-bad", false],
  ["一致なら許可", "demo-job", true],
]) {
  test("自動処理：" + name, (t) => {
    process.env.INTERNAL_JOB_SECRET = "demo-job";
    t.after(() => { delete process.env.INTERNAL_JOB_SECRET; });
    assert.equal(checkJobSecret(request(token)), expected);
  });
}
test("グループバトル用の認証は明示的に許可した場合のみ有効", (t) => {
  process.env.GROUP_BATTLE_ADMIN_SECRET = "demo-group";
  t.after(() => { delete process.env.GROUP_BATTLE_ADMIN_SECRET; });
  const req = request("demo-group");
  assert.equal(checkJobSecret(req), false);
  assert.equal(checkJobSecret(req, { allowGroupBattleSecret: true }), true);
});
