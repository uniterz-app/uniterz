/** クイズ連勝ランキング（LEAGUE / TEAM） */

export type NbaQuizStreakScope = "league" | "team";

export type NbaQuizStreakRow = {
  uid: string;
  displayName: string;
  handle?: string;
  photoURL?: string | null;
  bestStreak: number;
  updatedAtMs: number;
};

export type NbaQuizStreakBoard = {
  scope: NbaQuizStreakScope;
  teamId: string | null;
  rows: NbaQuizStreakRow[];
  updatedAtMs: number;
};

export const NBA_QUIZ_STREAK_BOARD_TOP_N = 50;
export const NBA_QUIZ_STREAK_BOARD_COLLECTION = "nbaQuizStreakBoards";

export function nbaQuizStreakBoardDocId(
  scope: NbaQuizStreakScope,
  teamId?: string | null
): string {
  if (scope === "league") return "league";
  const tid = String(teamId ?? "").trim();
  return `team__${tid}`;
}
