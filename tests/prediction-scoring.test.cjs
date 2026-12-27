const test = require("node:test");
const assert = require("node:assert/strict");
const { computePostSettlement } = require("../functions/src/computePostSettlement");
const { calcNbaTopScorerBonus } = require("../lib/nba/topScorer");
const { parsePredictionPayload } = require("../lib/predict/parsePredictionPayload");
const { batchPredictWinnerFromScores } = require("../lib/predict/batchPredict");

const nba = { league: "nba", homeScore: 110, awayScore: 100 };
const pick = (home, away, winner = home === away ? "draw" : home > away ? "home" : "away") =>
  ({ winner, score: { home, away } });
const leaders = [
  { playerId: "a", teamId: "bos", points: 32 },
  { playerId: "b", teamId: "nyk", points: 32 },
  { playerId: "c", teamId: "nyk", points: 31 },
];
function settle(prediction, game = nba, { streak = 0, upset = false } = {}) {
  return computePostSettlement({
    p: { authorUid: "demo", prediction }, game,
    market: { majoritySide: "away", majorityRatio: 0.9, total: 100 },
    hadUpsetGame: upset,
    streakResultMap: new Map([["demo", { activeWinStreak: streak }]]),
  });
}

test("NBA：完全一致は勝者4・点差4・合計2・完全一致4の14点", () => {
  const r = settle(pick(110, 100));
  assert.deepEqual([r.baseScore.winPoints, r.baseScore.diffPoints, r.baseScore.totalPoints,
    r.perfectBonus, r.totalPoints], [4, 4, 2, 4, 14]);
  assert.equal(settle(pick(110, 98)).totalPoints, 9.6);
  assert.equal(settle(pick(110, 98)).perfectBonus, 0);
});

test("NBA：点差誤差15点、合計誤差11点で該当項目は0点", () => {
  const margin = settle(pick(125, 100)).baseScore;
  assert.equal(margin.diffError, 15);
  assert.equal(margin.diffPoints, 0);
  const total = settle(pick(116, 105)).baseScore;
  assert.equal(total.totalError, 11);
  assert.equal(total.totalPoints, 0);
  assert.equal(total.winPoints, 4);
  assert.equal(settle(pick(105, 106)).baseScore.basePoints, 0);
});

test("NBA：ホームとアウェーを入れ替えても勝敗・点差・合計点の評価は同じ", () => {
  const awayWin = { ...nba, homeScore: 100, awayScore: 110 };
  for (let h = 95; h <= 120; h++) {
    for (let a = 95; a <= 120; a++) {
      if (h === a) continue;
      const left = settle(pick(h, a));
      const right = settle(pick(a, h), awayWin);
      assert.deepEqual(left.baseScore, right.baseScore);
      assert.equal(left.totalPoints, right.totalPoints);
      assert.ok(left.totalPoints >= 0 && left.totalPoints <= 14);
    }
  }
});

test("NBA：連勝ボーナスは3・5・7連勝で上がり、7連勝以降は3点", () => {
  for (const [streak, expected] of [[0,0],[2,0],[3,1],[4,1],[5,2],[6,2],[7,3],[30,3]]) {
    const r = settle(pick(110, 100), nba, { streak });
    assert.equal(r.streakBonus, expected);
    assert.equal(r.totalPoints, 14 + expected);
  }
});

test("NBA：同率得点王は両者が対象。チーム違い・次点は対象外でアプリと採点側が一致", () => {
  for (const [goalScorer, expected] of [
    [leaders[0], 2], [leaders[1], 2], [leaders[2], 0],
    [{ ...leaders[0], teamId: "nyk" }, 0], [null, 0],
  ]) {
    const prediction = { ...pick(110, 100), goalScorer };
    assert.equal(calcNbaTopScorerBonus("nba", prediction, leaders), expected);
    assert.equal(settle(prediction, { ...nba, leadingScorers: leaders }).goalScorerBonus, expected);
  }
});

test("NBA：完全一致・アップセット・7連勝・得点王を合算し、アップセット指標は二重加算しない", () => {
  const r = settle({ ...pick(110, 100), goalScorer: leaders[1] },
    { ...nba, leadingScorers: leaders }, { streak: 7, upset: true });
  assert.equal(r.upsetPoints, 10);
  assert.equal(r.upsetBonus, 2);
  assert.equal(r.totalPoints, 21);
  assert.equal(settle(pick(100, 110), nba, { upset: true }).upsetBonus, 0);
});

test("入力：リーグ別の同点判定が一括入力とAPIで一致し、勝敗の矛盾を拒否", () => {
  for (const league of ["nba", "bj", "pl", "j1"]) {
    const draw = league === "pl" || league === "j1";
    assert.equal(batchPredictWinnerFromScores(league, 1, 1, false).ok, draw);
    assert.equal(parsePredictionPayload(pick(1, 1), league, false).ok, draw);
    for (const invalid of [pick(2, 1, "away"), pick(1, 1, "home"), pick(-1, 0), pick(1.5, 0)]) {
      assert.equal(parsePredictionPayload(invalid, league, false).ok, false);
    }
  }
});

test("サッカー：通常戦の引き分けは完全一致10点、PK戦は進出側とPK前の得点で判定", () => {
  const draw = { league: "j1", homeScore: 1, awayScore: 1 };
  assert.equal(settle(pick(1, 1), draw).totalPoints, 10);
  assert.equal(settle(pick(0, 0), draw).totalPoints, 6);
  const knockout = { league: "wc", homeTeamId: "h", awayTeamId: "a", homeScore: 4, awayScore: 5,
    regulationEtScore: { home: 1, away: 1 }, advancingTeamId: "a", knockout: true };
  assert.equal(parsePredictionPayload(pick(1, 1), "wc", true).ok, false);
  assert.equal(parsePredictionPayload(pick(1, 1, "away"), "wc", true).ok, true);
  assert.equal(settle(pick(1, 1, "away"), knockout).totalPoints, 10);
  assert.equal(settle(pick(1, 1, "home"), knockout).totalPoints, 0);
});
