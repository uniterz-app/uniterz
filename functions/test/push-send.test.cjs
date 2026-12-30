const test = require("node:test");
const assert = require("node:assert/strict");
const { gunzipSync } = require("node:zlib");
const { MockAgent, setGlobalDispatcher } = require("undici");
const sdk = require("firebase-admin/firestore");

// users / prefs は空（既定の設定）、トークンは 1 人 1 件
const deleted = [];
const db = {
  doc: (path) => ({ path, id: path.split("/").pop() }),
  collection: (path) => ({
    get: async () => ({
      docs: [{ id: "t", data: () => ({ expoPushToken: `ExponentPushToken[${path.split("/")[1]}]` }) }],
    }),
  }),
  getAll: async (...refs) =>
    refs.map((ref) => ({ id: ref.id, exists: !ref.path.includes("/private/"), data: () => ({}) })),
  batch: () => ({ delete: (ref) => deleted.push(ref.path), commit: async () => {} }),
};
Object.defineProperty(sdk, "getFirestore", { value: () => db, configurable: true });

const { sendPushChunks, isRetryablePushError } = require("../src/notifications/sendPushChunks");
const { sendExpoPushToUids } = require("../src/notifications/sendExpoPush");

const httpError = (statusCode) => Object.assign(new Error(`status ${statusCode}`), { statusCode });
const ok = (chunk) => chunk.map((id) => ({ status: "ok", id: String(id) }));

test("一時的なエラーだけ送り直す", () => {
  for (const status of [429, 500, 502, 503]) assert.equal(isRetryablePushError(httpError(status)), true);
  for (const status of [400, 401, 413]) assert.equal(isRetryablePushError(httpError(status)), false);
  assert.equal(isRetryablePushError(new TypeError("fetch failed")), true);
  // 件数不一致などは受け付け済みかもしれないので送り直さない
  assert.equal(isRetryablePushError(new Error("Expected Expo to respond with 2 tickets")), false);
});

test("間隔を広げて送り直し、成功したら次の組へ進む", async () => {
  const waits = [];
  let failures = 2;
  const calls = [];
  const result = await sendPushChunks({
    chunks: [[1, 2], [3]],
    sleep: async (ms) => waits.push(ms),
    send: async (chunk) => {
      calls.push(chunk);
      if (failures-- > 0) throw httpError(503);
      return ok(chunk);
    },
  });
  assert.deepEqual(waits, [2000, 4000]);
  assert.deepEqual(calls, [[1, 2], [1, 2], [1, 2], [3]]);
  assert.equal(result.failedMessages, 0);
  assert.equal(result.delivered.length, 2);
});

test("待ち時間は全体の上限を超えず、残りの組も 1 回は送る", async () => {
  let waited = 0;
  const calls = [];
  const result = await sendPushChunks({
    chunks: [[1], [2], [3]],
    retryBudgetMs: 15_000,
    sleep: async (ms) => { waited += ms; },
    send: async (chunk) => { calls.push(chunk[0]); throw httpError(503); },
  });
  assert.equal(waited, 14_000);
  assert.deepEqual(calls, [1, 1, 1, 1, 2, 3]);
  assert.equal(result.failedMessages, 3);
});

/** 実際の Expo SDK を通す。handler は送られた messages を受けて [status, body] を返す */
function mockExpo(handler) {
  const agent = new MockAgent();
  agent.disableNetConnect();
  const requests = [];
  agent
    .get("https://exp.host")
    .intercept({ path: /push\/send/, method: "POST" })
    .reply((opts) => {
      const raw = Buffer.from(opts.body);
      const messages = JSON.parse(raw[0] === 0x1f ? gunzipSync(raw) : raw);
      requests.push(messages);
      const [statusCode, data] = handler(messages, requests.length);
      return { statusCode, data: typeof data === "string" ? data : JSON.stringify(data) };
    })
    .persist();
  setGlobalDispatcher(agent);
  return requests;
}
const accepted = (messages) => [200, { data: messages.map((_, i) => ({ status: "ok", id: `r${i}` })) }];
const upstreamError = [503, "upstream connect error or disconnect/reset before headers. reset reason: connection termination"];
const targets = (n) => Array.from({ length: n }, (_, i) => ({ uid: `u${i}` }));

test("503 のあと同じ ID で送り直し、全員に届く", async () => {
  const requests = mockExpo((messages, n) => (n === 1 ? upstreamError : accepted(messages)));
  const result = await sendExpoPushToUids({ type: "prediction_slate_nudge", targets: targets(150) });
  assert.deepEqual(result, { sent: 150, skipped: 0, failed: 0 });
  assert.deepEqual(requests.map((r) => r.length), [100, 100, 50]);
  assert.deepEqual(requests[0], requests[1]);
  const ids = [...requests[1], ...requests[2]].map((m) => m.collapseId);
  assert.equal(new Set(ids).size, 150);
  assert.ok(requests[1].every((m) => m.tag === m.collapseId));
});

test("1 組が失敗しても残りは送り、無効トークンは正しい人の分を消す", async () => {
  deleted.length = 0;
  mockExpo((messages, n) => {
    if (n === 1) return upstreamError;
    const [status, body] = accepted(messages);
    body.data[3] = { status: "error", message: "x", details: { error: "DeviceNotRegistered" } };
    return [status, body];
  });
  const result = await sendExpoPushToUids({
    type: "prediction_slate_nudge", targets: targets(150), retryBudgetMs: 0,
  });
  assert.deepEqual(result, { sent: 49, skipped: 101, failed: 100 });
  assert.deepEqual(deleted, ["users/u103/pushTokens/t"]);
});

test("1 組も送れなければ投げる（呼び出し元が送信済みにしない）", async () => {
  mockExpo(() => upstreamError);
  await assert.rejects(
    sendExpoPushToUids({ type: "prediction_slate_nudge", targets: targets(150), retryBudgetMs: 0 }),
    /status code 503/
  );
});
