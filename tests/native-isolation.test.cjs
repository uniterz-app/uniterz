const test = require("node:test");
const assert = require("node:assert/strict");
const { localTarget, allowedLocalRequest } = require("../apps/native/src/lib/localPolicy");
const { project, emulators } = require("./local/config.cjs");
const { build } = require("../apps/native/eas.json");

test("開発・プレビューは本番設定が混入してもローカルに固定", () => {
  for (const profile of [build.development, build.preview]) {
    assert.equal(profile.env.APP_VARIANT, "preview");
    assert.equal(profile.env.EXPO_PUBLIC_LOCAL_ONLY, "1");
    assert.equal(profile.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, project);
    assert.equal(profile.env.EXPO_PUBLIC_UNITERZ_API_BASE_URL, "http://127.0.0.1:13000");
  }
  for (const flags of [[true,false,"com.uniterz.app"], [false,true,"com.uniterz.app"],
    [false,false,"com.uniterz.app.dev"], [false,false,null]]) {
    for (const android of [true, false]) {
      const target = localTarget(...flags, android);
      const host = android ? "10.0.2.2" : "127.0.0.1";
      assert.equal(target.api, "http://" + host + ":13000");
      assert.equal(target.firebase.projectId, project);
      for (const service of ["auth", "firestore", "storage"]) {
        assert.equal(target[service + "Port"], emulators[service].port);
        assert.ok(allowedLocalRequest(target, "http://" + host + ":" + emulators[service].port + "/test"));
      }
      for (const url of ["https://www.uniterz.app/api/posts_v2", "https://firestore.googleapis.com/",
        target.api + "@example.invalid/", target.api + "1/", "http://127.0.0.1:3000/api/posts_v2"]) {
        assert.equal(allowedLocalRequest(target, url), false);
      }
    }
  }
});

test("本番リリースはデモへ切り替えない", () => {
  assert.equal(localTarget(false, false, "com.uniterz.app", true), null);
  assert.equal(localTarget(false, false, "com.uniterz.app", false), null);
  assert.equal(build.production.env.EXPO_PUBLIC_LOCAL_ONLY, undefined);
});
