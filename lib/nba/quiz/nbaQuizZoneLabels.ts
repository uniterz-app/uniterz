import type { LeagueHubZoneId } from "@/lib/nba/leagueHub/leagueHubTypes";

/** クイズ用のゾーン表示名 */
export function nbaQuizZoneLabel(id: LeagueHubZoneId): string {
  switch (id) {
    case "restricted":
      return "リム（RA）";
    case "paint":
      return "ペイント";
    case "mid":
      return "ミッドレンジ";
    case "left_corner_3":
      return "左コーナー3";
    case "right_corner_3":
      return "右コーナー3";
    case "above_break_3":
      return "アーク上3";
    case "left_wing_3":
      return "左45度3";
    case "top_3":
      return "トップ3";
    case "right_wing_3":
      return "右45度3";
    default:
      return String(id);
  }
}

export function nbaQuizZoneFmtPct(fgPct: number): string {
  return `${(fgPct * 100).toFixed(1)}%`;
}

export function nbaQuizZoneFmtFga(fga: number): string {
  return fga >= 10 ? fga.toFixed(1) : fga.toFixed(2);
}

/** 難易度ごとのゾーン候補 */
export const NBA_QUIZ_EASY_ZONES: readonly LeagueHubZoneId[] = [
  "restricted",
  "above_break_3",
  "top_3",
  "left_corner_3",
  "right_corner_3",
];

export const NBA_QUIZ_NORMAL_ZONES: readonly LeagueHubZoneId[] = [
  ...NBA_QUIZ_EASY_ZONES,
  "paint",
  "left_wing_3",
  "right_wing_3",
];

export const NBA_QUIZ_HARD_ZONES: readonly LeagueHubZoneId[] = [
  ...NBA_QUIZ_NORMAL_ZONES,
  "mid",
];
