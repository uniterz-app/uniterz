const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { gameId, seedGame, demoHandler } = require("./service.cjs");

test("同一試合へのHTTP並行投稿と重複拒否", { timeout: 120000 }, async t => {
  const memory = process.env.UNITERZ_LOAD_MEMORY === "1";
  const { db, close } = memory ? { db: require("./memory.cjs").memoryDb() }
    : require("./admin.cjs").openDemo();
  if (close) t.after(close);
  // 認証は両モードともこのテストで生成したトークンに限定する。
  const players = new Map(Array.from({ length: 100 }, (_, i) => [randomUUID(), "demo-" + i]));
  const handle = demoHandler(db, { verifyIdToken: async token => {
    assert.ok(players.has(token));
    return { uid: players.get(token) };
  } });
  await seedGame(db);
  const path = "/api/posts_v2";
  const server = createServer(async (req, res) => {
    const authorization = req.headers.authorization;
    if (req.method !== "POST" || req.url !== path || !players.has(authorization?.slice(7))) {
      res.writeHead(403).end();
      return;
    }
    try {
      const response = await handle(new Request("http://127.0.0.1" + path, {
        method: "POST", headers: { authorization }, body: req, duplex: "half",
      }));
      res.writeHead(response.status).end(await response.text());
    } catch {
      res.writeHead(500).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = "http://127.0.0.1:" + server.address().port + path;
  async function burst(tokens, expected) {
    const results = await Promise.all(tokens.map(async token => {
      const start = performance.now();
      const response = await fetch(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(60000),
        headers: { authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ gameId, prediction: { winner: "home", score: { home: 110, away: 100 } } }),
      });
      await response.text();
      return { status: response.status, ms: performance.now() - start };
    }));
    const times = results.map(r => r.ms).sort((a, b) => a - b);
    const counts = {};
    for (const { status } of results) counts[status] = (counts[status] ?? 0) + 1;
    t.diagnostic(JSON.stringify({ mode: memory ? "memory" : "emulator", counts,
      p95_ms: Math.ceil(times[Math.ceil(times.length * 0.95) - 1]) }));
    assert.deepEqual(counts, expected);
  }
  const tokens = [...players.keys()];
  await burst(tokens, { 201: 100 });
  await burst(tokens, { 409: 100 });
  const posts = await db.collection("posts").where("gameId", "==", gameId).get();
  const row = (await db.doc("games/" + gameId).get()).data();
  const ids = (await db.doc("gamePredictors/" + gameId).get()).data().uids;
  assert.equal(posts.docs.length, 100);
  assert.deepEqual(new Set(posts.docs.map(doc => doc.data().authorUid)), new Set(players.values()));
  assert.equal(ids.length, 100);
  assert.deepEqual(new Set(ids), new Set(players.values()));
  assert.equal(row.predictorCount, 100);
  assert.equal(row.market.total, 100);
  assert.equal(row.marketPickCounts.home, 100);
  assert.equal(row.marginPickCounts.home[10], 100);
});
