const test = require("node:test");
const assert = require("node:assert/strict");
const { Firestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

// SDK の更新マップ検証だけを利用。バッチは commit せず、すべての保存先はメモリ。
const validator = new Firestore({ projectId: "demo-uniterz" });
const now = Date.parse("2026-12-25T12:00:00Z");
const kickoff = Date.parse("2026-12-26T01:00:00Z");
const store = new Map();
const ref = path => ({
  get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
  create(value) {
    if (store.has(path)) throw Object.assign(Error("duplicate"), { code: 6 });
    store.set(path, value);
  },
  set(value, opts) {
    value = { ...value };
    for (const [key, op] of Object.entries(value)) {
      const old = store.get(path)?.[key];
      if (op instanceof FieldValue.increment(1).constructor) value[key] = (old ?? 0) + op.operand;
      if (op instanceof FieldValue.arrayUnion(1).constructor)
        value[key] = [...new Set([...(old ?? []), ...op.elements])];
      if (op instanceof FieldValue.arrayRemove(1).constructor)
        value[key] = (old ?? []).filter(v => !op.elements.includes(v));
    }
    store.set(path, opts?.merge ? { ...store.get(path), ...value } : value);
  },
  update(value) {
    validator.batch().update(validator.doc(path), value);
    store.set(path, { ...store.get(path), ...value });
  },
  delete() { store.delete(path); },
});
// トランザクションを直列化し、書き込みの途中で失敗した場合は全件を戻す。
let tail = Promise.resolve();
function transaction(writes) {
  return {
    get(r) { assert.equal(writes.length, 0); return r.get(); },
    create: (r, value) => writes.push(() => r.create(value)),
    update: (r, value) => writes.push(() => r.update(value)),
    delete: r => writes.push(() => r.delete()),
    set: (r, ...args) => writes.push(() => r.set(...args)),
  };
}
const db = {
  doc: ref,
  async getAll(...refs) {
    const mask = refs.at(-1)?.fieldMask;
    if (mask) refs.pop();
    return Promise.all(refs.map(async r => {
      const snap = await r.get();
      if (!mask || !snap.exists) return snap;
      const data = snap.data();
      const fields = Object.entries(data).filter(([key]) => mask.includes(key));
      return { exists: true, data: () => Object.fromEntries(fields) };
    }));
  },
  runTransaction(run) {
    const next = tail.then(async () => {
      const writes = [];
      const result = await run(transaction(writes));
      const before = new Map(store);
      try {
        for (const write of writes) await write();
      } catch (error) {
        store.clear();
        for (const [key, value] of before) store.set(key, value);
        throw error;
      }
      return result;
    });
    tail = next.then(() => {}, () => {});
    return next;
  },
  collection(name) {
    const filters = [];
    return {
      doc: id => ref(name + "/" + id),
      where(key, op, value) {
        assert.equal(op, "==");
        filters.push([key, value]);
        return this;
      },
      limit(n) { assert.equal(n, 1); return this; },
      async get() {
        const docs = [...store].filter(([path, row]) => path.startsWith(name + "/") &&
          filters.every(([key, value]) => row[key] === value))
          .map(([path]) => ({ id: path.split("/")[1] }));
        return { empty: !docs.length, docs };
      },
    };
  },
};
const id = require.resolve("../lib/firebaseAdmin");
assert.ok(!require.cache[id]);
require.cache[id] = { id, filename: id, loaded: true, exports: {
  getAdminDb: () => db,
  getAdminAuth: () => ({ verifyIdToken: async uid => ({ uid }) }),
} };
const { POST } = require("../app/api/posts_v2/batch/route");
const edit = require("../app/api/posts_v2/[id]/route");
const { deterministicPostV2Id } = require("../lib/predict/gameKickoffLock");
const { batchPredictGameDayKey } = require("../lib/predict/batchPredict");
const scorer = { playerId: "p1", teamId: "bos" };
const prediction = { winner: "home", score: { home: 110, away: 100 } };
const item = gameId => ({ gameId, prediction, comment: "demo" });
const postId = deterministicPostV2Id("owner", "g1");
const postKey = "posts/" + postId;
const game = startAtJst => ({
  startAtJst, status: "scheduled", league: "nba",
  home: { teamId: "bos" }, away: { teamId: "bkn" },
});
function request(method, uid, body) {
  return new Request("https://offline.invalid/api/posts_v2", {
    method, headers: uid ? { authorization: "Bearer " + uid } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
function submit(items, uid = "owner") {
  return POST(request("POST", uid, { items }));
}
function change(method, body, uid = "owner") {
  return edit[method](request(method, uid, body), { params: Promise.resolve({ id: postId }) });
}
function seedPost() {
  store.set(postKey, { schemaVersion: 2, authorUid: "owner", gameId: "g1", league: "nba",
    prediction: { ...prediction, goalScorer: scorer }, comment: "private" });
}

test.beforeEach(t => {
  store.clear();
  t.mock.method(Date, "now", () => now);
  store.set("users/owner", { plan: "pro", proUntil: Timestamp.fromMillis(now + 1000) });
  store.set("games/g1", game(Timestamp.fromMillis(kickoff)));
});

test("一括：未認証、無料会員、Pro期限到達時は保存しない", async () => {
  assert.equal((await submit([item("g1")], null)).status, 401);
  store.set("users/free", { plan: "free" });
  assert.equal((await submit([item("g1")], "free")).status, 403);
  store.set("users/owner", { plan: "pro", proUntil: Timestamp.fromMillis(now) });
  assert.equal((await submit([item("g1")])).status, 403);
  assert.equal(store.has(postKey), false);
});

test("一括：0件・16件を拒否し、15件は1回ずつ保存", async () => {
  const items = Array.from({ length: 16 }, (_, i) => item("g" + (i + 1)));
  for (const row of items) store.set("games/" + row.gameId, game(kickoff));
  for (const invalid of [[], items]) assert.equal((await submit(invalid)).status, 400);
  assert.equal(store.has(postKey), false);
  const data = await (await submit(items.slice(0, 15))).json();
  assert.equal(data.submitted, 15);
  assert.equal(new Set(data.results.map(r => r.id)).size, 15);
  assert.equal(store.has("posts/" + deterministicPostV2Id("owner", "g16")), false);
});

test("一括：米東部の深夜をまたぐと全件拒否し、日次枠も消費しない", async () => {
  store.set("games/g2", game(Date.parse("2026-12-26T05:00:00Z")));
  const response = await submit([item("g1"), item("g2")]);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "multiple_days");
  assert.equal([...store.keys()].some(k => /^(posts|rate_limits)\//.test(k)), false);
});

test("試合日：NBAは夏冬の米東部、J1は日本時間で日付を切り替える", () => {
  for (const [league, instant, day] of [
    ["nba", "2026-07-02T04:00:00Z", "2026-07-02"],
    ["nba", "2026-12-26T05:00:00Z", "2026-12-26"],
    ["j1", "2026-12-25T15:00:00Z", "2026-12-26"],
  ]) {
    const time = Date.parse(instant);
    assert.notEqual(batchPredictGameDayKey(league, time - 1), day);
    assert.equal(batchPredictGameDayKey(league, time), day);
  }
});

test("一括：成功・重複・未登録・同点・試合中を送信順に返す", async () => {
  store.set("games/g2", { ...game(kickoff), status: "live" });
  store.set("games/g3", game(kickoff));
  const tie = { ...item("g3"), prediction: { winner: "home", score: { home: 99, away: 99 } } };
  const res = await submit([item("g1"), item("g1"), item("missing"), tie, item("g2")]);
  const data = await res.json();
  assert.equal(data.submitted, 1);
  assert.deepEqual(data.results.map(r => r.gameId), ["g1","g1","missing","g3","g2"]);
  assert.equal(data.results[1].error, "duplicate");
  assert.equal(data.results[1].id, postId);
  assert.equal(data.results[2].error, "game not found");
  assert.equal(data.results[3].ok, false);
  assert.equal(data.results[4].error, "locked: game started");
  assert.equal(store.get("games/g1").market.total, 1);
});

test("投稿：本人以外に予想本文を返さず編集・削除を拒否", async t => {
  seedPost();
  t.mock.method(console, "error", () => {});
  const other = await (await change("GET", undefined, "other")).json();
  assert.equal(other.prediction, undefined);
  assert.equal(other.comment, undefined);
  assert.equal((await change("PATCH", { comment: "x" }, "other")).status, 403);
  assert.equal((await change("DELETE", undefined, "other")).status, 403);
  assert.equal(store.get(postKey).comment, "private");
});

test("投稿：開始1ms前まで編集可、開始時刻ちょうどから編集・削除不可", async t => {
  seedPost();
  t.mock.method(console, "error", () => {});
  Date.now.mock.mockImplementation(() => kickoff - 1);
  assert.equal((await change("PATCH", { comment: "saved" })).status, 200);
  assert.deepEqual(store.get(postKey).prediction.goalScorer, scorer);
  Date.now.mock.mockImplementation(() => kickoff);
  assert.equal((await change("PATCH", { comment: "late" })).status, 403);
  assert.equal((await change("DELETE")).status, 403);
  assert.equal(store.get(postKey).comment, "saved");
  assert.equal((await (await change("GET")).json()).editable, false);
});

test("投稿：最多得点者を解除し再選択、試合外のチームは拒否", async () => {
  seedPost();
  const pick = goalScorer => change("PATCH", { prediction: { ...prediction, goalScorer } });
  assert.equal((await pick(null)).status, 200);
  assert.deepEqual(store.get(postKey).prediction, prediction);
  assert.equal((await pick(scorer)).status, 200);
  assert.equal(store.get(postKey).prediction.goalScorer.playerId, "p1");
  assert.equal((await pick({ ...scorer, teamId: "other" })).status, 400);
  assert.equal(store.get(postKey).prediction.goalScorer.teamId, "bos");
});

test("投稿：勝者変更と削除で勝敗票・点差票を二重計上しない", async () => {
  await submit([item("g1")]);
  const switched = { winner: "away", score: { home: 100, away: 106 } };
  assert.equal((await change("PATCH", { prediction: switched })).status, 200);
  const updated = store.get("games/g1");
  assert.deepEqual(updated.marketPickCounts, { home: 0, away: 1, draw: 0 });
  assert.equal(updated.marginPickCounts.home[10], 0);
  assert.equal(updated.marginPickCounts.away[6], 1);
  assert.equal((await change("DELETE")).status, 200);
  assert.equal(store.has(postKey), false);
  assert.equal(store.get("games/g1").market.total, 0);
  assert.equal(store.get("games/g1").marginPickCounts.away[6], 0);
});

const single = require("../app/api/posts_v2/route").POST;
function captureFailures(t) {
  const logs = [];
  t.mock.method(console, "error", (...args) => logs.push(args));
  t.mock.method(console, "warn", (...args) => logs.push(args));
  return logs;
}
function breakStorage(t, collection, method) {
  const original = db.collection;
  t.mock.method(db, "collection", name => {
    const col = original(name);
    if (name !== collection) return col;
    const doc = col.doc;
    col.doc = id => ({ ...doc(id), [method]: async () => {
      throw Object.assign(new Error("private-token owner"), { code: 14 });
    } });
    return col;
  });
}

test("試合取得障害：閲覧時は編集不可、変更・削除は500で内部情報を返さない", async t => {
  seedPost();
  const logs = captureFailures(t);
  breakStorage(t, "games", "get");
  assert.equal((await (await change("GET")).json()).editable, false);
  for (const method of ["PATCH", "DELETE"]) {
    const res = await change(method, method === "PATCH" ? { comment: "new" } : undefined);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { ok: false, error: "server error" });
  }
  assert.equal(store.get(postKey).comment, "private");
  assert.doesNotMatch(JSON.stringify(logs), /private-token|owner/);
  assert.deepEqual(logs.map(([line]) => JSON.parse(line).operation), ["read", "edit", "delete"]);
});

test("保存障害：単発500と一括200内の失敗をそれぞれ1回記録", async t => {
  const logs = captureFailures(t);
  breakStorage(t, "posts", "create");
  assert.equal((await single(request("POST", "owner", item("g1")))).status, 500);
  const batch = await submit([item("g1")]);
  assert.equal(batch.status, 200);
  assert.equal((await batch.json()).submitted, 0);
  assert.deepEqual(logs.map(([line]) => JSON.parse(line)), ["create", "batch"].map(operation =>
    ({ event: "prediction_failure", operation, stage: "write", grpcCode: 14 })));
});

test("期限切れの認証は全操作401、重複・権限不足とともに障害ログ対象外", async t => {
  const logs = captureFailures(t);
  seedPost();
  assert.equal((await change("DELETE", undefined, "other")).status, 403);
  assert.equal((await single(request("POST", "owner", item("g1")))).status, 409);
  t.mock.method(require("../lib/firebaseAdmin"), "getAdminAuth", () => ({
    verifyIdToken: async () => { throw Object.assign(Error("private"), { code: "auth/id-token-expired" }); },
  }));
  for (const res of [await single(request("POST", "owner", item("g1"))), await submit([item("g1")]),
    await change("GET"), await change("PATCH", {}), await change("DELETE")]) {
    assert.equal(res.status, 401);
  }
  assert.deepEqual(logs, []);
});

test("試合開始時刻が非有限の場合は編集・削除を許可しない", async t => {
  seedPost();
  captureFailures(t);
  for (const invalid of [{ seconds: Infinity }, { toMillis: () => NaN }, new Date(NaN)]) {
    store.set("games/g1", game(invalid));
    assert.equal((await change("PATCH", { comment: "new" })).status, 403);
    assert.equal((await change("DELETE")).status, 403);
  }
  assert.equal(store.get(postKey).comment, "private");
});

test("認証基盤の障害は401と区別し、内部情報を含めず操作ごとに1回記録", async t => {
  const logs = captureFailures(t);
  t.mock.method(require("../lib/firebaseAdmin"), "getAdminAuth", () => ({
    verifyIdToken: async () => { throw Object.assign(Error("private"), { code: "auth/internal-error" }); },
  }));
  for (const res of [await single(request("POST", "owner", item("g1"))), await submit([item("g1")]),
    await change("GET"), await change("PATCH", {}), await change("DELETE")]) {
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { ok: false, error: "auth_config" });
  }
  assert.deepEqual(logs, ["create", "batch", "read", "edit", "delete"].map(operation =>
    [JSON.stringify({ event: "prediction_failure", operation, stage: "auth" })]));
  assert.equal(store.has(postKey), false);
});

test("削除：トランザクションが失敗したら投稿と票を残す", async t => {
  await submit([item("g1")]);
  captureFailures(t);
  t.mock.method(db, "runTransaction", async () => { throw Error("offline"); });
  assert.equal((await change("DELETE")).status, 500);
  assert.equal(store.has(postKey), true);
  assert.equal(store.get("games/g1").market.total, 1);
});

const away = { winner: "away", score: { home: 100, away: 106 } };
const create = uid => single(request("POST", uid, item("g1")));

test("同一試合に100人が並行投稿しても投稿者・勝敗・点差票が一致する", async () => {
  const responses = await Promise.all(Array.from({ length: 100 }, (_, i) => create("user" + i)));
  assert.equal(responses.filter(r => r.status === 201).length, 100);
  const row = store.get("games/g1");
  assert.equal(row.predictorCount, 100);
  assert.equal(row.marketPickCounts.home, 100);
  assert.equal(row.marginPickCounts.home[10], 100);
  assert.equal(new Set(store.get("gamePredictors/g1").uids).size, 100);
  assert.equal([...store.keys()].filter(k => k.startsWith("posts/")).length, 100);
});

test("同一ユーザーの投稿50回と編集50回で票は1件だけ", async () => {
  const responses = await Promise.all(Array.from({ length: 50 }, () => create("owner")));
  assert.equal(responses.filter(r => r.status === 201).length, 1);
  assert.equal(responses.filter(r => r.status === 409).length, 49);
  const edits = await Promise.all(Array.from({ length: 50 }, () => change("PATCH", { prediction: away })));
  assert.ok(edits.every(r => r.status === 200));
  const row = store.get("games/g1");
  assert.equal(row.predictorCount, 1);
  assert.deepEqual(row.marketPickCounts, { home: 0, away: 1, draw: 0 });
  assert.equal(row.marginPickCounts.home[10], 0);
  assert.equal(row.marginPickCounts.away[6], 1);
  assert.equal(store.get(postKey).prediction.winner, "away");
});

test("集計失敗で新規投稿・投稿者一覧・票をすべて取り消す", async t => {
  captureFailures(t);
  breakStorage(t, "games", "set");
  assert.equal((await create("owner")).status, 500);
  assert.equal(store.has(postKey), false);
  assert.equal(store.has("gamePredictors/g1"), false);
  assert.equal(store.get("games/g1").market, undefined);
});

test("編集の集計失敗で元の予想・票を維持する", async t => {
  await create("owner");
  captureFailures(t);
  breakStorage(t, "games", "set");
  assert.equal((await change("PATCH", { prediction: away, comment: "changed" })).status, 500);
  assert.equal(store.get(postKey).prediction.winner, "home");
  assert.equal(store.get(postKey).comment, "demo");
  assert.equal(store.get("games/g1").marketPickCounts.home, 1);
});

for (const method of ["POST", "PATCH"]) {
  test(method + "の競合再試行時に締切を迎えたら書き込まない", async t => {
    if (method === "PATCH") await create("owner");
    const runTransaction = db.runTransaction.bind(db);
    let retried = false;
    t.mock.method(db, "runTransaction", run => runTransaction(async tx => {
      const pending = [];
      const trial = transaction(pending);
      const result = await run(trial);
      if (pending.length > 1) {
        retried = true;
        Date.now.mock.mockImplementation(() => kickoff);
        return run(tx);
      }
      for (const write of pending) await write();
      return result;
    }));
    const res = method === "POST" ? await create("owner") : await change("PATCH", { prediction: away });
    assert.equal(retried, true);
    assert.equal(res.status, 403);
    assert.equal(store.get(postKey)?.prediction.winner, method === "POST" ? undefined : "home");
    assert.equal(store.get("games/g1").market?.total ?? 0, method === "POST" ? 0 : 1);
  });
}

test("一括15件の日次枠を1回で確保する", async t => {
  const transactions = t.mock.method(db, "runTransaction");
  const items = Array.from({ length: 15 }, (_, i) => item("g" + i));
  for (const row of items) store.set("games/" + row.gameId, game(kickoff));
  assert.equal((await (await submit(items)).json()).submitted, 15);
  assert.equal(transactions.mock.callCount(), 16);
  assert.equal([...store].find(([key]) => key.startsWith("rate_limits/"))[1].count, 15);
});

test("単発と一括で日次120件を共有し、残り1件なら有効な先頭だけを処理する", async () => {
  const rateKey = "rate_limits/posts_v2__owner__" + Math.floor(now / 86400000) * 86400000;
  store.set(rateKey, { count: 119 });
  store.set("games/g2", game(kickoff));
  const result = await (await submit([{}, item("g1"), item("g2")])).json();
  assert.equal(result.submitted, 1);
  assert.equal(result.results[1].ok, true);
  assert.equal(result.results[2].error, "rate_limited");
  assert.equal((await single(request("POST", "owner", item("g2")))).status, 429);
  assert.equal(store.get(rateKey).count, 120);
});
