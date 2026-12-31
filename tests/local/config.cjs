const assert = require("node:assert/strict");
const project = "demo-uniterz";
const local = (port) => ({ host: "127.0.0.1", port });
const emulators = {
  auth: local(19099), firestore: local(18080), storage: local(19199),
  ui: { enabled: false }, hub: local(14400), logging: local(14500),
};
function checkTarget(env) {
  // 接続設定の不一致でも実際の値（認証情報を含む可能性あり）は出力しない。
  assert.ok(env.GCLOUD_PROJECT === project, "GCLOUD_PROJECT");
  for (const [key, value] of Object.entries({
    GOOGLE_CLOUD_PROJECT: project, FIREBASE_PROJECT_ID: project,
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:19099",
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:18080",
    FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:19199",
  })) assert.ok(env[key] === value, key);
  for (const key of ["GOOGLE_APPLICATION_CREDENTIALS", "FIREBASE_PRIVATE_KEY", "FIREBASE_TOKEN"]) {
    assert.ok(!env[key], key);
  }
}
module.exports = { project, emulators, checkTarget };
