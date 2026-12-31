const test = require("node:test");
const assert = require("node:assert/strict");
const { checkTarget } = require("./local/config.cjs");
const { playGame } = require("./local/scenario.cjs");

test("本番・外部ホスト・接続先欠落・認証情報の混入を拒否", () => {
  const project = "demo-uniterz";
  const env = {
    GCLOUD_PROJECT: project, GOOGLE_CLOUD_PROJECT: project, FIREBASE_PROJECT_ID: project,
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:19099",
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:18080",
    FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:19199",
  };
  checkTarget(env);
  for (const key of Object.keys(env)) {
    assert.throws(() => checkTarget({ ...env, [key]: undefined }));
    assert.throws(() => checkTarget({ ...env, [key]: "production.invalid" }));
  }
  assert.throws(() => checkTarget({ ...env, GOOGLE_APPLICATION_CREDENTIALS: "forbidden" }));
});

const { memoryDb } = require("./local/memory.cjs");

test("オフライン予想API／未認証・同点・重複・締切・採点・順位", async () => {
  const players = [1, 2, 3].map(n => ({ uid: "demo" + n, token: "fake" + n }));
  const auth = { verifyIdToken: async token => players.find(p => p.token === token) };
  await playGame(memoryDb(), auth, players);
});
