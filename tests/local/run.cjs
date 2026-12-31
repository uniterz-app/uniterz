// CLI は一時ディレクトリで実行。親の .firebaserc、.env、Functions は使用しない。
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { project, emulators } = require("./config.cjs");
const serve = process.argv[2] === "--serve";
const root = path.resolve(__dirname, "../..");
const tmp = path.join(root, ".tmp");
fs.mkdirSync(tmp, { recursive: true });
const cwd = fs.mkdtempSync(path.join(tmp, "demo-"));
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, CI: "true",
  NO_UPDATE_NOTIFIER: "1", FIREBASE_CLI_DISABLE_USAGE: "true",
  GCLOUD_PROJECT: project, GOOGLE_CLOUD_PROJECT: project, FIREBASE_PROJECT_ID: project,
  XDG_CONFIG_HOME: cwd, TMPDIR: cwd,
};
if (fs.existsSync("/opt/homebrew/opt/openjdk@21/bin/java")) {
  env.PATH = "/opt/homebrew/opt/openjdk@21/bin:" + env.PATH;
}
try {
  for (const file of ["firestore.rules", "firestore.indexes.json", "storage.rules"]) {
    fs.copyFileSync(path.join(root, file), path.join(cwd, file));
  }
  fs.writeFileSync(path.join(cwd, ".firebaserc"), JSON.stringify({ projects: { default: project } }));
  fs.writeFileSync(path.join(cwd, "firebase.json"), JSON.stringify({
    firestore: { rules: "firestore.rules", indexes: "firestore.indexes.json" },
    storage: { rules: "storage.rules" }, emulators,
  }));
  // PATH の CLI を優先。未導入時は npm の固定バージョンを使う。
  const installed = process.env.FIREBASE_CLI ||
    env.PATH.split(path.delimiter).map(dir => path.join(dir, "firebase")).find(file => fs.existsSync(file));
  const result = spawnSync(installed || "npx", [
    ...(installed ? [] : ["--yes", "firebase-tools@15.37.0"]),
    "emulators:exec", "--project", project, "--only", "auth,firestore,storage",
    process.argv[2] === "--load" ? "cd ../.. && node --require tsx/cjs --test tests/local/load.test.cjs"
      : serve ? "cd ../.. && node --require tsx/cjs tests/local/serve.cjs"
      : "cd ../.. && node --require tsx/cjs --test tests/local/firebase.test.cjs",
  ], { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  const debug = path.join(cwd, "firestore-debug.log");
  if (result.status && fs.existsSync(debug) &&
      fs.readFileSync(debug, "utf8").includes("SocketException: Operation not permitted")) {
    console.error("Firestore Emulator の待ち受けが拒否されました。ローカルポートを開ける環境が必要です。");
  }
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
