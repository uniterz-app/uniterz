const test = require("node:test");
const assert = require("node:assert/strict");
const { fetchGamesWindowShared: windowRows } = require("../lib/games/fetchGamesWindowShared");
const { fetchTeamsByLeagueShared: teams } = require("../lib/games/fetchTeamsByLeagueShared");
const { fetchLiveGameCardPatches: live } = require("../lib/games/fetchLiveGameCardPatches");
const { fetchPublicGameDocs: batch, fetchPublicGameDoc: single } = require("../lib/games/fetchPublicGameDoc");
const { getCachedGameDocForResult: detail } = require("../lib/result/resultDetailFirestoreCache");
const base = { league: "nba", timeZone: "Asia/Tokyo", apiBaseUrl: "https://demo.invalid" };

function requests(t) {
  const queue = [];
  t.mock.method(global, "fetch", (url, init) => new Promise((resolve, reject) => {
    queue.push({ url, init, resolve, reject });
  }));
  return queue;
}
const response = id => Response.json({ ok: true, rows: [{ id }] });

test("試合一覧：先に開いた画面を閉じても、別の画面は結果を受け取る", async t => {
  const queue = requests(t);
  const a = new AbortController();
  const first = windowRows({ ...base, signal: a.signal });
  const other = windowRows(base);
  a.abort();
  await assert.rejects(first, { name: "AbortError" });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].init.signal.aborted, false);
  queue[0].resolve(response("ok"));
  assert.equal((await other).rows[0].id, "ok");
  await windowRows(base);
  assert.equal(queue.length, 1);
});

test("試合一覧：後から完了した古い通信が最新のキャッシュを上書きしない", async t => {
  const queue = requests(t);
  const opts = { ...base, anchorDateKey: "2026-12-24" };
  const first = windowRows(opts);
  const fresh = windowRows({ ...opts, force: true });
  queue[1].resolve(response("new"));
  await fresh;
  queue[0].resolve(response("old"));
  await first;
  assert.equal((await windowRows(opts)).rows[0].id, "new");
  assert.equal(queue.length, 2);
});

test("試合一覧：古い通信が先に終了しても更新中の通信を共有", async t => {
  const queue = requests(t);
  const opts = { ...base, anchorDateKey: "2026-12-25" };
  const first = windowRows(opts);
  const fresh = windowRows({ ...opts, force: true });
  queue[0].resolve(response("old"));
  await first;
  const follower = windowRows(opts);
  assert.equal(queue.length, 2);
  queue[1].resolve(response("new"));
  await fresh;
  assert.equal((await follower).rows[0].id, "new");
});

test("チーム：同じリーグの同時取得を統合、キャンセルと失敗は次回に残さない", async t => {
  const queue = requests(t);
  const controller = new AbortController();
  const first = teams(base);
  const second = teams({ ...base, signal: controller.signal });
  controller.abort();
  await assert.rejects(second, { name: "AbortError" });
  await assert.rejects(teams({ ...base, signal: controller.signal }), { name: "AbortError" });
  assert.equal(queue.length, 1);
  queue[0].reject(Error("offline"));
  await assert.rejects(first, /offline/);
  const next = teams(base);
  queue[1].resolve(Response.json({ ok: true, teams: [{ id: "bos" }] }));
  assert.equal((await next)[0].id, "bos");
});

test("ライブ：ID順が違っても同時取得は1本、次の更新は再取得", async t => {
  const fetch = t.mock.method(global, "fetch", async () => Response.json({ ok: true, games: [{ id: "a" }] }));
  await Promise.all([live({ ids: ["b", "a", "b"] }), live({ ids: ["a", "b"] })]);
  assert.equal(fetch.mock.callCount(), 1);
  await live({ ids: ["a", "b"] });
  assert.equal(fetch.mock.callCount(), 2);
});

test("試合詳細：一時障害の直後に再取得し、試合前120秒・ライブ30秒・確定後24時間で更新", async t => {
  let now = 1;
  t.mock.method(Date, "now", () => now);
  const replies = [null, { status: "scheduled" }, { status: "live" }, { status: "final", final: true }, { final: true }];
  const fetch = t.mock.method(global, "fetch", async () => {
    const game = replies.shift();
    return game ? Response.json({ ok: true, game }) : new Response("", { status: 503 });
  });
  const read = () => detail("demo-ttl", {});
  assert.equal((await read()).exists, false);
  assert.equal((await read()).data.status, "scheduled");
  now += 120000;
  assert.equal((await read()).data.status, "live");
  now += 30000;
  assert.equal((await read()).data.final, true);
  now += 86399999;
  await read();
  assert.equal(fetch.mock.callCount(), 4);
  now++;
  await read();
  assert.equal(fetch.mock.callCount(), 5);
});

test("一括取得：61件を30件ずつ最大2本で処理し、失敗した組だけ再取得", async t => {
  const queue = requests(t);
  const gameIds = Array.from({ length: 61 }, (_, i) => "g" + String(i).padStart(2, "0"));
  const opts = { gameIds, apiBaseUrl: base.apiBaseUrl };
  const first = batch(opts);
  const second = batch({ ...opts, gameIds: [...gameIds].reverse() });
  assert.equal(queue.length, 2);
  const ok = entry => {
    const ids = new URL(entry.url).searchParams.get("ids").split(",");
    assert.ok(ids.length <= 30);
    entry.resolve(Response.json({ ok: true, games: Object.fromEntries(ids.map(id => [id, { id }])) }));
  };
  ok(queue[0]);
  queue[1].resolve(new Response("", { status: 500 }));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(queue.length, 3);
  ok(queue[2]);
  assert.equal(Object.keys(await first).length, 31);
  assert.deepEqual(await first, await second);
  const retry = batch(opts);
  assert.equal(queue.length, 4);
  ok(queue[3]);
  assert.equal(Object.keys(await retry).length, 61);
  const other = single({ gameId: gameIds[0], includePeers: false, apiBaseUrl: "https://other.invalid" });
  assert.equal(queue.length, 5);
  queue[4].resolve(Response.json({ ok: true, game: { id: "other" } }));
  assert.equal((await other).game.id, "other");
});

test("日程：複数の範囲が重なる日は最新を選び、期限切れの行を復活させない", t => {
  const cache = require("../lib/games/gamesWindowRowsMemoryCache");
  let now = 10000;
  t.mock.method(Date, "now", () => now);
  const opts = { ...base, selectedDateKey: "2026-12-27" };
  const save = windowKey => {
    const key = cache.buildGamesWindowRowsCacheKey({ ...base, windowKey });
    cache.writeGamesWindowRowsCache(key, {
      rows: [{ id: windowKey }], peerRows: [], startKey: "2026-12-24", endKey: "2026-12-30", windowKey,
    });
    return key;
  };
  save("2026-12-26");
  now++;
  const key = save("2026-12-28");
  assert.equal(cache.findCoveringGamesWindowRows(opts).windowKey, "2026-12-28");
  now += cache.GAMES_WINDOW_ROWS_CACHE_TTL_MS;
  cache.patchGamesWindowRowsCache(key, { rows: [{ id: "expired" }] });
  assert.equal(cache.findCoveringGamesWindowRows(opts), null);
});

test("試合一覧：タイムアウトと画面キャンセルを区別して再試行できる", async t => {
  let expire;
  t.mock.method(global, "setTimeout", fn => { expire = fn; return 1; });
  t.mock.method(global, "fetch", async (_, { signal }) => ({
    text: () => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
  }));
  const opts = { ...base, anchorDateKey: "2026-12-27" };
  const first = windowRows(opts);
  await Promise.resolve();
  expire();
  await assert.rejects(first, /games_window_timeout/);
  global.fetch.mock.mockImplementation(async () => response("retry"));
  assert.equal((await windowRows(opts)).rows[0].id, "retry");
});
