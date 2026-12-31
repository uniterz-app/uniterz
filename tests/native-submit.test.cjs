const test = require("node:test");
const exercise = require("./local/nativeSubmission.cjs");

// OS ごとに別プロセスにして、読み込み時に確定する接続先を分離する。
test("android の送信処理で認証、重複、編集、削除、一括、締切を検証", t => exercise(t, "android"));
