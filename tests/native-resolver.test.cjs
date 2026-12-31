const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

test("開発・プレビューだけ共有コードの Firebase を Native に統一", () => {
  process.env.EXPO_NO_DOTENV = "1";
  const root = path.resolve(__dirname, "..");
  const native = path.join(root, "apps/native/src/lib/firebase.ts");
  const web = path.join(root, "lib/firebase.ts");
  const originModulePath = path.join(root, "lib/profile/profileSettledTodayPosts.ts");
  const resolve = require("../apps/native/metro.config.js").resolver.resolveRequest;
  for (const platform of ["ios", "android"]) {
    for (const [dev, variant, flag, expected] of [
      [true, "production", "0", native],
      [false, "preview", "0", native],
      [false, "production", "1", native],
      [false, "production", "0", web],
    ]) {
      process.env.APP_VARIANT = variant;
      process.env.EXPO_PUBLIC_LOCAL_ONLY = flag;
      for (const name of ["@/lib/firebase", "./lib/firebase", "lib/firebase"]) {
        assert.equal(resolve({ dev, originModulePath }, name, platform).filePath, expected);
      }
    }
  }
});
