/** クイズ連勝ランキング（LEAGUE / TEAM） */

export type NbaQuizStreakScope = "league" | "team";

export type NbaQuizStreakRow = {
  uid: string;
  displayName: string;
  handle?: string;
  photoURL?: string | null;
  bestStreak: number;
  updatedAtMs: number;
  /** ランキング行と同じ Pro 判定 */
  plan?: "free" | "pro";
  /** Pro Skin（users.planProBgVariant） */
  planProBgVariant?: string;
  /** 国旗用（users.countryCode） */
  countryCode?: string | null;
};

export type NbaQuizStreakBoard = {
  scope: NbaQuizStreakScope;
  teamId: string | null;
  rows: NbaQuizStreakRow[];
  updatedAtMs: number;
};

/** LEAGUE 部門の上位人数 */
export const NBA_QUIZ_STREAK_BOARD_TOP_N_LEAGUE = 50;
/** TEAM 部門の上位人数 */
export const NBA_QUIZ_STREAK_BOARD_TOP_N_TEAM = 30;
/** @deprecated LEAGUE と同じ。呼び出し側は scope 別 helper を使う */
export const NBA_QUIZ_STREAK_BOARD_TOP_N = NBA_QUIZ_STREAK_BOARD_TOP_N_LEAGUE;
export const NBA_QUIZ_STREAK_BOARD_COLLECTION = "nbaQuizStreakBoards";

export function nbaQuizStreakBoardTopN(scope: NbaQuizStreakScope): number {
  return scope === "team"
    ? NBA_QUIZ_STREAK_BOARD_TOP_N_TEAM
    : NBA_QUIZ_STREAK_BOARD_TOP_N_LEAGUE;
}

export function nbaQuizStreakBoardDocId(
  scope: NbaQuizStreakScope,
  teamId?: string | null
): string {
  if (scope === "league") return "league";
  const tid = String(teamId ?? "").trim();
  return `team__${tid}`;
}
