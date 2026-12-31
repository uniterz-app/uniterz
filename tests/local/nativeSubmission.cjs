const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { memoryDb } = require("./memory.cjs");
const { gameId, demoHandler, seedGame } = require("./service.cjs");

module.exports = async function exerciseNativeSubmission(t, platform) {
  const db = memoryDb();
  const uid = "demo1";
  const handle = demoHandler(db, {
    verifyIdToken: async token => {
      assert.equal(token, "demo-token");
      return { uid };
    },
  });
  await seedGame(db);
  const native = createRequire(require.resolve("../../apps/native/index.ts"));
  // 実際の Native 送信処理を使い、端末情報・認証状態・通信だけを置き換える。
  function stub(name, exports) {
    const id = native.resolve(name);
    const old = require.cache[id];
    require.cache[id] = { id, filename: id, loaded: true, exports };
    t.after(() => { if (old) require.cache[id] = old; else delete require.cache[id]; });
  }
  stub("react-native", { Platform: { OS: platform } });
  stub("expo-constants", { expoConfig: { extra: { localOnly: true } } });
  stub("expo-modules-core", { requireOptionalNativeModule: () => ({ applicationId: "com.uniterz.app.dev" }) });
  const auth = { currentUser: null };
  stub("./src/lib/firebase.ts", { auth });
  const original = globalThis.fetch;
  const calls = [];
  globalThis.__DEV__ = false;
  globalThis.fetch = async (url, init) => {
    calls.push(url);
    return handle(new Request(url, init));
  };
  t.after(() => { globalThis.fetch = original; delete globalThis.__DEV__; });
  native("./src/lib/installLocalGuard.ts");
  const api = native("./src/features/games/submitPredictionApi.ts");
  const pick = { gameId, winner: "home", scoreHome: 110, scoreAway: 100 };
  await assert.rejects(api.createPredictionPostApi(pick), { status: 401 });
  await assert.rejects(fetch("https://www.uniterz.app/api/posts_v2"), /外部通信/);
  assert.equal(calls.length, 0);
  auth.currentUser = { getIdToken: async () => "demo-token" };
  const id = await api.createPredictionPostApi(pick);
  assert.equal((await db.doc("posts/" + id).get()).data().authorUid, uid);
  await assert.rejects(api.createPredictionPostApi(pick), { status: 409, existingPostId: id });
  const host = platform === "ios" ? "127.0.0.1" : "10.0.2.2";
  const base = "http://" + host + ":13000/api/posts_v2";
  assert.deepEqual(calls, [base, base]);
  const game = db.doc("games/" + gameId);
  const away = { winner: "away", scoreHome: 98, scoreAway: 104 };
  await api.updatePredictionPostApi(id, away);
  assert.deepEqual((await game.get()).data().marketPickCounts, { home: 0, away: 1, draw: 0 });
  assert.equal((await game.get()).data().marginPickCounts.away[6], 1);
  await api.deletePredictionPostApi(id);
  assert.equal((await db.doc("posts/" + id).get()).exists, false);
  assert.equal((await game.get()).data().market.total, 0);
  assert.deepEqual((await db.doc("gamePredictors/" + gameId).get()).data().uids, []);

  await assert.rejects(api.createPredictionPostsBatchApi([pick]), { status: 403, code: "pro_required" });
  const { Timestamp } = require("firebase-admin/firestore");
  await db.doc("users/" + uid).set({ plan: "pro", proUntil: Timestamp.fromMillis(Date.now() + 60000) });
  const second = { ...pick, gameId: "nba-demo-002" };
  const { startAt, startAtJst, league, status } = (await game.get()).data();
  await db.doc("games/" + second.gameId).set({ startAt, startAtJst, league, status });
  const batch = await api.createPredictionPostsBatchApi([pick, second, pick]);
  assert.deepEqual(batch.okIds, [gameId, second.gameId]);
  assert.equal(batch.submitted, 2);
  await game.set({ status: "live" }, { merge: true });
  await assert.rejects(api.updatePredictionPostApi(id, away), { status: 403 });
  await assert.rejects(api.deletePredictionPostApi(id), { status: 403 });
  assert.equal((await db.doc("posts/" + id).get()).data().prediction.winner, "home");
  assert.equal((await game.get()).data().predictorCount, 1);
  assert.ok(calls.every(url => url.startsWith(base)));
};
