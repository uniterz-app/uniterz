const test = require("node:test");
const assert = require("node:assert/strict");
const next = require("next/server");
const { logPredictionFailure, predictionErrorResponse, PredictionRequestError } =
  require("../lib/predict/predictionApi");

const webhook = "https://hooks.slack.com/services/Tdemo/Bdemo/SECRET_TEST";
function setup(t) {
  const saved = { VERCEL_ENV: process.env.VERCEL_ENV,
    PREDICTION_SLACK_WEBHOOK_URL: process.env.PREDICTION_SLACK_WEBHOOK_URL };
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.VERCEL_ENV = "production";
  process.env.PREDICTION_SLACK_WEBHOOK_URL = webhook;
  const queue = [], logs = [];
  t.mock.method(next, "after", fn => queue.push(fn));
  t.mock.method(global, "fetch", async () => new Response("ok"));
  t.mock.method(console, "warn", (...args) => logs.push(args));
  t.mock.method(console, "error", (...args) => logs.push(args));
  let now = Date.parse("2026-12-27T01:00:00Z");
  t.mock.method(Date, "now", () => now);
  return { queue, logs, advance: ms => { now += ms; } };
}

test("通知：未設定・プレビュー・通常の403では送信しない", t => {
  const { queue } = setup(t);
  delete process.env.PREDICTION_SLACK_WEBHOOK_URL;
  logPredictionFailure("read", "request");
  process.env.PREDICTION_SLACK_WEBHOOK_URL = webhook;
  process.env.VERCEL_ENV = "preview";
  logPredictionFailure("read", "request");
  process.env.VERCEL_ENV = "production";
  predictionErrorResponse("read", new PredictionRequestError(403, "locked"));
  assert.equal(queue.length, 0);
  assert.equal(fetch.mock.callCount(), 0);
});

test("通知：Slack以外の送信先やクエリ付きURLは拒否し、ログに残さない", t => {
  const { queue, logs, advance } = setup(t);
  for (const url of [webhook.replace("https:", "http:"), webhook.replace(".com", ".com.invalid"),
    webhook + "?x=abc", webhook.replace("hooks.slack.com", "hooks.slack.com@invalid.example")]) {
    process.env.PREDICTION_SLACK_WEBHOOK_URL = url;
    logPredictionFailure("delete", "market");
    advance(300000);
  }
  assert.equal(queue.length, 0);
  assert.equal(logs.filter(([s]) => JSON.parse(s).reason === "configuration").length, 4);
  assert.doesNotMatch(JSON.stringify(logs), /SECRET_TEST/);
});

test("通知：応答後に送信し、同一操作・段階は5分抑止。例外本文・UIDは除外", async t => {
  const { queue, logs, advance } = setup(t);
  const err = Object.assign(Error("private-token"), { uid: "demo-owner", code: 14 });
  for (let i = 0; i < 15; i++) logPredictionFailure("batch", "write", err);
  assert.equal(queue.length, 1);
  assert.equal(fetch.mock.callCount(), 0);
  await queue.shift()();
  const [url, opts] = fetch.mock.calls[0].arguments;
  assert.equal(url, webhook);
  assert.equal(opts.method, "POST");
  assert.equal(opts.redirect, "error");
  assert.ok(opts.signal instanceof AbortSignal);
  assert.match(JSON.parse(opts.body).text, /batch.*write.*\ngRPC 14/);
  assert.doesNotMatch(opts.body + JSON.stringify(logs), /private-token|demo-owner|SECRET_TEST/);
  advance(299999);
  logPredictionFailure("batch", "write");
  assert.equal(queue.length, 0);
  logPredictionFailure("batch", "auth");
  logPredictionFailure("create", "write");
  assert.equal(queue.length, 2);
  advance(1);
  logPredictionFailure("batch", "write");
  assert.equal(queue.length, 3);
});

test("通知：429時はRetry-Afterの経過後に次の障害で再送可能", async t => {
  const { queue, logs, advance } = setup(t);
  fetch.mock.mockImplementation(async () => new Response("SECRET_TEST", {
    status: 429, headers: { "retry-after": "90" },
  }));
  logPredictionFailure("edit", "market");
  await queue.shift()();
  assert.deepEqual(JSON.parse(logs.at(-1)[0]), {
    event: "prediction_alert_failed", reason: "http", status: 429,
  });
  advance(89999);
  logPredictionFailure("edit", "market");
  assert.equal(queue.length, 0);
  advance(1);
  logPredictionFailure("edit", "market");
  assert.equal(queue.length, 1);
});

test("通知：通信障害と予約失敗はAPI応答を変えず、秘密情報を出力しない", async t => {
  const { queue, logs, advance } = setup(t);
  const fail = () => { throw Error(webhook); };
  fetch.mock.mockImplementation(fail);
  const run = () => predictionErrorResponse("delete", Error("private-token"));
  const response = run();
  await queue.shift()();
  assert.equal(response.status, 500);
  assert.equal(JSON.parse(logs.at(-1)[0]).reason, "transport");
  advance(29999);
  run();
  assert.equal(queue.length, 0);
  advance(1);
  next.after.mock.mockImplementation(fail);
  assert.equal(run().status, 500);
  assert.equal(JSON.parse(logs.at(-1)[0]).reason, "schedule");
  assert.doesNotMatch(JSON.stringify(logs), /private-token|SECRET_TEST/);
});
