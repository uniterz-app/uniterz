/**
 * チーム専門部門: そのチームの選手・成績だけを問う。
 */
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "@/lib/nba/nbaConferenceTeams";
import type { LeagueHubPlayer } from "@/lib/nba/leagueHub/leagueHubTypes";
import { TEAM_SHORT } from "@/lib/team-short";
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";

/**
 * TEAM 部門の UI 出し分け。
 * 生成ロジックは残すが、品質が揃うまでアプリからは出さない。
 */
export const NBA_QUIZ_TEAM_DIVISION_ENABLED = false;

export const NBA_QUIZ_ALL_TEAM_IDS: readonly string[] = [
  ...NBA_EAST_TEAM_IDS,
  ...NBA_WEST_TEAM_IDS,
];

export function nbaQuizTeamAbbr(teamId: string): string {
  return (TEAM_SHORT[teamId] ?? teamId.replace(/^nba-/i, "")).toUpperCase();
}

export function nbaQuizPlayersOnTeam(
  players: readonly LeagueHubPlayer[] | null | undefined,
  teamId: string
): LeagueHubPlayer[] {
  const tid = teamId.trim();
  if (!tid) return [];
  return (players ?? []).filter((p) => p.teamId === tid && p.gp > 0);
}

export function nbaQuizCareerPathsForTeam(
  paths: readonly NbaQuizCareerPathItem[] | null | undefined,
  teamId: string
): NbaQuizCareerPathItem[] {
  const abbr = nbaQuizTeamAbbr(teamId);
  return (paths ?? []).filter((p) => {
    if (p.path.split("→").some((part) => part.trim().toUpperCase() === abbr)) {
      return true;
    }
    return false;
  });
}
