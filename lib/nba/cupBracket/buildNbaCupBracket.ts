/**
 * IST ノックアウト試合 +（任意）グループ順位から Cup ブラケットを組む。
 * 公開 API は Firestore スナップショットのみ。ここは ingest 用。
 */
import { NBA_TEAM_NAME_BY_ID } from "@/lib/nba-team-names";
import {
  resolveGameScore,
  resolveGameStartAt,
  resolveGameStatus,
} from "../../../packages/shared/src/gameRow";
import type { NbaCupStandingsBoard } from "@/lib/nba/cupStandings/nbaCupStandingsTypes";
import {
  projectConferenceSeeds,
  projectedQfMatches,
} from "./projectCupBracketFromStandings";
import {
  EMPTY_NBA_CUP_BRACKET,
  NBA_CUP_KO_STAGE,
  cupBracketHasContent,
  emptyCupMatch,
  emptyNbaCupBracketBoard,
  type NbaCupBracketBoard,
  type NbaCupBracketMatch,
  type NbaCupBracketMatchStatus,
  type NbaCupBracketRoundId,
  type NbaCupBracketSide,
} from "./nbaCupBracketTypes";

export { cupBracketHasContent, projectConferenceSeeds };

type RawGame = Record<string, unknown> & { id?: string };

const STAGE_TO_ROUND = new Map<string, NbaCupBracketRoundId>([
  [NBA_CUP_KO_STAGE.eastQf.toLowerCase(), "east-qf"],
  [NBA_CUP_KO_STAGE.westQf.toLowerCase(), "west-qf"],
  [NBA_CUP_KO_STAGE.eastSf.toLowerCase(), "east-sf"],
  [NBA_CUP_KO_STAGE.westSf.toLowerCase(), "west-sf"],
  [NBA_CUP_KO_STAGE.championship.toLowerCase(), "championship"],
]);

const ROUND_LABEL: Record<NbaCupBracketRoundId, string> = {
  "east-qf": "EAST · QF",
  "west-qf": "WEST · QF",
  "east-sf": "EAST · SF",
  "west-sf": "WEST · SF",
  championship: "CHAMPIONSHIP",
};

function teamIdOf(raw: RawGame, side: "home" | "away"): string {
  if (side === "home") {
    return String(
      raw.homeTeamId ??
        (raw.home as { teamId?: unknown } | undefined)?.teamId ??
        ""
    ).trim();
  }
  return String(
    raw.awayTeamId ??
      (raw.away as { teamId?: unknown } | undefined)?.teamId ??
      ""
  ).trim();
}

function teamNameOf(raw: RawGame, side: "home" | "away", teamId: string): string {
  const nested = raw[side] as { name?: unknown; fullName?: unknown } | undefined;
  const flat =
    side === "home"
      ? (raw.homeTeamName as unknown)
      : (raw.awayTeamName as unknown);
  const fromDoc = String(flat ?? nested?.name ?? nested?.fullName ?? "").trim();
  if (fromDoc) return fromDoc;
  return NBA_TEAM_NAME_BY_ID[teamId] ?? teamId;
}

function parseRound(istStage: unknown): NbaCupBracketRoundId | null {
  const key = String(istStage ?? "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  return STAGE_TO_ROUND.get(key) ?? null;
}

function startAtMsOf(raw: RawGame): number | null {
  const flat = Number(raw.startAtMs);
  if (Number.isFinite(flat) && flat > 0) return flat;
  const d = resolveGameStartAt(raw);
  return d ? d.getTime() : null;
}

function statusOf(raw: RawGame): NbaCupBracketMatchStatus {
  const s = resolveGameStatus(raw);
  if (s === "final") return "final";
  if (s === "live") return "live";
  return "scheduled";
}

function sideFrom(
  teamId: string | null,
  teamName: string | null,
  seed: number | null,
  score: number | null
): NbaCupBracketSide {
  return {
    teamId: teamId || null,
    teamName: teamName || null,
    seed,
    score,
  };
}

function matchFromGame(
  raw: RawGame,
  round: NbaCupBracketRoundId,
  slot: number
): NbaCupBracketMatch {
  const homeId = teamIdOf(raw, "home");
  const awayId = teamIdOf(raw, "away");
  const score = resolveGameScore(raw);
  const status = statusOf(raw);
  let winnerTeamId: string | null = null;
  if (status === "final" && score) {
    if (score.home > score.away) winnerTeamId = homeId || null;
    else if (score.away > score.home) winnerTeamId = awayId || null;
  }
  const showScore = status === "final" || status === "live";
  return {
    id: `${round}-${slot}`,
    round,
    label: ROUND_LABEL[round],
    slot,
    home: sideFrom(
      homeId || null,
      homeId ? teamNameOf(raw, "home", homeId) : null,
      null,
      showScore ? (score?.home ?? null) : null
    ),
    away: sideFrom(
      awayId || null,
      awayId ? teamNameOf(raw, "away", awayId) : null,
      null,
      showScore ? (score?.away ?? null) : null
    ),
    gameId: String(raw.id ?? raw.bdlGameId ?? "").trim() || null,
    status,
    startAtMs: startAtMsOf(raw),
    winnerTeamId,
  };
}

function hasTeams(m: NbaCupBracketMatch): boolean {
  return Boolean(m.home.teamId && m.away.teamId);
}

function winnerSide(m: NbaCupBracketMatch): NbaCupBracketSide | null {
  if (!m.winnerTeamId) return null;
  if (m.home.teamId === m.winnerTeamId) {
    return sideFrom(m.home.teamId, m.home.teamName, m.home.seed, null);
  }
  if (m.away.teamId === m.winnerTeamId) {
    return sideFrom(m.away.teamId, m.away.teamName, m.away.seed, null);
  }
  return null;
}

function fillFromWinners(
  base: NbaCupBracketMatch,
  a: NbaCupBracketSide | null,
  b: NbaCupBracketSide | null
): NbaCupBracketMatch {
  if (base.gameId || hasTeams(base)) return base;
  if (!a?.teamId || !b?.teamId) return base;
  return {
    ...base,
    home: a,
    away: b,
    status: "projected",
  };
}

function collectGamesByRound(
  games: ReadonlyArray<RawGame>
): Map<NbaCupBracketRoundId, RawGame[]> {
  const map = new Map<NbaCupBracketRoundId, RawGame[]>();
  for (const raw of games) {
    const round = parseRound(raw.istStage ?? raw.ist_stage);
    if (!round) continue;
    const list = map.get(round) ?? [];
    list.push(raw);
    map.set(round, list);
  }
  for (const [, list] of map) {
    list.sort((a, b) => (startAtMsOf(a) ?? 0) - (startAtMsOf(b) ?? 0));
  }
  return map;
}

function matchesFromGames(
  round: NbaCupBracketRoundId,
  games: RawGame[],
  slots: number
): NbaCupBracketMatch[] {
  const out: NbaCupBracketMatch[] = [];
  for (let i = 0; i < slots; i++) {
    const g = games[i];
    out.push(
      g
        ? matchFromGame(g, round, i)
        : emptyCupMatch(round, ROUND_LABEL[round], i)
    );
  }
  return out;
}

/**
 * ノックアウト試合を優先。無い枠はグループ順位から QF を投影し、
 * 勝ち上がりが分かれば SF / Championship も埋める。
 */
export function buildNbaCupBracket(
  games: ReadonlyArray<RawGame>,
  standings?: NbaCupStandingsBoard | null
): NbaCupBracketBoard {
  const byRound = collectGamesByRound(games);
  const board = emptyNbaCupBracketBoard();

  board.eastQf = matchesFromGames("east-qf", byRound.get("east-qf") ?? [], 2);
  board.westQf = matchesFromGames("west-qf", byRound.get("west-qf") ?? [], 2);
  board.eastSf = matchesFromGames(
    "east-sf",
    byRound.get("east-sf") ?? [],
    1
  )[0]!;
  board.westSf = matchesFromGames(
    "west-sf",
    byRound.get("west-sf") ?? [],
    1
  )[0]!;
  board.championship = matchesFromGames(
    "championship",
    byRound.get("championship") ?? [],
    1
  )[0]!;

  if (standings) {
    const eastGroups = standings.groups.filter((g) => g.id.startsWith("east-"));
    const westGroups = standings.groups.filter((g) => g.id.startsWith("west-"));
    if (!board.eastQf.some(hasTeams)) {
      const seeds = projectConferenceSeeds(eastGroups);
      if (seeds) board.eastQf = projectedQfMatches("east-qf", seeds);
    }
    if (!board.westQf.some(hasTeams)) {
      const seeds = projectConferenceSeeds(westGroups);
      if (seeds) board.westQf = projectedQfMatches("west-qf", seeds);
    }
  }

  board.eastSf = fillFromWinners(
    board.eastSf,
    winnerSide(board.eastQf[0]!),
    winnerSide(board.eastQf[1]!)
  );
  board.westSf = fillFromWinners(
    board.westSf,
    winnerSide(board.westQf[0]!),
    winnerSide(board.westQf[1]!)
  );
  board.championship = fillFromWinners(
    board.championship,
    winnerSide(board.eastSf),
    winnerSide(board.westSf)
  );

  const any =
    [...board.eastQf, ...board.westQf, board.eastSf, board.westSf, board.championship].some(
      (m) => m.home.teamId || m.away.teamId || m.gameId
    );
  return any ? board : EMPTY_NBA_CUP_BRACKET;
}
