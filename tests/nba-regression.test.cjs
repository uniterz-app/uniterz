const test = require("node:test");
const assert = require("node:assert/strict");
const { answerNbaAskQuery } = require("../lib/nba/ask/nbaAskNbaAnswer");
const { buildPlayerWindowLeadersFromGameLogs } = require("../lib/nba/playerStatLeaders/buildPlayerWindowLeadersFromGameLogs");

function askPicks(data, team = "LAL") {
  const db = {
    collection(name) {
      assert.equal(name, "nbaDraftCapital");
      return {
        doc(id) {
          assert.equal(id, "LAL");
          return { get: async () => ({ exists: !!data, data: () => data }) };
        },
      };
    },
  };
  return answerNbaAskQuery(
    { language: "ja", question: "ドラフト指名権は？", db },
    { query: "team_draft_picks", team }
  );
}

test("ASK は保存済みの指名権から年別の表を返す", async () => {
  const result = await askPicks({
    years: [{ year: 2031, firstRoundCount: 2, secondRoundCount: 3 }],
    summary: { conditional1st: 1, swapRights: 0, outgoingPicks: 1 },
    totalFirstRound: 2, totalSecondRound: 3,
  });
  assert.deepEqual(result.board.rows, [{ label: "2031", cells: ["2", "3"] }]);
  assert.match(result.answer, /1巡目 2本/);
});

test("ASK は保存データがない場合も内蔵の指名権表を返す", async () => {
  const result = await askPicks(null);
  assert.ok(result.board.rows.length > 0);
  assert.match(result.answer, /レイカーズ/);
});

test("ASK はチーム未指定ならチーム名を聞き返す", async () => {
  assert.match((await askPicks(null, "")).answer, /チーム名/);
});

test("期間別リーダーは対象試合だけで得失点差・2P得点・得点比率を計算する", () => {
  const game = {
    pts: 20, fgm: 8, fg3m: 2, ftm: 2, plusMinus: 7, min: 32,
    ast: 3, reb: 4, tov: 1, stl: 1, blk: 0, fga: 12, fg3a: 4, fta: 2,
  };
  const player = {
    teamId: "LAL", playerId: "1", playerName: "Test",
    gameLogs: [game, { ...game, plusMinus: -3 }, { ...game, plusMinus: 2 }, { ...game, plusMinus: 30 }],
  };
  const board = buildPlayerWindowLeadersFromGameLogs([player], { kind: "last", n: 3 });
  assert.equal(board.plus_minus[0].value, 2);
  assert.equal(board.pts_2[0].value, 12);
  assert.equal(board.pct_pts_2[0].value, 0.6);
});
