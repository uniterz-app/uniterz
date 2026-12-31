const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const native = createRequire(require.resolve("../apps/native/index.ts"));

test("Google ログインの設定、キャンセル、二重送信、再試行（外部通信なし）", async t => {
  function stub(name, exports) {
    const id = native.resolve(name);
    const old = require.cache[id];
    require.cache[id] = { id, filename: id, loaded: true, exports };
    t.after(() => { if (old) require.cache[id] = old; else delete require.cache[id]; });
  }
  const platform = { OS: "ios" };
  const target = { demo: null };
  delete process.env.APP_VARIANT;
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const config = native("./app.config.js");
  stub("react-native", { Platform: platform, StyleSheet: { create: x => x } });
  let googleModule = null;
  stub("expo-modules-core", { requireOptionalNativeModule: name =>
    name === "UniterzGoogleAuth" ? googleModule : null });
  stub("expo-constants", { expoConfig: config });
  stub("./src/lib/networkTarget.ts", target);
  stub("./src/lib/firebase.ts", { auth: {} });
  let initialized = 0;
  stub("./src/features/auth/initNewUserDocNative.ts", {
    async initNewUserDocNative(uid) {
      assert.equal(uid, "demo-user");
      initialized++;
    },
  });
  stub("firebase/auth", {
    GoogleAuthProvider: { credential: token => ({ token }) },
    async signInWithCredential(auth, credential) {
      signIns++;
      assert.equal(credential.token, "demo-token");
      if (mode === "firebase") throw Error("private detail");
      const creationTime = "2026-12-25";
      return { user: { uid: "demo-user", displayName: "Demo",
        metadata: { creationTime, lastSignInTime: mode === "new" ? creationTime : "2026-12-26" } } };
    },
  });
  const social = "./src/features/auth/socialAuthNative.ts";
  const { googleNativeConfig } = native(social);
  const ios = googleNativeConfig();
  assert.ok(ios.clientId.endsWith(".apps.googleusercontent.com"));
  assert.equal(ios.redirectUri, config.ios.scheme + ":/oauthredirect");
  assert.equal(config.ios.scheme, ios.clientId.split(".").reverse().join("."));
  target.demo = {};
  assert.equal(googleNativeConfig(), null);
  target.demo = null;
  platform.OS = "android";
  assert.equal(googleNativeConfig(), null);
  let androidCalls = 0, cleared = 0;
  googleModule = {
    async signIn(serverClientId) {
      androidCalls++;
      assert.equal(serverClientId, android.serverClientId);
      if (mode === "cancel") return null;
      if (mode === "error") throw Error("private detail");
      if (mode === "empty") return "";
      return "demo-token";
    },
    async clearSession() { cleared++; },
  };
  const android = googleNativeConfig();
  assert.equal(android.platform, "android");
  assert.ok(android.serverClientId.endsWith(".apps.googleusercontent.com"));
  assert.notEqual(android.serverClientId, ios.clientId);
  assert.equal(android.redirectUri, undefined);
  target.demo = {};
  assert.equal(googleNativeConfig(), null);
  target.demo = null;
  platform.OS = "ios";
  let mode, prompts = 0, signIns = 0, completed = 0;
  const errors = [], busy = [];
  stub("react", { useRef: current => ({ current }), useState: v => [v, () => {}] });
  globalThis.React = { createElement: (_, props) => props };
  t.after(() => { delete globalThis.React; });
  stub("react/jsx-runtime", { jsx: (_, props) => props, jsxs: (_, props) => props });
  stub("@expo/vector-icons", {});
  stub("expo-auth-session/providers/google", { discovery: {} });
  stub("expo-auth-session", {
    ResponseType: { Code: "code" },
    AuthRequest: class {
      constructor(opts) {
        assert.equal(opts.usePKCE, true);
        assert.equal(opts.responseType, "code");
        assert.equal(opts.clientId, ios.clientId);
        this.codeVerifier = "test-verifier";
      }
      async promptAsync() {
        prompts++;
        if (mode === "cancel" || mode === "error") return { type: mode };
        return { type: "success", params: { code: "test-code" } };
      }
    },
    async exchangeCodeAsync(opts) {
      assert.equal(opts.code, "test-code");
      assert.equal(opts.redirectUri, ios.redirectUri);
      assert.equal(opts.extraParams.code_verifier, "test-verifier");
      if (mode === "exchange") throw Error("private detail");
      return { idToken: "demo-token" };
    },
  });
  const Button = native("./src/features/auth/SocialAuthGoogleNative.tsx").default;
  const button = Button({ config: ios, copy: { socialFailed: "failed" }, locked: false,
    onBusy: v => busy.push(v), onError: m => errors.push(m), onSignedIn: () => completed++ });
  for (mode of ["cancel", "error", "exchange", "firebase", "success"]) {
    button.onPress();
    button.onPress();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(busy.at(-1), false);
  }
  assert.deepEqual(errors, ["failed (G1)", "failed (G2)", "failed (G3)"]);
  assert.deepEqual([prompts, signIns, completed], [5, 2, 1]);
  platform.OS = "android";
  errors.length = 0;
  const androidButton = Button({ config: android, copy: { socialFailed: "failed" }, locked: false,
    onBusy: v => busy.push(v), onError: m => errors.push(m), onSignedIn: () => completed++ });
  for (mode of ["cancel", "error", "empty", "firebase", "success"]) {
    androidButton.onPress();
    androidButton.onPress();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(busy.at(-1), false);
  }
  assert.deepEqual(errors, ["failed (G1)", "failed (G2)", "failed (G3)"]);
  assert.deepEqual([prompts, androidCalls, signIns, completed], [5, 5, 4, 2]);
  assert.equal(initialized, 0);
  mode = "new";
  androidButton.onPress();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual([initialized, completed], [1, 3]);
  const { clearGoogleSession } = native("./src/auth/googleAccountNative.ts");
  await clearGoogleSession();
  target.demo = {};
  await clearGoogleSession();
  assert.equal(cleared, 1);
  target.demo = null;
  googleModule.clearSession = async () => { throw Error("provider offline"); };
  await assert.doesNotReject(clearGoogleSession());
});
