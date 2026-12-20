/**
 * トレード予想 — 公式に成立した移籍（今季）。
 *
 * - 掲載は球団・リーグの公式発表のみ。報道・噂は Buzz 側。
 * - 受付開始（12/15 0:00 JST）より前の移籍は一覧に出すが採点・枠ロックには入らない。
 * - 採点の判定は「受付期間中に最初に移籍した時点」。同じ選手が後で再移籍しても、最初の 1 件で固定する。
 * - 手更新（管理画面の入力が入るまでは、ここを直す）。
 */
import {
  TRADE_BALLOT_OPEN_AT_MS,
  TRADE_BALLOT_TDL_END_AT_MS,
} from "@/lib/predict/nbaTradeBallotDeadline";
import type { NbaTradeBallotOfficialTrade } from "@/lib/predict/nbaTradeBallotScoring";
import { nbaTeamIdFromBracketCode } from "@/lib/nba-bracket-code";

export type NbaConfirmedTrade = {
  id: string;
  /** 公式発表の日付（JST）`YYYY-MM-DD` */
  day: string;
  /** 公式発表の時刻（JST）`HH:mm`。不明なら null */
  time: string | null;
  /** BDL の選手 ID。未確認なら null（その場合は採点に入らない） */
  playerId: string | null;
  playerName: string;
  fromTeamAbbr: string;
  /** 移籍先（三角トレードは選手が最終的に入ったチーム） */
  toTeamAbbr: string;
  summaryJa: string;
  sourceLabel: string;
  sourceUrl: string;
};

export const NBA_CONFIRMED_TRADES_2026_27: readonly NbaConfirmedTrade[] = [
  {
    id: "2026-12-gordon-den-lac",
    day: "2026-12-17",
    time: "12:26",
    playerId: null,
    playerName: "Aaron Gordon",
    fromTeamAbbr: "DEN",
    toTeamAbbr: "LAC",
    summaryJa:
      "Clippers が Nuggets から Gordon と Zeke Nnaji、2031年1巡目、2032年2巡目を獲得。Nuggets は Rui Hachimura、Derrick Jones Jr.、Kris Dunn。",
    sourceLabel: "LA Clippers 公式",
    sourceUrl:
      "https://www.nba.com/clippers/news/clippers-acquire-gordon-nnaji-and-draft-capital-from-denver",
  },
  {
    id: "2026-12-nnaji-den-lac",
    day: "2026-12-17",
    time: "12:26",
    playerId: null,
    playerName: "Zeke Nnaji",
    fromTeamAbbr: "DEN",
    toTeamAbbr: "LAC",
    summaryJa: "Gordon と同じ取引。Clippers が Nnaji を獲得。",
    sourceLabel: "LA Clippers 公式",
    sourceUrl:
      "https://www.nba.com/clippers/news/clippers-acquire-gordon-nnaji-and-draft-capital-from-denver",
  },
  {
    id: "2026-12-hachimura-lac-den",
    day: "2026-12-17",
    time: "14:32",
    playerId: null,
    playerName: "Rui Hachimura",
    fromTeamAbbr: "LAC",
    toTeamAbbr: "DEN",
    summaryJa:
      "Nuggets が Clippers から八村を獲得。同じ取引で Derrick Jones Jr. と Kris Dunn も Denver へ。",
    sourceLabel: "Denver Nuggets 公式",
    sourceUrl:
      "https://nuggets.com/news/nuggets-acquire-rui-hachimura-derrick-jones-jr-and-kris-dunn",
  },
  {
    id: "2026-12-jonesjr-lac-den",
    day: "2026-12-17",
    time: "14:32",
    playerId: null,
    playerName: "Derrick Jones Jr.",
    fromTeamAbbr: "LAC",
    toTeamAbbr: "DEN",
    summaryJa: "八村と同じ取引。Nuggets が Jones Jr. を獲得。",
    sourceLabel: "Denver Nuggets 公式",
    sourceUrl:
      "https://nuggets.com/news/nuggets-acquire-rui-hachimura-derrick-jones-jr-and-kris-dunn",
  },
  {
    id: "2026-12-dunn-lac-den",
    day: "2026-12-17",
    time: "14:32",
    playerId: null,
    playerName: "Kris Dunn",
    fromTeamAbbr: "LAC",
    toTeamAbbr: "DEN",
    summaryJa: "八村と同じ取引。Nuggets が Dunn を獲得。",
    sourceLabel: "Denver Nuggets 公式",
    sourceUrl:
      "https://nuggets.com/news/nuggets-acquire-rui-hachimura-derrick-jones-jr-and-kris-dunn",
  },
  {
    id: "2026-12-porter-bkn-nop",
    day: "2026-12-12",
    time: "02:45",
    playerId: null,
    playerName: "Michael Porter Jr.",
    fromTeamAbbr: "BKN",
    toTeamAbbr: "NOP",
    summaryJa:
      "Pelicans が Nets から Porter と Terance Mann を獲得。Nets は Trey Murphy III と Jordan Poole。指名は 2027年ニックス1巡目（1〜16位保護）、2029年のサンズ／ロケッツ／マーベリックスでいちばん悪い1巡目、2027年レイカーズ2巡目、2028年ネッツ2巡目。",
    sourceLabel: "Brooklyn Nets 公式",
    sourceUrl:
      "https://www.nba.com/nets/news/brooklyn-nets-acquire-trey-murphy-iii-and-jordan-poole",
  },
  {
    id: "2026-12-mann-bkn-nop",
    day: "2026-12-12",
    time: "02:45",
    playerId: null,
    playerName: "Terance Mann",
    fromTeamAbbr: "BKN",
    toTeamAbbr: "NOP",
    summaryJa:
      "Porter と同じ取引。Pelicans が Mann を獲得。対価の選手は Murphy と Poole、指名は上記のとおり。",
    sourceLabel: "Brooklyn Nets 公式",
    sourceUrl:
      "https://www.nba.com/nets/news/brooklyn-nets-acquire-trey-murphy-iii-and-jordan-poole",
  },
  {
    id: "2026-12-murphy-nop-bkn",
    day: "2026-12-12",
    time: "02:45",
    playerId: null,
    playerName: "Trey Murphy III",
    fromTeamAbbr: "NOP",
    toTeamAbbr: "BKN",
    summaryJa:
      "Nets が Pelicans から Murphy を獲得。同じ取引で Jordan Poole もネッツへ。",
    sourceLabel: "Brooklyn Nets 公式",
    sourceUrl:
      "https://www.nba.com/nets/news/brooklyn-nets-acquire-trey-murphy-iii-and-jordan-poole",
  },
  {
    id: "2026-12-poole-nop-bkn",
    day: "2026-12-12",
    time: "02:45",
    playerId: null,
    playerName: "Jordan Poole",
    fromTeamAbbr: "NOP",
    toTeamAbbr: "BKN",
    summaryJa: "Murphy と同じ取引。Nets が Poole を獲得。",
    sourceLabel: "Brooklyn Nets 公式",
    sourceUrl:
      "https://www.nba.com/nets/news/brooklyn-nets-acquire-trey-murphy-iii-and-jordan-poole",
  },
  {
    id: "2026-12-murray-nop-phx",
    day: "2026-12-04",
    time: "05:38",
    playerId: null,
    playerName: "Dejounte Murray",
    fromTeamAbbr: "NOP",
    toTeamAbbr: "PHX",
    summaryJa:
      "Suns が Pelicans から Murray を獲得。Pelicans は Jalen Green、2033年の2巡目、2032年2巡目のスワップ、現金300万ドルを受け取る。",
    sourceLabel: "New Orleans Pelicans 公式（Hoops Rumors）",
    sourceUrl:
      "https://www.espn.com/nba/story/_/id/50670615/sources-suns-trading-jalen-green-pels-dejounte-murray",
  },
  {
    id: "2026-12-green-phx-nop",
    day: "2026-12-04",
    time: "05:38",
    playerId: null,
    playerName: "Jalen Green",
    fromTeamAbbr: "PHX",
    toTeamAbbr: "NOP",
    summaryJa:
      "Pelicans が Suns から Green を獲得。Suns は Dejounte Murray、2033年の2巡目、2032年2巡目のスワップを受け取る。Pelicans には現金300万ドルも入る。",
    sourceLabel: "New Orleans Pelicans 公式（Hoops Rumors）",
    sourceUrl:
      "https://www.espn.com/nba/story/_/id/50670615/sources-suns-trading-jalen-green-pels-dejounte-murray",
  },
  {
    id: "2026-11-clifford-sac-okc",
    day: "2026-11-09",
    time: "05:47",
    playerId: null,
    playerName: "Nique Clifford",
    fromTeamAbbr: "SAC",
    toTeamAbbr: "OKC",
    summaryJa:
      "Thunder が Kings から Clifford を獲得。Kings は 2028 年 2 巡目（UTA 経由）と 2030 年 2 巡目（MIN 経由）を受け取る。",
    sourceLabel: "Sacramento Kings 公式リリース",
    sourceUrl: "https://kings.com/news/sacramento-kings-complete-trade",
  },
];

/** 受付期間（12/15 0:00 〜 TDL 終了）に入る発表か。JST の日付で判定 */
export function nbaConfirmedTradeCountsForBallot(
  trade: Pick<NbaConfirmedTrade, "day" | "time">
): boolean {
  const ms = Date.parse(`${trade.day}T${trade.time ?? "00:00"}:00+09:00`);
  if (!Number.isFinite(ms)) return false;
  return ms >= TRADE_BALLOT_OPEN_AT_MS && ms <= TRADE_BALLOT_TDL_END_AT_MS;
}

function tradeMs(trade: NbaConfirmedTrade): number {
  return Date.parse(`${trade.day}T${trade.time ?? "00:00"}:00+09:00`);
}

/**
 * 採点用の移籍一覧。受付期間内の移籍だけを使い、同じ選手は最初の 1 件で固定する。
 * playerId が無い移籍は採点に入らない（ID を入れるまで）。
 */
export function tradeBallotOfficialTradesFromConfirmed(
  trades: readonly NbaConfirmedTrade[] = NBA_CONFIRMED_TRADES_2026_27
): NbaTradeBallotOfficialTrade[] {
  const sorted = trades
    .filter((t) => t.playerId && nbaConfirmedTradeCountsForBallot(t))
    .slice()
    .sort((a, b) => tradeMs(a) - tradeMs(b));

  const seen = new Set<string>();
  const out: NbaTradeBallotOfficialTrade[] = [];
  for (const t of sorted) {
    const playerId = (t.playerId ?? "").trim();
    if (!playerId || seen.has(playerId)) continue;
    const toTeamId = nbaTeamIdFromBracketCode(t.toTeamAbbr);
    if (!toTeamId) continue;
    seen.add(playerId);
    out.push({ playerId, toTeamId });
  }
  return out;
}
