const assert = require("node:assert/strict");

async function playGame(db, auth, players) {
  const post = require("./service.cjs").demoHandler(db, auth);
  const { gameId, seedGame } = require("./service.cjs");
  const ref = db.doc("games/" + gameId);
  await seedGame(db);
  const window = await post(new Request("http://127.0.0.1/api/games/window?league=nba"));
  assert.equal((await window.json()).rows[0].id, gameId);
  const forbidden = await post(new Request("http://127.0.0.1/api/admin/test", { method: "POST" }));
  assert.equal(forbidden.status, 404);
  const submit = async (token, score, expected) => {
    const response = await post(new Request("http://127.0.0.1/api/posts_v2", {
      method: "POST",
      headers: token ? { authorization: "Bearer " + token } : {},
      body: JSON.stringify({ gameId, prediction: {
        winner: score.home >= score.away ? "home" : "away", score,
      }, comment: "demo" }),
    }));
    const body = await response.json();
    assert.equal(response.status, expected, JSON.stringify(body));
    return body;
  };
  const exact = { home: 110, away: 100 };
  await submit(null, exact, 401);
  await submit(players[0].token, { home: 99, away: 99 }, 400);
  const scores = [{ home: 95, away: 100 }, exact, { home: 110, away: 98 }];
  for (const [i, { uid, token }] of players.entries()) {
    await db.doc("users/" + uid).set({ displayName: "Demo " + i });
    const { id } = await submit(token, scores[i], 201);
    const saved = (await db.doc("posts/" + id).get()).data();
    assert.equal(saved.authorUid, uid);
    assert.deepEqual(saved.prediction.score, scores[i]);
  }
  const duplicate = await submit(players[1].token, exact, 409);
  assert.equal(duplicate.error, "duplicate");
  await ref.set({ status: "live" }, { merge: true });
  await submit(players[0].token, exact, 403);
  await ref.set({ status: "scheduled", startAtJst: Date.now() - 1000 }, { merge: true });
  await submit(players[0].token, exact, 403);
  const final = { league: "nba", homeScore: 110, awayScore: 100, status: "final" };
  await ref.set(final, { merge: true });
  const response = await post(new Request("http://127.0.0.1/demo/ranking"));
  const ranked = (await response.json()).rows;
  assert.deepEqual(ranked.map(r => r.uid), [players[1].uid, players[2].uid, players[0].uid]);
  assert.deepEqual(ranked.map(r => r.totalScore), [14, 9.6, 0]);
}
module.exports = { playGame };
