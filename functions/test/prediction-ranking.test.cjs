const test = require("node:test");
const assert = require("node:assert/strict");
const sdk = require("firebase-admin/firestore");
const { Timestamp, FieldValue } = sdk;
const { finalizePost } = require("../src/finalizePost");
const { aggregateGamePointsSummaryFromPostsSnap } = require("../src/aggregateGamePointsDistribution");
const { writeGameUserPoints } = require("../src/writeGameUserPoints");
const { getStatsForDateRangeV2, toStatsDateKey } = require("../src/updateUserStatsV2");
const { onPostDeletedV2 } = require("../src/onPostDeleted");

const start = Timestamp.fromDate(new Date("2026-12-26T01:00:00Z"));
const game = { league: "nba", homeScore: 110, awayScore: 100, seasonPhase: "regular",
  homeTeamId: "bos", awayTeamId: "nyk", isPickup: true };
const post = { authorUid: "demo", league: "nba", gameId: "g", schemaVersion: 2,
  startAt: start, createdAt: start, prediction: { winner: "home", score: { home: 110, away: 100 } } };
const market = { majoritySide: "away", majorityRatio: 0.8, total: 20 };
const daily = "user_stats_v2_daily/demo_2026-12-25";
const marker = daily + "/applied_posts/p";
const cumulative = "cumulative_stats/demo";
const store = new Map();
const commits = [];
const doc = path => ({
  path, id: path.split("/").pop(), collection: name => collection(path + "/" + name),
  get: async () => snapshot(path),
  set: async data => store.set(path, data),
  update: async data => store.set(path, { ...store.get(path), ...data }),
});
const collection = name => ({ doc: id => doc(name + "/" + id) });
function snapshot(path) {
  const data = store.get(path);
  return { ref: doc(path), id: doc(path).id, exists: !!data, updateTime: start,
    data: () => data, get: key => data?.[key] };
}
// 全読み取り後に一括反映し、Firestoreと同様に書き込み後の読み取りを拒否する。
function merge(prev, value) {
  if (value instanceof FieldValue.increment(1).constructor) return (prev ?? 0) + value.operand;
  if (value instanceof FieldValue.arrayRemove("x").constructor) {
    return (prev ?? []).filter(x => !value.elements.includes(x));
  }
  if (value && value.constructor === Object) {
    const out = { ...prev };
    for (const [key, item] of Object.entries(value)) out[key] = merge(out[key], item);
    return out;
  }
  return value;
}
const db = { doc, collection, async runTransaction(fn) {
  const writes = [];
  const set = (ref, data) => writes.push([ref.path, data]);
  const result = await fn({
    get(ref) { assert.equal(writes.length, 0, "read after write"); return ref.get(); },
    set, update(ref, data, condition) {
      if (ref.path === "posts/p") assert.equal(condition.lastUpdateTime, start);
      set(ref, data);
    },
    delete: ref => set(ref, null),
  });
  if (writes.length) commits.push(writes.map(([path]) => path));
  for (const [path, data] of writes) {
    if (data === null) store.delete(path);
    else store.set(path, merge(store.get(path), data));
  }
  return result;
} };

test.beforeEach(t => {
  t.mock.method(sdk, "getFirestore", () => db);
  store.clear();
  commits.length = 0;
  store.set("posts/p", post);
});
function settle(postDoc = snapshot("posts/p"), changes = {}) {
  return finalizePost({ postDoc, game: { ...game, ...changes }, market, after: { startAt: start },
    hadUpsetGame: true, streakResultMap: new Map([["demo", { activeWinStreak: 3 }]]) });
}

test("採点・日次・累積は同時確定、古いスナップショットの再処理でも1件", async () => {
  const stale = snapshot("posts/p");
  await settle(stale);
  await settle(stale);
  await settle();
  assert.equal(commits.length, 1);
  for (const path of ["posts/p", daily, marker, cumulative]) assert.ok(commits[0].includes(path));
  assert.equal(store.get("posts/p").stats.pointsV3, 17);
  assert.equal(store.get(marker).exactHitCount, 1);
  for (const key of ["ranking", "openRanking"]) {
    assert.equal(store.get(daily)[key].pointsSumV3, 17);
    assert.equal(store.get(cumulative)[key].totalPoints, 17);
    assert.equal(store.get(cumulative)[key + "BySeason"]["2026-27"].totalPosts, 1);
  }
  const range = await getStatsForDateRangeV2("demo", start.toDate(), start.toDate(), "nba");
  assert.equal(range.pointsSumV3, 17);
  assert.equal(toStatsDateKey(start, "j1"), "2026-12-26");
});

test("保存が3回失敗した場合は未確定のまま残し、後から再処理できる", async t => {
  let attempts = 0;
  const mocked = t.mock.method(db, "runTransaction", async () => { attempts++; throw Error("offline"); });
  t.mock.method(global, "setTimeout", fn => { fn(); });
  await assert.rejects(settle(), /offline/);
  assert.equal(attempts, 3);
  assert.equal(store.get("posts/p").settledAt, undefined);
  assert.equal(store.has(marker), false);
  mocked.mock.restore();
  await settle();
  assert.equal(store.get(cumulative).totalPosts, 1);
});

test("通常戦・集計対象外・プレシーズンの集計先を分離", async () => {
  for (const [changes, flags] of [[{ isPickup: false }, 1], [{ countsForRanking: false }, 0],
    [{ seasonPhase: "preseason" }, 0]]) {
    store.clear();
    store.set("posts/p", post);
    await settle(snapshot("posts/p"), changes);
    const p = store.get("posts/p");
    assert.equal(p.stats.countedForPickup, false);
    assert.equal(p.stats.countedForRanking, flags === 1);
    assert.equal(store.has(daily), changes.seasonPhase !== "preseason");
    assert.equal(store.get(daily)?.ranking, undefined);
    assert.equal(!!store.get(cumulative)?.openRanking, flags === 1);
    await writeGameUserPoints({ db, gameId: "g", game: { ...game, ...changes },
      postsSnap: { docs: [snapshot("posts/p")] }, settlementByPostId: new Map() });
    assert.equal(store.get("gameUserPoints/g").entries[0].k, flags);
  }
});

test("再集計で連勝数が変わっても試合上位とTODAYには確定点を使う", async () => {
  await settle();
  const postsSnap = { docs: [snapshot("posts/p")] };
  const { summary, settlementByPostId } = aggregateGamePointsSummaryFromPostsSnap({
    postsSnap, game, market, hadUpsetGame: true,
    streakResultMap: new Map([["demo", { activeWinStreak: 7 }]]),
  });
  assert.equal(summary.top[0].points, 17);
  await writeGameUserPoints({ db, gameId: "g", game: { ...game, isPickup: false }, postsSnap, settlementByPostId });
  assert.deepEqual(store.get("gameUserPoints/g").entries, [{ u: "demo", p: 17, k: 3, w: 1 }]);
});

test("確定後の削除は米東部の同じ日から完全一致・ボーナス・チーム・累積を1度だけ戻す", async () => {
  await settle();
  const data = snapshot("posts/p");
  store.delete("posts/p");
  await onPostDeletedV2.run({ data });
  await onPostDeletedV2.run({ data });
  assert.equal(store.has(marker), false);
  const row = store.get(daily);
  for (const bucket of [row.all, row.ranking, row.openRanking, row.teams.bos, row.teams.nyk,
    row.rankingBySeason["2026-27"], row.leagues.nba]) {
    for (const key of ["posts", "pointsSumV3", "exactHitCount", "upsetBonusSum", "streakBonusSum"]) {
      assert.equal(bucket[key], 0, key);
    }
  }
  assert.equal(store.get(cumulative).ranking.totalPoints, 0);
  assert.equal(store.get(cumulative).openRanking.totalPosts, 0);
});

test("API削除済み・削除イベント重複・同一IDの再投稿で他人の票を引かない", async () => {
  const data = snapshot("posts/p");
  store.delete("posts/p");
  store.set("games/g", { predictorCount: 1, marketPickCounts: { home: 1, away: 0, draw: 0 } });
  store.set("gamePredictors/g", { uids: ["other"] });
  await onPostDeletedV2.run({ data });
  assert.equal(store.get("games/g").predictorCount, 1);
  store.set("posts/p", post);
  store.set("gamePredictors/g", { uids: ["demo", "other"] });
  store.set("games/g", { predictorCount: 2, marginPickCounts: { home: { 10: 2 } }, marketPickCounts: { home: 2, away: 0, draw: 0 } });
  await onPostDeletedV2.run({ data });
  assert.equal(store.get("games/g").predictorCount, 2);
  store.delete("posts/p");
  await onPostDeletedV2.run({ data });
  await onPostDeletedV2.run({ data });
  assert.equal(store.get("games/g").predictorCount, 1);
  assert.equal(store.get("games/g").marketPickCounts.home, 1);
  assert.deepEqual(store.get("gamePredictors/g").uids, ["other"]);
  assert.equal(store.get("games/g").marginPickCounts.home[10], 1);
});

test("後続試合で7連勝に伸びても未確定試合の再試行は当時の3連勝で採点する", async () => {
  const { updateUserStreak } = require("../src/updateUserStreak");
  const input = { db, gameId: "g", settlementGame: game, postsSnap: { docs: [snapshot("posts/p")] } };
  store.set("games/g", { startAt: start });
  const stats = n => ({ streakBySport: { basketball: n }, streakSeasonKeyBasketball: "2026-27" });
  store.set("user_stats_v2/demo", stats(2));
  assert.equal((await updateUserStreak(input)).get("demo").activeWinStreak, 3);
  store.set("user_stats_v2/demo", stats(7));
  const streakResultMap = await updateUserStreak(input);
  assert.equal(streakResultMap.get("demo").activeWinStreak, 3);
  assert.equal(streakResultMap.get("demo").denorm.basketball, 7);
  await finalizePost({ postDoc: snapshot("posts/p"), game, market, after: { startAt: start },
    hadUpsetGame: true, streakResultMap });
  assert.equal(store.get("posts/p").stats.streakBonus, 1);
  assert.equal(store.get(cumulative).totalPoints, 17);
  assert.equal(store.get(cumulative).activeWinStreakBasketball, 7);
});

test("日程変更後に確定した投稿は変更後の試合日から減算する", async () => {
  store.set("posts/p", { ...post, startAt: Timestamp.fromMillis(start.toMillis() - 86400000) });
  await settle();
  const data = snapshot("posts/p");
  store.delete("posts/p");
  await onPostDeletedV2.run({ data });
  assert.equal(store.get(daily).all.posts, 0);
  assert.equal(store.get(cumulative).totalPoints, 0);
});
