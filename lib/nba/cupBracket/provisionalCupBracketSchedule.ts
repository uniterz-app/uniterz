/**
 * ノックアウト未確定時の表示用仮データ（Firestore に書かない）。
 * - 日付: 公式ノックアウト期間
 * - チーム: 現状のグループ順位から QF シード投影（1v4 / 2v3）
 */
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { TIMEZONE_ET, zonedTimeToUtcMs } from "@/lib/time/zonedTime";
import type { NbaCupStandingsBoard } from "@/lib/nba/cupStandings/nbaCupStandingsTypes";
import {
  applyCupBracketStandingsProjection,
  projectedQfMatches,
  type CupBracketSeededTeam,
} from "./projectCupBracketFromStandings";
import type {
  NbaCupBracketBoard,
  NbaCupBracketMatch,
} from "./nbaCupBracketTypes";

/**
 * グループ API が取れないとき用のフォールバック（2026-11-28 ノックアウト確定面子）。
 * East 1 DET / 2 ATL / 3 PHI / 4 BOS(WC) · West 1 DAL / 2 POR / 3 MEM / 4 SAS(WC)。
 */
const FALLBACK_EAST_SEEDS: CupBracketSeededTeam[] = [
  { teamId: "nba-pistons", teamName: "Detroit Pistons", seed: 1 },
  { teamId: "nba-hawks", teamName: "Atlanta Hawks", seed: 2 },
  { teamId: "nba-76ers", teamName: "Philadelphia 76ers", seed: 3 },
  { teamId: "nba-celtics", teamName: "Boston Celtics", seed: 4 },
];
const FALLBACK_WEST_SEEDS: CupBracketSeededTeam[] = [
  { teamId: "nba-mavericks", teamName: "Dallas Mavericks", seed: 1 },
  { teamId: "nba-blazers", teamName: "Portland Trail Blazers", seed: 2 },
  { teamId: "nba-grizzlies", teamName: "Memphis Grizzlies", seed: 3 },
  { teamId: "nba-spurs", teamName: "San Antonio Spurs", seed: 4 },
];

function qfFilled(matches: NbaCupBracketMatch[]): boolean {
  return matches.some((m) => Boolean(m.home.teamId && m.away.teamId));
}

function applyFallbackPreviewTeams(board: NbaCupBracketBoard): NbaCupBracketBoard {
  return {
    ...board,
    eastQf: qfFilled(board.eastQf)
      ? board.eastQf
      : projectedQfMatches("east-qf", FALLBACK_EAST_SEEDS),
    westQf: qfFilled(board.westQf)
      ? board.westQf
      : projectedQfMatches("west-qf", FALLBACK_WEST_SEEDS),
  };
}

function tipEt(ymd: string, hour: number, minute = 0): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return 0;
  return zonedTimeToUtcMs({
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    hour,
    minute,
    second: 0,
    timeZone: TIMEZONE_ET,
  });
}

/**
 * スロットごとの仮 tip（東部）。
 * QF0 = 1v4 / QF1 = 2v3。実試合が入ったら startAtMs があるので上書きしない。
 * 2026: East 2v3 が 12/4・1v4 が 12/5。West 1v4 が 12/4・2v3 が 12/5。
 */
const PROVISIONAL_TIPS_2026_27 = {
  eastQf0: tipEt("2026-12-05", 19, 30),
  eastQf1: tipEt("2026-12-04", 19, 0),
  westQf0: tipEt("2026-12-04", 21, 30),
  westQf1: tipEt("2026-12-05", 22, 0),
  eastSf: tipEt("2026-12-08", 20, 0),
  westSf: tipEt("2026-12-09", 20, 0),
  championship: tipEt("2026-12-11", 20, 0),
} as const;

function withTip(match: NbaCupBracketMatch, tipMs: number): NbaCupBracketMatch {
  if (match.startAtMs != null && Number.isFinite(match.startAtMs)) {
    return match;
  }
  if (!tipMs) return match;
  return {
    ...match,
    startAtMs: tipMs,
    status: match.gameId ? match.status : "scheduled",
  };
}

/**
 * 未定の tip だけ公式ノックアウト日で埋める。
 */
export function applyProvisionalCupBracketSchedule(
  board: NbaCupBracketBoard,
  season: string = CURRENT_NBA_SEASON_KEY
): NbaCupBracketBoard {
  if (season !== "2026-27") return board;
  const t = PROVISIONAL_TIPS_2026_27;
  return {
    eastQf: [
      withTip(board.eastQf[0]!, t.eastQf0),
      withTip(board.eastQf[1]!, t.eastQf1),
    ],
    westQf: [
      withTip(board.westQf[0]!, t.westQf0),
      withTip(board.westQf[1]!, t.westQf1),
    ],
    eastSf: withTip(board.eastSf, t.eastSf),
    westSf: withTip(board.westSf, t.westSf),
    championship: withTip(board.championship, t.championship),
  };
}

export { applyCupBracketStandingsProjection };

/** 表示用: グループ投影（無ければ固定フォールバック）→ 仮日程 */
export function decorateCupBracketForPreview(
  board: NbaCupBracketBoard,
  standings: NbaCupStandingsBoard | null | undefined,
  season: string = CURRENT_NBA_SEASON_KEY
): NbaCupBracketBoard {
  let next = applyCupBracketStandingsProjection(board, standings);
  if (!qfFilled(next.eastQf) || !qfFilled(next.westQf)) {
    next = applyFallbackPreviewTeams(next);
  }
  return applyProvisionalCupBracketSchedule(next, season);
}
