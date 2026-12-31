const test = require("node:test");
const assert = require("node:assert/strict");
const { project, emulators } = require("./config.cjs");
const { playGame } = require("./scenario.cjs");

test("demo 専用: ログイン、投稿 API、採点、順位、直接書き込みの拒否", async t => {
  const { db, auth, close } = require("./admin.cjs").openDemo();
  t.after(close);
  const client = require("firebase/app");
  const login = require("firebase/auth");
  const store = require("firebase/firestore");
  const files = require("firebase/storage");
  const local = client.initializeApp({
    projectId: project, apiKey: "demo-only", storageBucket: project + ".appspot.com",
  }, project);
  t.after(() => client.deleteApp(local));
  const userAuth = login.initializeAuth(local, { persistence: login.inMemoryPersistence });
  login.connectAuthEmulator(userAuth, "http://" + process.env.FIREBASE_AUTH_EMULATOR_HOST);
  const clientDb = store.getFirestore(local);
  store.connectFirestoreEmulator(clientDb, emulators.firestore.host, emulators.firestore.port);
  const storage = files.getStorage(local);
  files.connectStorageEmulator(storage, emulators.storage.host, emulators.storage.port);
  const players = [];
  for (const n of [1, 2, 3]) {
    const email = "player" + n + "@example.invalid";
    const password = require("node:crypto").randomUUID();
    await auth.createUser({ email, password });
    const { user } = await login.signInWithEmailAndPassword(userAuth, email, password);
    players.push({ uid: user.uid, token: await user.getIdToken() });
  }
  await playGame(db, auth, players);
  const game = await store.getDoc(store.doc(clientDb, "games/nba-demo-001"));
  assert.equal(game.data().predictorCount, 3);
  await assert.rejects(store.setDoc(store.doc(clientDb, "posts/forbidden"), {
    authorUid: players[2].uid,
  }), { code: "permission-denied" });
  await assert.rejects(files.uploadBytes(files.ref(storage, "avatars/" + players[0].uid + "/test.png"),
    new Uint8Array([1]), { contentType: "image/png" }), { code: "storage/unauthorized" });
});
