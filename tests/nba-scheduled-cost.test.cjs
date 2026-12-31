const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
function snapshot(id, value) {
  return { id, exists: value != null, data: () => value };
}

function stub(path, exports) {
  const id = require.resolve(path);
  assert.ok(!require.cache[id]);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
let games = [];
stub("../lib/nba/bdl/fetchBdlGames", {
  fetchBdlGames: async opts => opts.seasonType ? [] : games,
});
stub("../lib/nba/bdl/fetchBdlBoxScores", {
  fetchBdlBoxScoresForDate: async () => [], fetchBdlLiveBoxScores: async () => [],
});
stub("../lib/nba/discipline/liveDisciplineAlerts", {
  detectLiveDisciplineAlerts: async () => ({ gamesChecked: 0, alertsCreated: 0 }),
});
const { ingestNbaLiveGamesFromBdl } = require("../lib/nba/ingest/nbaLiveGamesIngest");

test("NBA：試合前10試合を60回同期し、変更なしの590書き込みを省く", async () => {
  const docs = new Map();
  let writes = 0;
  const db = {
    collection: () => ({ doc: id => ({
      id, async set(data, options) {
        assert.equal(options.merge, true);
        writes++;
        docs.set(id, { ...docs.get(id), ...data, liveSyncedAt: Timestamp.now() });
      },
    }) }),
    async getAll(...args) {
      const { fieldMask } = args.pop();
      assert.ok(!fieldMask.includes("liveStats"));
      return args.map(({ id }) => {
        const data = docs.get(id);
        return snapshot(id, data && Object.fromEntries(Object.entries(data).filter(([k]) => fieldMask.includes(k))));
      });
    },
  };
  games = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1, date: "2026-12-25", season: 2026, status: "scheduled",
    datetime: "2026-12-25T19:00:00Z",
    home_team: { id: 2, abbreviation: "BOS" }, visitor_team: { id: 3, abbreviation: "BKN" },
  }));
  const sync = () => ingestNbaLiveGamesFromBdl(db, { dates: ["2026-12-25"] });
  assert.equal((await sync()).gamesUpdated, 10);
  for (let i = 1; i < 60; i++) assert.equal((await sync()).gamesUpdated, 0);
  assert.equal(writes, 10);
  games[0].datetime = "2026-12-25T20:00:00Z";
  games[1].postponed = true;
  games[2].status = "1st Qtr";
  games[2].home_team_score = 8;
  games[2].visitor_team_score = 6;
  const result = await sync();
  assert.equal(result.gamesUpdated, 3);
  assert.equal(result.skipped, 7);
  assert.equal(docs.get("nba-bdl-1").startAt.toMillis(), Date.parse(games[0].datetime));
  assert.equal(docs.get("nba-bdl-2").postponed, true);
  assert.deepEqual(docs.get("nba-bdl-3").score, { home: 8, away: 6 });
  assert.equal((await sync()).gamesUpdated, 1);
  games[2].status = "Final";
  games[2].datetime = "2020-01-01T20:00:00Z";
  assert.equal((await sync()).gamesFinalized, 1);
  assert.equal((await sync()).gamesUpdated, 0);
});
