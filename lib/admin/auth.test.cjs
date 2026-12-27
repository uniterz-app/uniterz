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
  exports: { getAdminDb: () => logDb(), getAdminAuth: () => ({ verifyIdToken: verify }) },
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

const { parseRevocation, revokeAdmin } = require("./revokeAdmin");
const { ADMIN_UID_ALLOWLIST } = require("./adminAllowlist");
const keeper = ADMIN_UID_ALLOWLIST[0];
const target = "demo-former-admin";
const project = "demo-uniterz";
const applyPlan = parseRevocation([target, keeper, "--apply", project + "/" + target], project);

function demoAuth() {
  const users = new Map([
    [keeper, { uid: keeper, disabled: false, customClaims: { admin: true } }],
    [target, { uid: target, customClaims: { admin: true, other: "keep" } }],
  ]);
  const writes = [];
  return {
    users, writes,
    async getUser(uid) { return users.get(uid); },
    async setCustomUserClaims(uid, claims) {
      writes.push(["claims", uid]);
      users.get(uid).customClaims = claims;
    },
    async revokeRefreshTokens(uid) { writes.push(["sessions", uid]); },
  };
}

test("解除：既定の事前確認は書き込まない", async () => {
  const auth = demoAuth();
  assert.equal(await revokeAdmin(auth, parseRevocation([target, keeper], project)), "dry-run");
  assert.deepEqual(auth.writes, []);
});
test("解除：対象と残す人の重複、確認先違い、余分な引数は拒否", () => {
  for (const args of [[target, target], [target, keeper, "--apply"],
    [target, keeper, "--apply", "other/" + target],
    [target, keeper, "--apply", project + "/other"], [target, keeper, "extra"]]) {
    assert.throws(() => parseRevocation(args, project));
  }
});
test("解除：現在の許可リストにいる全員を保護", async () => {
  const auth = demoAuth();
  for (const uid of ADMIN_UID_ALLOWLIST) {
    await assert.rejects(revokeAdmin(auth, { ...applyPlan, target: uid, remaining: target }), /protected-target/);
  }
  assert.deepEqual(auth.writes, []);
});
test("解除：残す人が未登録・無効・権限なしなら書き込まない", async () => {
  const auth = demoAuth();
  await assert.rejects(revokeAdmin(auth, { ...applyPlan, remaining: "demo-unlisted" }), /unlisted/);
  auth.users.get(keeper).disabled = true;
  await assert.rejects(revokeAdmin(auth, applyPlan), /not-active/);
  auth.users.get(keeper).disabled = false;
  auth.users.get(keeper).customClaims = {};
  await assert.rejects(revokeAdmin(auth, applyPlan), /not-active/);
  assert.deepEqual(auth.writes, []);
});
test("解除：対象だけの管理者権限を外し、他の属性と管理者を維持", async () => {
  const auth = demoAuth();
  assert.equal(await revokeAdmin(auth, applyPlan), "revoked");
  assert.deepEqual(auth.writes, [["claims", target], ["sessions", target]]);
  assert.deepEqual(auth.users.get(target).customClaims, { other: "keep" });
  assert.deepEqual(auth.users.get(keeper).customClaims, { admin: true });
  await assert.rejects(revokeAdmin(auth, applyPlan), /target-not-admin/);
  assert.equal(auth.writes.length, 2);
});
test("解除：セッション失効が途中で失敗した場合は成功扱いにしない", async () => {
  const auth = demoAuth();
  auth.revokeRefreshTokens = async () => { throw Error("offline"); };
  await assert.rejects(revokeAdmin(auth, applyPlan), /claims-written-check-session/);
});

require("./operationLog.test.cjs");

const { GET: readLogs } = require("@/app/api/admin/operation-logs/route");
const { FieldPath, Timestamp } = require("firebase-admin/firestore");
const logDb = test.mock.fn(() => { throw Error("private database error"); });
function logRequest(cursor) {
  return new Request("https://offline.invalid/?cursor=" + cursor, {
    headers: { authorization: "Bearer demo-admin" },
  });
}

test("操作ログ：未認証・一般ユーザーはDBにアクセスしない", async () => {
  for (const [token, status] of [[null, 401], ["demo-user", 403]]) {
    const res = await readLogs(request(token));
    assert.equal(res.status, status);
    assert.match(res.headers.get("cache-control"), /no-store/);
  }
  assert.equal(logDb.mock.callCount(), 0);
});

test("操作ログ：内部エラーを返さない", async () => {
  const res = await readLogs(request("demo-admin"));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: "unavailable" });
});

function mockLogs(entries) {
  const at = Timestamp.fromMillis(1000);
  const docs = entries.map((entry, i) => ({
    id: String(1000 - i).padStart(20, "0"),
    exists: true, get: key => key === "at" ? at : undefined,
    data: () => ({ ...entry, actorUid: "demo-a", at }),
  }));
  return {
    collection(name) {
      assert.equal(name, "admin_operation_logs");
      let start = 0;
      const order = [];
      return {
        doc: id => ({ get: async () => docs.find(row => row.id === id) ?? { exists: false } }),
        orderBy(field, dir) { order.push([field, dir]); return this; },
        startAfter(doc) {
          assert.ok(docs.includes(doc));
          start = docs.indexOf(doc) + 1;
          return this;
        },
        limit(n) {
          assert.equal(n, 26);
          assert.deepEqual(order, [["at", "desc"], [FieldPath.documentId(), "desc"]]);
          return { get: async () => ({ docs: docs.slice(start, start + n) }) };
        },
      };
    },
  };
}

test("操作ログ：不正な起点・削除済みの起点は400、空の履歴は200", async () => {
  logDb.mock.mockImplementation(() => mockLogs([]));
  for (const cursor of ["", "a/b", "x".repeat(20)]) {
    assert.equal((await readLogs(logRequest(cursor))).status, 400);
  }
  const res = await readLogs(request("demo-admin"));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { rows: [], next: null });
});

test("操作ログ：同時刻26件を重複なく取得し、原文・メモ・未知の項目を除外", async () => {
  const db = mockLogs([
    { action: "partner.create", units: 10, codeHash: "a".repeat(64), targetId: "SECRET" },
    { action: "redemption.update", from: "pending", to: "approved", fields: ["adminNote", "SECRET"], adminNote: "SECRET" },
    { action: "SECRET", targetId: "SECRET" },
    ...Array(23).fill({ action: "ledger.save", teamCount: 30, targetId: "2026" }),
  ]);
  logDb.mock.mockImplementation(() => db);
  const res = await readLogs(request("demo-admin"));
  assert.match(res.headers.get("cache-control"), /no-store/);
  const first = await res.json();
  assert.equal(first.rows.length, 25);
  assert.equal(first.rows[0].target, "コード識別子 " + "a".repeat(12));
  assert.equal(first.rows[1].detail, "申請中 → 承認済み / 管理メモ");
  assert.doesNotMatch(JSON.stringify(first), /SECRET|a{13}/);
  const last = await (await readLogs(logRequest(first.next))).json();
  assert.equal(last.rows.length, 1);
  assert.equal(last.next, null);
  assert.equal(new Set([...first.rows, ...last.rows].map(row => row.id)).size, 26);
});
