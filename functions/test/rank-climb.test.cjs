const test = require("node:test");
const assert = require("node:assert/strict");
const { writeWeeklyScoreClimbWindows } = require("../src/rankings/writeWeeklyScoreClimbWindows");

const LIMIT = 10 * 1024 * 1024;
const uidOf = (i) => `u${i}`;

/** commit の上限だけを再現する Firestore。indexFactor は自動インデックスの分の上乗せ */
function fakeFirestore({ indexFactor = 3, failWith } = {}) {
  const docs = new Map();
  const commits = [];
  const refOf = (path) => ({ path, set: async (data) => void docs.set(path, data) });
  return {
    docs, commits,
    collection: (name) => ({ doc: (id) => refOf(`${name}/${id}`) }),
    batch() {
      const writes = [];
      return {
        set: (ref, data) => writes.push([ref.path, data]),
        commit: async () => {
          if (failWith) throw failWith;
          const bytes = writes.reduce((n, [, d]) => n + Buffer.byteLength(JSON.stringify(d)), 0);
          if (bytes * indexFactor > LIMIT) {
            commits.push("too big");
            throw Object.assign(
              new Error("3 INVALID_ARGUMENT: Transaction too big. Decrease transaction size."), { code: 3 });
          }
          commits.push(writes.length);
          for (const [path, data] of writes) docs.set(path, data);
        },
      };
    },
  };
}

/** 全員の順位が上下逆になった日 */
function bigDay(count) {
  const people = Array.from({ length: count }, (_, i) => ({
    uid: uidOf(i), name: `プレイヤー${i}`, photo: `https://example.com/${"x".repeat(180)}${i}`,
    points: 1000 - i, rank: i + 1,
  }));
  const prevRanks = Object.fromEntries(people.map((p) => [p.uid, count + 1 - p.rank]));
  return { slotKey: "2026-12-31", label: "week", people, prevRanks };
}
const windowsOf = (db) => [...db.docs.keys()].filter((k) => k.startsWith("rank_climb_windows/"));

test("大きく動いた日も容量で分けて全員分を書く", async () => {
  const db = fakeFirestore();
  const { written } = await writeWeeklyScoreClimbWindows(db, bigDay(780));
  assert.ok(written > 700);
  assert.equal(windowsOf(db).length, written);
  assert.ok(db.commits.length > 1 && !db.commits.includes("too big"));
  assert.equal(db.docs.get("rank_climb_meta/weekly_standard_points").slotKey, "2026-12-31");
  const first = db.docs.get("rank_climb_windows/u0");
  assert.deepEqual([first.fromRank, first.toRank, first.rows.length], [780, 1, 779]);
});

test("見積もりより大きくても半分に割って書き切る", async () => {
  const db = fakeFirestore({ indexFactor: 12 });
  const { written } = await writeWeeklyScoreClimbWindows(db, bigDay(780));
  assert.ok(db.commits.includes("too big"));
  assert.equal(windowsOf(db).length, written);
});

test("容量以外のエラーは割らずに投げる", async () => {
  const failWith = Object.assign(new Error("14 UNAVAILABLE"), { code: 14 });
  await assert.rejects(writeWeeklyScoreClimbWindows(fakeFirestore({ failWith }), bigDay(780)), /UNAVAILABLE/);
});

test("変動がない日も集計日だけは更新する", async () => {
  const db = fakeFirestore();
  assert.deepEqual(await writeWeeklyScoreClimbWindows(db, { ...bigDay(5), prevRanks: null }), { written: 0 });
  assert.deepEqual([...db.docs.keys()], ["rank_climb_meta/weekly_standard_points"]);
});
