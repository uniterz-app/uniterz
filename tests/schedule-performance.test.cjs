const test = require("node:test");
const assert = require("node:assert/strict");
const cache = require("../lib/games/scheduleMyPostsCache");
const { scheduleNearbyGameIds } = require("../lib/games/scheduleNearbyGameIds");
const zone = require("../lib/time/zonedTime");
const native = require("../apps/native/src/utils/date");
const { gameDayKeysFromStartMs, gameDaysFromKeys } = require("../lib/games/gameDayIndex");
const uid = "demo";
const load = cache.loadScheduleMyPosts;
const read = ids => cache.peekScheduleMyPosts(uid, ids);
test.beforeEach(() => cache.invalidateScheduleMyPostsCache());

test("11日×10試合の初回は表示日と前後だけを1回取得。翌日へ移動時は新しい10件のみ", async () => {
  const keys = Array.from({length:11}, (_,i) => "2026-12-" + (10+i));
  const days = new Map(keys.map(k => [k, Array.from({length:10}, (_,i) => k + "_" + i)]));
  const calls = [];
  const visit = k => load(uid, [...days.get(k), ...scheduleNearbyGameIds(days, keys, k)],
    async ids => { calls.push(ids); return {}; });
  await visit(keys[5]);
  assert.deepEqual(calls.map(c => c.length), [30]);
  assert.deepEqual(calls[0].slice(0,10), days.get(keys[5]));
  await visit(keys[6]);
  assert.deepEqual(calls[1], days.get(keys[7]));
  await visit(keys[5]);
  assert.equal(calls.length, 2);
});

test("表示日が31試合以上でも全件取得し、先読みは行わない", async () => {
  const ids = Array.from({length:61}, (_,i) => "g"+i);
  const days = new Map([["x",ids],["y",["later"]]]);
  assert.deepEqual(scheduleNearbyGameIds(days, ["x","y"], "x"), []);
  const sizes = [];
  await load(uid, ids, async batch => { sizes.push(batch.length); return {}; });
  assert.deepEqual(sizes, [30,30,1]);
});

test("日付の連打で重なった取得はユーザー別・試合別に共有", async () => {
  const calls = [];
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const fetch = async ids => { calls.push(ids); await pending; return { b: { postId:"mine" } }; };
  const first = load(uid, ["a","b","b"], fetch);
  const second = load(uid, ["b","c"], fetch);
  await load("other", ["b"], async () => ({ b:{postId:"other"} }));
  finish();
  await Promise.all([first,second]);
  assert.deepEqual(calls, [["a","b"],["c"]]);
  assert.deepEqual(read(["b","c"]), { b: {postId:"mine"} });
  assert.equal(cache.peekScheduleMyPosts("other",["b"]).b.postId, "other");
});

test("通信失敗時は復元した予想を保持し、未確認分を次回再取得", async () => {
  cache.hydrateScheduleMyPosts(uid,{byGameId:{a:{postId:"saved"}},absentIds:[]});
  const ids = ["a","b"];
  assert.equal(await load(uid,ids,async () => { throw Error("offline"); }),false);
  assert.equal(read(ids).a.postId,"saved");
  assert.deepEqual(cache.missingScheduleMyPostGameIds(uid,ids),ids);
  await load(uid,ids,async () => ({b:{postId:"new"}}));
  assert.deepEqual(read(ids),{b:{postId:"new"}});
});

test("投稿・削除・再確認後に届いた古い応答を破棄", async () => {
  const ids = ["saved","deleted","batch","ok"];
  const old = load(uid,ids,async () => Object.fromEntries(ids.map(id => [id,{postId:"old"}])));
  cache.mergeScheduleMyPostsCache(uid,["saved"],{saved:{postId:"new"}});
  cache.removeScheduleMyPostFromCache(uid,"deleted");
  cache.recheckScheduleMyPosts(uid,["batch"]);
  await old;
  assert.deepEqual(read(ids),{saved:{postId:"new"},ok:{postId:"old"}});
  assert.deepEqual(cache.missingScheduleMyPostGameIds(uid,ids),["batch"]);
});

test("ログアウト後に返った予想でキャッシュを復活させない", async () => {
  const old = load(uid,["a"],async () => ({a:{postId:"old"}}));
  cache.invalidateScheduleMyPostsCache(uid);
  await old;
  assert.deepEqual(read(["a"]),{});
});

test("日付変換の再利用後も米東部の夏時間境界・日本の月初を維持", () => {
  for (const [start,end,hours] of [["2026-03-08","2026-03-09",23],["2026-11-01","2026-11-02",25]]) {
    const days = gameDaysFromKeys([start,end],zone.TIMEZONE_ET);
    assert.equal((days[1]-days[0])/3600000,hours);
    assert.equal(native.toDateKeyInTimeZone(days[0],zone.TIMEZONE_ET),start);
  }
  const d = Date.parse("2026-12-31T15:00:00Z");
  assert.deepEqual(gameDayKeysFromStartMs([d,d-1,d],zone.TIMEZONE_JST),["2026-12-31","2027-01-01"]);
  assert.equal(native.toDateKeyInTimeZone(new Date(d),zone.TIMEZONE_ET),"2026-12-31");
});
