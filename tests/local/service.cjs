const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { serializeGameDoc } = require("../../lib/games/gameDocJson");
const { GAME_SCHEDULE_SEASON } = require("../../lib/games/gameScheduleSeason");
const { computePostSettlement } = require("../../functions/src/computePostSettlement");
const { sortRankingRowsByMetric } = require("../../lib/rankings/sortRankingRows");
const gameId = "nba-demo-001";

// このテスト専用の Node プロセスだけで Admin SDK の接続先を差し替える。
function loadPost(db, auth) {
  const id = require.resolve("@/lib/firebaseAdmin");
  assert.ok(!require.cache[id], "Firebase Admin was already loaded");
  require.cache[id] = {
    id, filename: id, loaded: true,
    exports: { getAdminDb: () => db, getAdminAuth: () => auth },
  };
  return require("../../app/api/posts_v2/route.ts").POST;
}

async function seedGame(db) {
  const start = Timestamp.fromMillis(Date.now() + 3600000);
  await db.doc("games/" + gameId).set({
    league: "nba", season: GAME_SCHEDULE_SEASON, seasonPhase: "regular",
    status: "scheduled", startAtJst: start, startAt: start,
    home: { teamId: "nba-lakers", name: "Lakers" },
    away: { teamId: "nba-celtics", name: "Celtics" },
  });
}

// ローカルの試合だけを対象に、110–100 で終了した場合の参考順位を返す。
async function ranking(db) {
  const posts = await db.collection("posts").where("gameId", "==", gameId).get();
  const rows = posts.docs.map(doc => {
    const p = doc.data();
    const { totalPoints } = computePostSettlement({
      p, game: { league: "nba", homeScore: 110, awayScore: 100 },
      market: { majoritySide: "home", majorityRatio: 2/3, total: 3 },
      hadUpsetGame: false, streakResultMap: new Map(),
    });
    return { uid: p.authorUid, name: p.authorDisplayName, totalScore: totalPoints };
  });
  return sortRankingRowsByMetric("totalScore", rows);
}

function demoHandler(db, auth) {
  const post = loadPost(db, auth);
  const batch = require("../../app/api/posts_v2/batch/route.ts").POST;
  const edits = require("../../app/api/posts_v2/[id]/route.ts");
  return async req => {
    const { pathname, searchParams } = new URL(req.url);
    if (req.method === "POST" && pathname === "/api/posts_v2") return post(req);
    if (req.method === "POST" && pathname === "/api/posts_v2/batch") return batch(req);
    const match = /^\/api\/posts_v2\/(v2_[a-zA-Z0-9_-]+)$/.exec(pathname);
    if (match && ["GET", "PATCH", "DELETE"].includes(req.method)) {
      return edits[req.method](req, { params: Promise.resolve({ id: match[1] }) });
    }
    if (req.method === "GET") {
      if (pathname === "/demo/ranking") return Response.json({ rows: await ranking(db) });
      const game = serializeGameDoc(gameId, (await db.doc("games/" + gameId).get()).data());
      if (pathname === "/api/games/window") {
        const league = searchParams.get("league");
        return Response.json({ ok: true, rows: !league || league === "nba" ? [game] : [] });
      }
      if (pathname === "/api/games/doc" && searchParams.get("id") === gameId)
        return Response.json({ ok: true, found: true, game, peers: [] });
      if (pathname === "/api/games/docs") {
        const found = searchParams.get("ids")?.split(",").includes(gameId);
        return Response.json({ ok: true, games: found ? { [gameId]: game } : {} });
      }
    }
    return Response.json({ ok: false, error: "demo_route_unavailable" }, { status: 404 });
  };
}
module.exports = { gameId, seedGame, demoHandler };
