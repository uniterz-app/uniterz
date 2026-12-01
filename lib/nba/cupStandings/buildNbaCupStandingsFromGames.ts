/**
 * IST グループ試合から Cup 順位表 + 総当たりマトリクスを組む（BDL ライブ禁止）。
 */
import { NBA_TEAM_NAME_BY_ID } from "@/lib/nba-team-names";
import {
  resolveGameScore,
  resolveGameStartAt,
  resolveGameStatus,
} from "../../../packages/shared/src/gameRow";
import { TIMEZONE_JST, getZonedYMD } from "@/lib/time/zonedTime";
import {
  EMPTY_CUP_MATRIX,
  EMPTY_NBA_CUP_STANDINGS,
  NBA_CUP_GROUP_DEFS,
  type NbaCupGroupBoard,
  type NbaCupGroupId,
  type NbaCupGroupMatrix,
  type NbaCupMatrixCell,
  type NbaCupStandingsBoard,
  type NbaCupStandingsRow,
} from "./nbaCupStandingsTypes";

type RawGame = Record<string, unknown> & { id?: string };

type Acc = {
  teamId: string;
  teamName: string;
  wins: number;
  losses: number;
  pts: number;
  oppPts: number;
};

type PairGame = {
  gameId: string;
  startAtMs: number | null;
  dateLabel: string | null;
  status: "scheduled" | "live" | "final";
  /** teamId → その試合での得点（final のみ） */
  scoreByTeam: Record<string, number> | null;
};

const STAGE_TO_GROUP = new Map(
  NBA_CUP_GROUP_DEFS.map((g) => [g.istStage.toLowerCase(), g.id] as const)
);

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

function parseGroupId(istStage: unknown): NbaCupGroupId | null {
  const key = String(istStage ?? "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  return STAGE_TO_GROUP.get(key) ?? null;
}

function startAtMsOf(raw: RawGame): number | null {
  const flat = Number(raw.startAtMs);
  if (Number.isFinite(flat) && flat > 0) return flat;
  const d = resolveGameStartAt(raw);
  return d ? d.getTime() : null;
}

/** 試合カード・試合ログと同じく日本時間の M/D（深夜開始は翌日） */
function dateLabelJst(ms: number | null): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  const { month, day } = getZonedYMD(new Date(ms), TIMEZONE_JST);
  return `${month}/${day}`;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function ensureAcc(
  map: Map<string, Acc>,
  teamId: string,
  teamName: string
): Acc {
  const hit = map.get(teamId);
  if (hit) {
    if (teamName && hit.teamName === teamId) hit.teamName = teamName;
    return hit;
  }
  const row: Acc = {
    teamId,
    teamName: teamName || teamId,
    wins: 0,
    losses: 0,
    pts: 0,
    oppPts: 0,
  };
  map.set(teamId, row);
  return row;
}

/** 直接対戦の勝者を上位に（同成績時。試合なし / 未確定は 0） */
function h2hCompare(
  aId: string,
  bId: string,
  pairs: Map<string, PairGame>
): number {
  const g = pairs.get(pairKey(aId, bId));
  if (!g || g.status !== "final" || !g.scoreByTeam) return 0;
  const sa = g.scoreByTeam[aId];
  const sb = g.scoreByTeam[bId];
  if (sa == null || sb == null || sa === sb) return 0;
  return sa > sb ? -1 : 1;
}

/**
 * NBA Cup グループ内順位:
 * 勝率（W–L）→ 直接対決 → 得失点差 → 得点 → 名前。
 */
function sortRows(
  rows: Acc[],
  pairs: Map<string, PairGame>
): NbaCupStandingsRow[] {
  const sorted = [...rows].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (a.losses !== b.losses) return a.losses - b.losses;
    const h2h = h2hCompare(a.teamId, b.teamId, pairs);
    if (h2h !== 0) return h2h;
    const dA = a.pts - a.oppPts;
    const dB = b.pts - b.oppPts;
    if (dB !== dA) return dB - dA;
    if (b.pts !== a.pts) return b.pts - a.pts;
    return a.teamName.localeCompare(b.teamName);
  });
  const leader = sorted[0];
  const leaderGbBase = leader ? leader.wins - leader.losses : 0;
  return sorted.map((r, i) => {
    const played = r.wins + r.losses;
    const winPct = played > 0 ? r.wins / played : 0;
    const diff = r.pts - r.oppPts;
    const gb =
      leader && i > 0
        ? Math.max(0, (leaderGbBase - (r.wins - r.losses)) / 2)
        : 0;
    return {
      teamId: r.teamId,
      teamName: r.teamName,
      rank: i + 1,
      wins: r.wins,
      losses: r.losses,
      winPct,
      diff,
      gb,
      pts: r.pts,
      oppPts: r.oppPts,
    };
  });
}

function buildMatrix(
  ordered: NbaCupStandingsRow[],
  pairs: Map<string, PairGame>
): NbaCupGroupMatrix {
  if (ordered.length === 0) return EMPTY_CUP_MATRIX;
  const teams = ordered.map((r) => ({
    teamId: r.teamId,
    teamName: r.teamName,
  }));
  const n = teams.length;
  const cells: NbaCupMatrixCell[][] = [];
  for (let i = 0; i < n; i++) {
    const row: NbaCupMatrixCell[] = [];
    for (let j = 0; j < n; j++) {
      if (i === j) {
        row.push({
          kind: "self",
          result: null,
          pts: null,
          oppPts: null,
          dateLabel: null,
          gameId: null,
          opponentId: null,
        });
        continue;
      }
      const a = teams[i]!.teamId;
      const b = teams[j]!.teamId;
      const g = pairs.get(pairKey(a, b));
      if (!g) {
        row.push({
          kind: "empty",
          result: null,
          pts: null,
          oppPts: null,
          dateLabel: null,
          gameId: null,
          opponentId: b,
        });
        continue;
      }
      if (g.status === "final" && g.scoreByTeam) {
        const my = g.scoreByTeam[a];
        const opp = g.scoreByTeam[b];
        let result: "W" | "L" | null = null;
        if (my != null && opp != null) {
          if (my > opp) result = "W";
          else if (my < opp) result = "L";
        }
        row.push({
          kind: "final",
          result,
          pts: my ?? null,
          oppPts: opp ?? null,
          dateLabel: g.dateLabel,
          gameId: g.gameId,
          opponentId: b,
        });
        continue;
      }
      row.push({
        kind: "scheduled",
        result: null,
        pts: null,
        oppPts: null,
        dateLabel: g.dateLabel,
        gameId: g.gameId,
        opponentId: b,
      });
    }
    cells.push(row);
  }
  return { teams, cells };
}

/** `istStage` があるグループステージ試合だけ集計（ノックアウトは除外） */
export function buildNbaCupStandingsFromGames(
  games: ReadonlyArray<RawGame>
): NbaCupStandingsBoard {
  const byGroup = new Map<NbaCupGroupId, Map<string, Acc>>();
  const pairsByGroup = new Map<NbaCupGroupId, Map<string, PairGame>>();
  for (const def of NBA_CUP_GROUP_DEFS) {
    byGroup.set(def.id, new Map());
    pairsByGroup.set(def.id, new Map());
  }

  for (const raw of games) {
    const groupId = parseGroupId(raw.istStage ?? raw.ist_stage);
    if (!groupId) continue;
    const bucket = byGroup.get(groupId);
    const pairs = pairsByGroup.get(groupId);
    if (!bucket || !pairs) continue;

    const homeId = teamIdOf(raw, "home");
    const awayId = teamIdOf(raw, "away");
    if (!homeId || !awayId) continue;

    ensureAcc(bucket, homeId, teamNameOf(raw, "home", homeId));
    ensureAcc(bucket, awayId, teamNameOf(raw, "away", awayId));

    const status = resolveGameStatus(raw);
    const startAtMs = startAtMsOf(raw);
    const key = pairKey(homeId, awayId);
    const prev = pairs.get(key);
    // 同じ対戦が複数ある場合は新しい方（開始が遅い）を採用
    if (!prev || (startAtMs ?? 0) >= (prev.startAtMs ?? 0)) {
      const score =
        status === "final" ? resolveGameScore(raw) : null;
      pairs.set(key, {
        gameId: String(raw.id ?? raw.bdlGameId ?? "").trim() || key,
        startAtMs,
        dateLabel: dateLabelJst(startAtMs),
        status,
        scoreByTeam: score
          ? { [homeId]: score.home, [awayId]: score.away }
          : null,
      });
    }

    if (status !== "final") continue;
    const score = resolveGameScore(raw);
    if (!score) continue;

    const home = bucket.get(homeId)!;
    const away = bucket.get(awayId)!;
    home.pts += score.home;
    home.oppPts += score.away;
    away.pts += score.away;
    away.oppPts += score.home;
    if (score.home > score.away) {
      home.wins += 1;
      away.losses += 1;
    } else if (score.away > score.home) {
      away.wins += 1;
      home.losses += 1;
    }
  }

  const groups: NbaCupGroupBoard[] = NBA_CUP_GROUP_DEFS.map((def) => {
    const map = byGroup.get(def.id) ?? new Map();
    const pairs = pairsByGroup.get(def.id) ?? new Map();
    const rows = sortRows([...map.values()], pairs);
    const matrix = buildMatrix(rows, pairs);
    return {
      id: def.id,
      label: def.label,
      istStage: def.istStage,
      rows,
      matrix,
    };
  });

  const anyRows = groups.some((g) => g.rows.length > 0);
  return anyRows ? { groups } : EMPTY_NBA_CUP_STANDINGS;
}

export function formatCupDiff(diff: number): string {
  if (!Number.isFinite(diff) || diff === 0) return "0";
  return diff > 0 ? `+${diff}` : String(diff);
}

export function formatCupGb(gb: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return "—";
  return Number.isInteger(gb) ? String(gb) : gb.toFixed(1);
}
