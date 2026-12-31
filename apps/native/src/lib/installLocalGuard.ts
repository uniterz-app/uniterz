import { demo } from "./networkTarget";
import { allowedLocalRequest } from "./localPolicy";

if (demo) {
  const target = demo;
  const send = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : "url" in input ? input.url : String(input);
    if (!allowedLocalRequest(target, url)) {
      return Promise.reject(new Error("テスト環境からの外部通信は無効です"));
    }
    return send(input, init);
  };
  // 共有モジュールより先にローカル用の Firebase を初期化する。
  require("./firebase");
}
