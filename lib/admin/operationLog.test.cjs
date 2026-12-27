const test = require("node:test");
const assert = require("node:assert/strict");
const { FieldValue } = require("firebase-admin/firestore");
const { adminUpdateRedemption } = require("../redemption/redemptionServer");
const { createPartnerCodeAdmin, setPartnerCodeActiveAdmin } = require("../referral/referralPartnerAdmin");
const { createGroupBattle } = require("../groupBattles/server/createBattle");
const { setGroupBattlePhase } = require("../groupBattles/server/setPhase");
const { writeNbaTradeMachineLedgerSnapshot } = require("../nba/tradeMachine/nbaTradeMachineLedgerSnapshot");

// Each transaction or batch stages a private copy until commit.
function fixture() {
  const rows = new Map();
  let seq = 0;
  const db = {
    rows,
    collection(name) {
      return {
        doc(id = String(++seq)) {
          const path = name + "/" + id;
          return {
            id, path,
            collection: sub => db.collection(path + "/" + sub),
            async get() {
              const data = rows.get(path);
              return { id, exists: !!data, data: () => data, get: k => data[k], updateTime: 1 };
            },
            async update(data) { rows.set(path, { ...rows.get(path), ...data }); },
            async set(data) { rows.set(path, data); },
          };
        },
        where() { return this; },
        async get() { return { docs: [] }; },
      };
    },
    batch() {
      const staged = new Map();
      return {
        get: ref => ref.get(),
        create(ref, data) {
          if (rows.has(ref.path)) throw Object.assign(Error("exists"), { code: 6 });
          staged.set(ref.path, data);
        },
        set(ref, data, options) {
          staged.set(ref.path, options?.merge ? { ...rows.get(ref.path), ...data } : data);
        },
        update(ref, data) { this.set(ref, data, { merge: true }); },
        async commit() {
          if (db.failLog && [...staged.keys()].some(k => k.startsWith("admin_operation_logs/")))
            throw Error("audit unavailable");
          for (const [k, v] of staged) rows.set(k, v);
        },
      };
    },
    async runTransaction(fn) {
      const tx = db.batch();
      const result = await fn(tx);
      await tx.commit();
      return result;
    },
    logs() {
      return [...rows].filter(([k]) => k.startsWith("admin_operation_logs/")).map(([,v]) => v);
    },
  };
  return db;
}

test("交換履歴は操作した管理者と変更項目だけを記録し配送情報と本文を除外", async () => {
  const db = fixture();
  db.rows.set("unit_redemptions/r1", { status: "pending", uid: "private", shippingAddress: "private" });
  const result = await adminUpdateRedemption(db, "staff-a", "r1", {
    status: "approved", trackingNumber: "private", adminNote: "private",
  });
  assert.equal(result.ok, true);
  assert.deepEqual(db.logs(), [{
    action: "redemption.update", actorUid: "staff-a", targetId: "r1",
    at: FieldValue.serverTimestamp(), from: "pending", to: "approved",
    fields: ["status", "trackingNumber", "adminNote"],
  }]);
  assert.equal((await adminUpdateRedemption(db, "staff-b", "r1", { status: "draft" })).ok, false);
  assert.equal(db.logs().length, 1);
});

test("紹介コードの発行と停止を同じ識別子で追跡し、コードと名称は保存しない", async () => {
  const db = fixture();
  const input = { code: "DEMO1234", label: "private" };
  assert.equal((await createPartnerCodeAdmin(db, "staff-a", input)).ok, true);
  assert.equal((await createPartnerCodeAdmin(db, "staff-a", input)).ok, false);
  assert.ok(await setPartnerCodeActiveAdmin(db, "staff-b", input.code, false));
  const logs = db.logs();
  assert.equal(logs.length, 2);
  assert.match(logs[0].codeHash, /^[0-9a-f]{64}$/);
  assert.equal(logs[0].codeHash, logs[1].codeHash);
  assert.deepEqual(logs.map(x => x.actorUid), ["staff-a","staff-b"]);
  assert.equal(logs[1].from, true);
  assert.equal(logs[1].to, false);
  assert.doesNotMatch(JSON.stringify(logs), /DEMO1234|private/);
});

test("履歴の書き込み失敗時は交換更新もコード発行も反映しない", async () => {
  const db = fixture();
  db.failLog = true;
  db.rows.set("unit_redemptions/r1", { status: "pending" });
  await assert.rejects(adminUpdateRedemption(db, "staff-a", "r1", { status: "approved" }), /audit unavailable/);
  await assert.rejects(createPartnerCodeAdmin(db, "staff-a", { code: "DEMO1234", label: "" }), /audit unavailable/);
  assert.equal(db.rows.size, 1);
  assert.equal(db.rows.get("unit_redemptions/r1").status, "pending");
});

test("大会作成と手動ロックの2段階を記録し、自動進行を除外", async () => {
  const db = fixture();
  const result = await createGroupBattle(db, {
    name: "demo", createdByUid: "staff-a", startRecruiting: true,
    recruitStartAt: "2026-12-01", recruitEndAt: "2026-12-05",
    battleStartAt: "2026-12-07", battleEndAt: "2026-12-28",
  });
  assert.equal(result.ok, true);
  assert.equal((await setGroupBattlePhase(db, result.battleId, "battle", "staff-b")).ok, true);
  assert.equal((await setGroupBattlePhase(db, result.battleId, "settling")).ok, true);
  assert.deepEqual(db.logs().map(x => [x.actorUid, x.to]), [
    ["staff-a", "recruiting"], ["staff-b", "locking"], ["staff-b", "battle"],
  ]);
});

test("台帳は手動保存のみ記録し、自動更新と公開データには混ぜない", async () => {
  const db = fixture();
  const params = { seasonKey: "2026-27", teams: [] };
  await writeNbaTradeMachineLedgerSnapshot(db, params);
  assert.equal(db.logs().length, 0);
  await writeNbaTradeMachineLedgerSnapshot(db, { ...params, actorUid: "staff-b" });
  assert.equal(db.logs()[0].action, "ledger.save");
  assert.equal(db.logs()[0].actorUid, "staff-b");
  assert.ok(!("actorUid" in db.rows.get("nbaTradeMachineLedger/2026-27")));
});

test("交換の注文確定で履歴の保存に失敗してもUnit残高と台帳は変わらない", async () => {
  const db = fixture();
  db.rows.set("unit_redemptions/r2", {
    status: "approved", uid: "demo", unitsReserved: true, unitsRequired: 300,
  });
  db.rows.set("users/demo", { unitBalance: 500, unitReserved: 300 });
  db.failLog = true;
  await assert.rejects(adminUpdateRedemption(db, "staff-a", "r2", { status: "ordered" }), /audit unavailable/);
  assert.deepEqual(db.rows.get("users/demo"), { unitBalance: 500, unitReserved: 300 });
  assert.equal(db.rows.get("unit_redemptions/r2").status, "approved");
  assert.equal(db.rows.size, 2);
  db.failLog = false;
  await adminUpdateRedemption(db, "staff-a", "r2", { status: "ordered" });
  assert.equal(db.rows.get("unit_ledger/redemption:r2:consume").amount, -300);
  assert.equal(db.logs()[0].to, "ordered");
});
