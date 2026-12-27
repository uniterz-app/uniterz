const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Firestore, Timestamp } = require("firebase-admin/firestore");

const host = process.env.FIRESTORE_EMULATOR_HOST;
test("Firestore: 同じ試合への並行投稿・重複・編集・削除と締切", {
  skip: !host && "Firestore emulator required", timeout: 120000,
}, async t => {
  assert.match(host, /^127\.0\.0\.1:[1-9]\d{0,4}$/);
  const projectId = "demo-uniterz-logs";
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  const db = new Firestore({ projectId, host, ssl: false });
  t.after(() => db.terminate());
  const users = Array.from({ length: 10 }, (_, i) => "demo-" + i);
  const id = require.resolve("../lib/firebaseAdmin");
  assert.ok(!require.cache[id]);
  require.cache[id] = { id, filename: id, loaded: true, exports: {
    getAdminDb: () => db,
    getAdminAuth: () => ({ verifyIdToken: async token => {
      assert.ok(users.includes(token));
      return { uid: token };
    } }),
  } };
  const { POST } = require("../app/api/posts_v2/route");
  const { PATCH, DELETE } = require("../app/api/posts_v2/[id]/route");
  const gameId = "nba-demo-" + randomUUID();
  const game = db.doc("games/" + gameId);
  await game.set({ league: "nba", status: "scheduled", startAtJst: Timestamp.fromMillis(Date.now() + 3600000),
    home: { teamId: "bos" }, away: { teamId: "bkn" } });
  const home = { winner: "home", score: { home: 110, away: 100 } };
  const away = { winner: "away", score: { home: 100, away: 106 } };
  const ids = new Map();
  async function send(method, uid, expected) {
    const req = new Request("http://127.0.0.1/api/posts_v2", {
      method, headers: { authorization: "Bearer " + uid },
      body: method === "DELETE" ? undefined :
        JSON.stringify({ gameId, prediction: method === "PATCH" ? away : home }),
    });
    const ctx = { params: Promise.resolve({ id: ids.get(uid) }) };
    const res = await ({ POST, PATCH, DELETE })[method](req, ctx);
    assert.equal(res.status, expected, method + " " + uid + " returned " + res.status);
    if (res.status === 201) ids.set(uid, (await res.json()).id);
  }
  const parallel = async (method, group, expected) => {
    const results = await Promise.allSettled(group.map(uid => send(method, uid, expected)));
    const failure = results.find(r => r.status === "rejected");
    if (failure) throw failure.reason;
  };
  await parallel("POST", users, 201);
  await parallel("POST", users, 409);
  await parallel("PATCH", users.slice(0, 5), 200);
  await parallel("DELETE", users.slice(8), 200);
  await game.update({ status: "live" });
  await send("DELETE", users[0], 403);
  await send("PATCH", users[7], 403);
  const row = (await game.get()).data();
  const posts = await db.collection("posts").where("gameId", "==", gameId).get();
  const members = (await db.doc("gamePredictors/" + gameId).get()).data().uids;
  assert.equal(posts.size, 8);
  assert.equal(row.predictorCount, 8);
  assert.deepEqual(members.sort(), users.slice(0, 8));
  assert.deepEqual(row.marketPickCounts, { home: 3, away: 5, draw: 0 });
  assert.equal(row.marginPickCounts.home[10], 3);
  assert.equal(row.marginPickCounts.away[6], 5);
  for (const doc of posts.docs) {
    const { authorUid, prediction } = doc.data();
    assert.equal(doc.id, ids.get(authorUid));
    assert.equal(prediction.winner, users.indexOf(authorUid) < 5 ? "away" : "home");
  }
});
