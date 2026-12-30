const test = require("node:test");
const assert = require("node:assert/strict");
const { mapBdlRowsToPlayerGameLogs } = require("../lib/nba/playerDetail/mapBdlToPlayerGameLogs");
const { ingestNbaPlayerGameLogsFromBdl } = require("../lib/nba/ingest/nbaPlayerGameLogsIngest");

const TEAMS = [{ id: 2, abbreviation: "BOS" }, { id: 20, abbreviation: "NYK" }];
const GAMES = [1, 2, 3].map(id => ({
  id, date: `2026-12-0${id}`, datetime: `2026-12-0${id}T00:30:00.000Z`, status: "Final",
  home_team_score: 110 + id, visitor_team_score: 100,
  home_team: TEAMS[0], visitor_team: TEAMS[1],
}));
/** 公式の応答と同じく、game はチーム ID だけ */
const statRow = (playerId, g) => ({
  min: "30", pts: 20 + g.id, reb: 5, ast: 4, player: { id: playerId }, team: TEAMS[0],
  game: {
    id: g.id, date: g.date, datetime: g.datetime, status: g.status,
    home_team_score: g.home_team_score, visitor_team_score: g.visitor_team_score,
    home_team_id: 2, visitor_team_id: 20,
  },
});

async function withBdl({ schedule, scheduleFails = false }, fn) {
  const calls = { list: 0, single: 0, stats: 0 };
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const originalKey = process.env.BALLDONTLIE_API_KEY;
  const json = data => new Response(JSON.stringify({ data, meta: {} }), { status: 200 });
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "api.balldontlie.io");
    if (url.pathname === "/nba/v1/games") {
      calls.list += 1;
      return scheduleFails ? new Response("down", { status: 500 }) : json(schedule);
    }
    if (url.pathname.startsWith("/nba/v1/games/")) {
      calls.single += 1;
      return json(GAMES.find(g => g.id === Number(url.pathname.split("/").pop())));
    }
    assert.equal(url.pathname, "/nba/v1/stats");
    calls.stats += 1;
    return json(GAMES.map(g => statRow(Number(url.searchParams.get("player_ids[]")), g)));
  };
  if (scheduleFails) console.error = () => {};
  process.env.BALLDONTLIE_API_KEY = "test-only";
  try {
    return { calls, value: await fn() };
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    if (originalKey == null) delete process.env.BALLDONTLIE_API_KEY;
    else process.env.BALLDONTLIE_API_KEY = originalKey;
  }
}

/** 書き込みだけ記録する Firestore の代役 */
function fakeDb() {
  const writes = new Map();
  const doc = path => ({
    id: path.split("/").pop(),
    path,
    collection: name => collection(`${path}/${name}`),
    get: async () => ({ exists: false, id: path.split("/").pop(), data: () => undefined, get: () => undefined }),
    set: async value => void writes.set(path, value),
  });
  const collection = path => {
    const q = { doc: id => doc(`${path}/${id}`), get: async () => ({ docs: [], empty: true, size: 0 }) };
    for (const name of ["where", "select", "orderBy", "limit"]) q[name] = () => q;
    return q;
  };
  return { db: { collection, doc, getAll: async () => [] }, writes };
}

const ingest = db => ingestNbaPlayerGameLogsFromBdl(db, {
  seasonKey: "2026-27", playerIds: ["101", "102", "103", "104"],
});
const logsOf = writes => [...writes].filter(([p]) => /\/players\/10\d$/.test(p)).map(([, v]) => v.gameLogs);

test("試合ログ：一覧を使い回しても、1試合ずつ取った結果と同じ", async () => {
  const rows = GAMES.map(g => statRow(101, g));
  const before = await withBdl({ schedule: GAMES }, () => mapBdlRowsToPlayerGameLogs(rows));
  const after = await withBdl({ schedule: GAMES }, () =>
    mapBdlRowsToPlayerGameLogs(rows, { knownGames: new Map(GAMES.map(g => [g.id, g])) }));
  assert.equal(before.calls.single, 3);
  assert.equal(after.calls.single, 0);
  assert.equal(after.value.length, 3);
  assert.deepEqual(after.value, before.value);
});

test("取り込み：試合一覧は1回だけ取り、選手が増えても個別取得をしない", async () => {
  const { db, writes } = fakeDb();
  const { calls, value } = await withBdl({ schedule: GAMES }, () => ingest(db));
  assert.deepEqual(calls, { list: 1, single: 0, stats: 4 });
  assert.equal(value.written, 4);
  assert.equal(value.failed, 0);
  for (const logs of logsOf(writes)) assert.equal(logs.length, 3);
});

test("取り込み：一覧に無い試合だけ個別に取り、試合を落とさない", async () => {
  const { db, writes } = fakeDb();
  const { calls } = await withBdl({ schedule: GAMES.slice(0, 2) }, () => ingest(db));
  assert.equal(calls.single, 4);
  for (const logs of logsOf(writes)) assert.equal(logs.length, 3);
});

test("取り込み：一覧の取得に失敗しても、従来の方法で書き込む", async () => {
  const { db, writes } = fakeDb();
  const { calls, value } = await withBdl({ scheduleFails: true }, () => ingest(db));
  assert.equal(calls.single, 12);
  assert.equal(value.written, 4);
  assert.equal(logsOf(writes).length, 4);
});
