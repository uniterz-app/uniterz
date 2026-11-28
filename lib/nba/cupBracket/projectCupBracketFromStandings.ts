/**
 * グループ順位 → QF シード投影（1v4 / 2v3）。クライアント表示・ingest 共用。
 * games / BDL に依存しない。
 */
import type {
  NbaCupGroupBoard,
  NbaCupStandingsBoard,
  NbaCupStandingsRow,
} from "@/lib/nba/cupStandings/nbaCupStandingsTypes";
import type {
  NbaCupBracketBoard,
  NbaCupBracketMatch,
  NbaCupBracketSide,
} from "./nbaCupBracketTypes";

export type CupBracketSeededTeam = {
  teamId: string;
  teamName: string;
  seed: number;
};

function sortSeedRows(rows: NbaCupStandingsRow[]): NbaCupStandingsRow[] {
  return [...rows].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (a.losses !== b.losses) return a.losses - b.losses;
    if (b.diff !== a.diff) return b.diff - a.diff;
    if (b.pts !== a.pts) return b.pts - a.pts;
    return a.teamName.localeCompare(b.teamName);
  });
}

function sideFrom(
  teamId: string | null,
  teamName: string | null,
  seed: number | null
): NbaCupBracketSide {
  return {
    teamId: teamId || null,
    teamName: teamName || null,
    seed,
    score: null,
  };
}

/** カンファレンス内シード 1–4（グループ勝者3 + ワイルドカード） */
export function projectConferenceSeeds(
  groups: NbaCupGroupBoard[]
): CupBracketSeededTeam[] | null {
  const winners: NbaCupStandingsRow[] = [];
  const seconds: NbaCupStandingsRow[] = [];
  for (const g of groups) {
    if (g.rows[0]) winners.push(g.rows[0]);
    if (g.rows[1]) seconds.push(g.rows[1]);
  }
  if (winners.length < 3) return null;
  const rankedWinners = sortSeedRows(winners).slice(0, 3);
  const wild = sortSeedRows(seconds)[0];
  if (!wild) return null;
  return [
    {
      teamId: rankedWinners[0]!.teamId,
      teamName: rankedWinners[0]!.teamName,
      seed: 1,
    },
    {
      teamId: rankedWinners[1]!.teamId,
      teamName: rankedWinners[1]!.teamName,
      seed: 2,
    },
    {
      teamId: rankedWinners[2]!.teamId,
      teamName: rankedWinners[2]!.teamName,
      seed: 3,
    },
    { teamId: wild.teamId, teamName: wild.teamName, seed: 4 },
  ];
}

export function projectedQfMatches(
  round: "east-qf" | "west-qf",
  seeds: CupBracketSeededTeam[]
): NbaCupBracketMatch[] {
  const label = round === "east-qf" ? "EAST · QF" : "WEST · QF";
  const pairs: Array<[CupBracketSeededTeam, CupBracketSeededTeam]> = [
    [seeds[0]!, seeds[3]!],
    [seeds[1]!, seeds[2]!],
  ];
  return pairs.map(([home, away], slot) => ({
    id: `${round}-${slot}`,
    round,
    label,
    slot,
    home: sideFrom(home.teamId, home.teamName, home.seed),
    away: sideFrom(away.teamId, away.teamName, away.seed),
    gameId: null,
    status: "projected" as const,
    startAtMs: null,
    winnerTeamId: null,
  }));
}

function qfHasTeams(matches: NbaCupBracketMatch[]): boolean {
  return matches.some((m) => Boolean(m.home.teamId && m.away.teamId));
}

export function standingsBoardHasCupRows(
  standings: NbaCupStandingsBoard | null | undefined
): boolean {
  return Boolean(standings?.groups?.some((g) => g.rows.length > 0));
}

/**
 * QF にチームが無い枠だけ、現状グループ順位から埋める。
 */
export function applyCupBracketStandingsProjection(
  board: NbaCupBracketBoard,
  standings: NbaCupStandingsBoard | null | undefined
): NbaCupBracketBoard {
  if (!standingsBoardHasCupRows(standings)) return board;

  const eastGroups = standings!.groups.filter((g) => g.id.startsWith("east-"));
  const westGroups = standings!.groups.filter((g) => g.id.startsWith("west-"));
  let eastQf = board.eastQf;
  let westQf = board.westQf;

  if (!qfHasTeams(eastQf)) {
    const seeds = projectConferenceSeeds(eastGroups);
    if (seeds) eastQf = projectedQfMatches("east-qf", seeds);
  }
  if (!qfHasTeams(westQf)) {
    const seeds = projectConferenceSeeds(westGroups);
    if (seeds) westQf = projectedQfMatches("west-qf", seeds);
  }

  return {
    ...board,
    eastQf,
    westQf,
  };
}
