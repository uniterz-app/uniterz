/**
 * キャリア doc から作るクイズ用キット（パス／得点推移／同チーム出場）。
 */
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";

export type NbaQuizCareerTrail = {
  playerId: string;
  name: string;
  /** 古い → 新しい（最大 5） */
  pts: readonly { seasonStart: number; value: number }[];
};

export type NbaQuizCareerMembership = {
  playerId: string;
  name: string;
  /** `${seasonStart}:${teamId}` */
  keys: readonly string[];
};

export type NbaQuizCareerKit = {
  paths: readonly NbaQuizCareerPathItem[];
  trails: readonly NbaQuizCareerTrail[];
  memberships: readonly NbaQuizCareerMembership[];
};

export const EMPTY_NBA_QUIZ_CAREER_KIT: NbaQuizCareerKit = {
  paths: [],
  trails: [],
  memberships: [],
};
