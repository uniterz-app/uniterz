const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { Timestamp } = require("firebase-admin/firestore");
const { runPredictAudits } = require("../lib/nba/insights/predictKit/runPredictAudits");

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 30, 9);

/** 必要な操作だけを持つ Firestore の代役 */
function fakeDb(games, insights) {
  const writes = [];
  const meta = {};
  const ref = (name, id) => ({
    name,
    id,
    async set(value) {
      writes.push({ name, id, value });
      if (value.predictAudit) insights[id] = { ...insights[id], predictAudit: value.predictAudit };
    },
  });
  const db = {
    collection(name) {
      const range = {};
      const query = {
        where(field, op, value) {
          if (field === "startAtJst") range[op] = value.toMillis();
          return query;
        },
        select: () => query,
        async get() {
          const docs = Object.entries(games)
            .filter(([, g]) => g.startAtJst.toMillis() >= range[">="] && g.startAtJst.toMillis() < range["<"])
            .map(([id, g]) => ({ id, data: () => g }));
          return { docs };
        },
      };
      return { ...query, doc: id => ref(name, id) };
    },
    async getAll(...args) {
      return args.filter(a => a.id).map(r => ({ id: r.id, data: () => insights[r.id] }));
    },
    runTransaction: fn => fn({
      get: async () => ({ data: () => meta }),
      set: (_ref, value) => Object.assign(meta, value),
    }),
  };
  return { db, writes, meta };
}

const game = (daysAgo, extra = {}) => ({
  status: "final",
  homeScore: 110,
  awayScore: 100,
  startAtJst: Timestamp.fromMillis(NOW - daysAgo * DAY),
  ...extra,
});
const sim = () => ({ simShadow: { homeWinPct: 60, marginP50: 4, total: { p25: 200, p50: 215, p75: 230 } } });

test("採点：14日以内の漏れを拾い、採点済みと未終了は書かず、再実行でも二重に数えない", async () => {
  const { db, writes, meta } = fakeDb(
    {
      missed: game(4),
      recent: game(1),
      done: game(2),
      live: game(0.1, { status: "live" }),
      old: game(20),
    },
    {
      missed: sim(),
      recent: sim(),
      live: sim(),
      old: sim(),
      done: { ...sim(), predictAudit: { v: 1 } },
    }
  );
  const first = await runPredictAudits(db, { seasonKey: "2026-27", lookbackDays: 14, nowMs: NOW });
  assert.equal(first.written, 2);
  assert.deepEqual(writes.map(w => w.id).sort(), ["missed", "recent"]);
  assert.equal(writes[0].value.predictAudit.sim.pickedRight, true);
  assert.equal(meta.simResidualPairs.length, 2);

  const second = await runPredictAudits(db, { seasonKey: "2026-27", lookbackDays: 14, nowMs: NOW });
  assert.equal(second.written, 0);
  assert.equal(writes.length, 2);
  assert.equal(meta.simResidualPairs.length, 2);
});

test("日次取り込み：採点は試合結果の直後で、重いスタッツ処理より前に終わる", async () => {
  const calls = [];
  const originalLoad = Module._load;
  const target = require.resolve("../lib/nba/ingest/nbaStatsDailyIngest");
  Module._load = function (request, parent, ...rest) {
    if (parent?.filename !== target) return originalLoad.call(this, request, parent, ...rest);
    if (request.includes("nbaSeason") && !request.includes("GameRows"))
      return { CURRENT_NBA_SEASON_KEY: "2026-27" };
    return new Proxy({}, {
      get: (_t, name) => async (_db, input) => {
        calls.push([String(name), input]);
        return { playerIds: [], dates: [], added: 0 };
      },
    });
  };
  let result;
  try {
    delete require.cache[target];
    const { runNbaStatsDailyIngest } = require(target);
    result = await runNbaStatsDailyIngest({}, {});
  } finally {
    Module._load = originalLoad;
    delete require.cache[target];
  }
  const ids = result.steps.map(s => s.id);
  assert.equal(ids.filter(id => id === "predict-audit").length, 1);
  assert.equal(ids.indexOf("predict-audit"), ids.indexOf("games") + 1);
  assert.ok(ids.indexOf("predict-audit") < ids.indexOf("league-stats"));
  assert.deepEqual(calls.find(([n]) => n === "runPredictAudits")[1], { seasonKey: "2026-27", lookbackDays: 14 });
});
