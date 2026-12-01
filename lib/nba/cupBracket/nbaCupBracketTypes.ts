/** Emirates NBA Cup ノックアウト・ブラケット */

export type NbaCupBracketRoundId =
  | "east-qf"
  | "west-qf"
  | "east-sf"
  | "west-sf"
  | "championship";

export type NbaCupBracketMatchStatus =
  | "projected"
  | "scheduled"
  | "live"
  | "final";

export type NbaCupBracketSide = {
  teamId: string | null;
  teamName: string | null;
  /** カンファレンス内シード（QF 投影時）。試合由来なら null 可 */
  seed: number | null;
  score: number | null;
};

export type NbaCupBracketMatch = {
  id: string;
  round: NbaCupBracketRoundId;
  /** 表示: EAST · QF など */
  label: string;
  /** 同ラウンド内の枠（QF は 0/1） */
  slot: number;
  home: NbaCupBracketSide;
  away: NbaCupBracketSide;
  gameId: string | null;
  status: NbaCupBracketMatchStatus;
  startAtMs: number | null;
  winnerTeamId: string | null;
};

export type NbaCupBracketBoard = {
  eastQf: NbaCupBracketMatch[];
  westQf: NbaCupBracketMatch[];
  eastSf: NbaCupBracketMatch;
  westSf: NbaCupBracketMatch;
  championship: NbaCupBracketMatch;
};

export type NbaCupBracketApiPayload = {
  ok: true;
  season: string;
  board: NbaCupBracketBoard;
  asOfLabel: string;
  source: "firestore" | "games" | "bdl" | "projected";
  updatedAt: number | null;
};

export const NBA_CUP_BRACKET_COLLECTION = "nbaCupBracket";

export const NBA_CUP_KO_STAGE = {
  eastQf: "East Quarterfinal",
  westQf: "West Quarterfinal",
  eastSf: "East Semifinal",
  westSf: "West Semifinal",
  championship: "Championship",
} as const;

function emptySide(seed: number | null = null): NbaCupBracketSide {
  return { teamId: null, teamName: null, seed, score: null };
}

export function emptyCupMatch(
  round: NbaCupBracketRoundId,
  label: string,
  slot: number,
  homeSeed: number | null = null,
  awaySeed: number | null = null
): NbaCupBracketMatch {
  return {
    id: `${round}-${slot}`,
    round,
    label,
    slot,
    home: emptySide(homeSeed),
    away: emptySide(awaySeed),
    gameId: null,
    status: "projected",
    startAtMs: null,
    winnerTeamId: null,
  };
}

/**
 * 空枠でも QF は 1v4 / 2v3 のシード線だけ入れる。
 * （グループ文字 A/B/C → 枠位置は未定。成績で 1–3 を決める）
 */
export function emptyNbaCupBracketBoard(): NbaCupBracketBoard {
  return {
    eastQf: [
      emptyCupMatch("east-qf", "EAST · QF", 0, 1, 4),
      emptyCupMatch("east-qf", "EAST · QF", 1, 2, 3),
    ],
    westQf: [
      emptyCupMatch("west-qf", "WEST · QF", 0, 1, 4),
      emptyCupMatch("west-qf", "WEST · QF", 1, 2, 3),
    ],
    eastSf: emptyCupMatch("east-sf", "EAST · SF", 0),
    westSf: emptyCupMatch("west-sf", "WEST · SF", 0),
    championship: emptyCupMatch("championship", "CHAMPIONSHIP", 0),
  };
}

export const EMPTY_NBA_CUP_BRACKET: NbaCupBracketBoard = emptyNbaCupBracketBoard();

export function cupBracketHasContent(board: NbaCupBracketBoard): boolean {
  return [
    ...board.eastQf,
    ...board.westQf,
    board.eastSf,
    board.westSf,
    board.championship,
  ].some((m) => m.home.teamId || m.away.teamId || m.gameId);
}
