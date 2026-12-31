const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Firestore } = require("firebase-admin/firestore");
const { recordOperation } = require("./operationLog");
const { readOperationLogs } = require("./readOperationLogs");

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = "demo-uniterz-logs";
test("管理操作ログ：ローカルの実クエリとクライアント制限", {
  skip: !host && "Firestore emulator required",
  timeout: 20000,
}, async t => {
  assert.match(host, /^127\.0\.0\.1:[1-9]\d{0,4}$/);
  const db = new Firestore({ projectId, host, ssl: false });
  t.after(() => db.terminate());
  const tag = randomUUID();
  const batch = db.batch();
  for (let i = 0; i < 26; i++) {
    recordOperation(db, batch, tag, String(i), { action: "ledger.save", teamCount: 30 });
  }
  await batch.commit();
  const first = await readOperationLogs(db, null);
  assert.equal(first.rows.length, 25);
  assert.ok(first.next);
  const second = await readOperationLogs(db, first.next);
  const rows = [...first.rows, ...second.rows.slice(0, 1)];
  assert.ok(rows.every(row => row.actorUid === tag && row.at));
  assert.equal(new Set(rows.map(row => row.target)).size, 26);

  const base = "http://" + host + "/v1/projects/" + projectId + "/databases/(default)/documents/admin_operation_logs";
  const doc = base + "/" + first.rows[0].id;
  for (const [url, init] of [[base, {}], [doc, {}], [base, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { actorUid: { stringValue: tag } } }),
  }]]) {
    const res = await fetch(url, { ...init, redirect: "error" });
    assert.equal(res.status, 403);
  }
});
