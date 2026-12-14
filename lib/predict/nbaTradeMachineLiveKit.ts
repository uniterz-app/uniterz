/**
 * トレードマシン — 公開 API の噂選手を一覧用に解決する。
 * trade 案は作らない。BDL ライブ禁止（trade-buzz + team-detail のみ）。
 */
import { NBA_TEAM_NAME_BY_ID, getNbaTeamNicknameById } from "@/lib/nba-team-names";
import { NBA_EAST_TEAM_IDS } from "@/lib/nba/nbaConferenceTeams";
import type { NbaTeamDetailApiPayload } from "@/lib/nba/teamDetail/loadTeamDetailBundle";
import type { NbaTradeBuzzItem } from "@/lib/predict/nbaTradeBuzz";
import type {
  NbaTeamPayroll,
  NbaTeamPayrollLine,
} from "@/lib/predict/nbaTeamDetailPreviewMocks";
import type { NbaRosterPlayer } from "@/lib/predict/nbaRoster";
import { getNbaTeamDraftCapital } from "@/lib/nba/draftPicks/nbaDraftCapitalData";
import { TEAM_SHORT } from "@/lib/team-short";
import type {
  NbaTradeMachineCapLinesMock,
  NbaTradeMachineDraftPickMock,
  NbaTradeMachinePlayerMock,
  NbaTradeMachineTeamMock,
} from "@/lib/predict/nbaTradeMachinePreviewMocks";

const ABBR_TO_TEAM_ID: Record<string, string> = (() => {
  const m: Record<string, string> = {};
  for (const [teamId, abbr] of Object.entries(TEAM_SHORT)) {
    if (!teamId.startsWith("nba-")) continue;
    m[abbr.toUpperCase()] = teamId;
  }
  return m;
})();

export function nbaTradeMachineTeamIdFromAbbr(
  abbr: string | null | undefined
): string | null {
  if (!abbr) return null;
  return ABBR_TO_TEAM_ID[abbr.trim().toUpperCase()] ?? null;
}

function normName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function confOf(teamId: string): "east" | "west" {
  return (NBA_EAST_TEAM_IDS as readonly string[]).includes(teamId)
    ? "east"
    : "west";
}

function yearsFromPayroll(
  playerId: string,
  payroll: NbaTeamPayroll | null
): number {
  if (!payroll) return 1;
  const inNow = (payroll.lines ?? []).some((l) => l.playerId === playerId);
  if (!inNow) return 1;
  let n = 1;
  for (const fy of payroll.futureYears ?? []) {
    if ((fy.lines ?? []).some((l) => l.playerId === playerId)) n += 1;
  }
  return n;
}

function yearHitsFromPayroll(
  playerId: string,
  payroll: NbaTeamPayroll | null,
  nowCap: number
): readonly [number, number, number] {
  const futures = payroll?.futureYears ?? [];
  const hitAt = (i: number): number => {
    const fy = futures[i];
    if (!fy) return 0;
    const line = (fy.lines ?? []).find((l) => l.playerId === playerId);
    return line?.capHit ?? line?.salary ?? 0;
  };
  return [nowCap, hitAt(0), hitAt(1)];
}

export function findTradeMachineRosterPlayer(
  players: readonly NbaRosterPlayer[],
  queryName: string
): NbaRosterPlayer | null {
  const q = normName(queryName);
  if (!q) return null;
  let best: NbaRosterPlayer | null = null;
  let bestScore = 0;
  for (const pl of players) {
    const full = normName(`${pl.firstName} ${pl.lastName}`);
    const last = normName(pl.lastName);
    let score = 0;
    if (full === q) score = 100;
    else if (full.includes(q) || q.includes(full)) score = 80;
    else if (last && (q.endsWith(last) || last === q)) score = 60;
    if (score > bestScore) {
      bestScore = score;
      best = pl;
    }
  }
  return bestScore >= 60 ? best : null;
}

function payLineFor(
  playerId: string,
  payroll: NbaTeamPayroll | null
): NbaTeamPayrollLine | null {
  if (!payroll) return null;
  return (payroll.lines ?? []).find((l) => l.playerId === playerId) ?? null;
}

/** 保有している指名権だけ。放出済み・没収は出さない */
function draftPicksFromCapital(teamId: string): NbaTradeMachineDraftPickMock[] {
  const capital = getNbaTeamDraftCapital(teamId);
  const picks: NbaTradeMachineDraftPickMock[] = [];
  for (const year of capital.years) {
    for (const pick of [...year.firstRound, ...year.secondRound]) {
      if (pick.kind === "outgoing" || pick.kind === "forfeited" || pick.isOutgoing) {
        continue;
      }
      const who = pick.shortLabelJa ?? (pick.kind === "own" ? "自前" : "");
      const roundLabel = pick.round === 1 ? "1巡" : "2巡";
      const prot = pick.protectionTag ? ` ${pick.protectionTag}` : "";
      picks.push({
        pickId: pick.id,
        year: pick.year,
        round: pick.round,
        label: `${pick.year} ${roundLabel} ${who}${prot}`.replace(/\s+/g, " ").trim(),
      });
    }
  }
  return picks;
}

/** team-detail → トレードマシン用チーム（ロスター／年俸／指名権） */
export function mapTeamDetailToTradeMachineTeam(
  detail: NbaTeamDetailApiPayload
): NbaTradeMachineTeamMock | null {
  const teamId = detail.teamId;
  if (!teamId || !NBA_TEAM_NAME_BY_ID[teamId]) return null;
  const roster = detail.rosterBlock?.players ?? [];
  const payroll = detail.payroll;
  const players: NbaTradeMachinePlayerMock[] = roster.map((pl) => {
    const playerId = String(pl.id);
    const line = payLineFor(playerId, payroll);
    const capHit = line?.capHit ?? line?.salary ?? 0;
    const years = yearsFromPayroll(playerId, payroll);
    const jerseyRaw = pl.jerseyNumber?.trim() ?? "";
    return {
      playerId,
      firstName: pl.firstName,
      lastName: pl.lastName,
      position: pl.position || "—",
      jerseyNumber: jerseyRaw.replace(/^#/, ""),
      capHit,
      yearsRemaining: years,
      yearHits: yearHitsFromPayroll(playerId, payroll, capHit),
      gp: Number.isFinite(pl.gp) ? Math.max(0, Math.round(pl.gp)) : 0,
      ppg: Number.isFinite(pl.ppg) ? Math.max(0, pl.ppg) : 0,
    };
  });
  players.sort((a, b) => b.capHit - a.capHit);
  return {
    teamId,
    abbr: (TEAM_SHORT[teamId] ?? teamId.replace(/^nba-/, "")).toUpperCase(),
    nickname: getNbaTeamNicknameById(teamId),
    fullName: NBA_TEAM_NAME_BY_ID[teamId] ?? teamId,
    conference: confOf(teamId),
    totalSalary:
      payroll?.totalSalary ?? players.reduce((s, p) => s + p.capHit, 0),
    apronStatus: payroll?.apronStatus ?? "over_cap",
    players,
    draftPicks: draftPicksFromCapital(teamId),
  };
}

export function capFromTeamPayroll(
  payroll: NbaTeamPayroll | null,
  seasonKey: string
): NbaTradeMachineCapLinesMock | null {
  if (!payroll) return null;
  if (
    !(payroll.salaryCap > 0) ||
    !(payroll.taxLine > 0) ||
    !(payroll.firstApron! > 0) ||
    !(payroll.secondApron! > 0)
  ) {
    return null;
  }
  return {
    seasonKey,
    salaryCap: payroll.salaryCap,
    taxLine: payroll.taxLine,
    firstApron: payroll.firstApron!,
    secondApron: payroll.secondApron!,
  };
}

/** Buzz 1 行から選手名を切り出す（「A / B」は分割。チーム買い手行は捨てる） */
export function splitTradeBuzzPlayerNames(raw: string): string[] {
  const t = raw.trim();
  if (!t) return [];
  if (/\(buyers?\)/i.test(t)) return [];
  if (/backup\s*c/i.test(t)) return [];
  return t
    .split(/\s*\/\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && !/\b(buyers?|ほか)\b/i.test(s));
}

export type NbaTradeMachineBuzzPlayerRow = {
  buzzId: string;
  rank: number;
  confidence: NbaTradeBuzzItem["confidence"];
  teamId: string;
  teamAbbr: string;
  playerId: string | null;
  displayName: string;
  position: string | null;
  capHit: number | null;
  gp: number | null;
  ppg: number | null;
  headlineJa: string;
};

export { tradeMachinePlayerBoardName as tradeMachineBuzzBoardName } from "@/lib/predict/nbaTradeMachinePreviewMocks";

/**
 * trade-buzz の未確定噂だけを選手行にする。
 * official（成立済み）は除外。ロスターに居るものだけ playerId / 年俸を付ける。
 */
export function buildTradeMachineBuzzPlayerRows(params: {
  items: readonly NbaTradeBuzzItem[];
  detailsByTeamId: Readonly<Record<string, NbaTeamDetailApiPayload>>;
  /** 多すぎないよう上限 */
  limit?: number;
}): NbaTradeMachineBuzzPlayerRow[] {
  const limit = params.limit ?? 24;
  const rows: NbaTradeMachineBuzzPlayerRow[] = [];
  const seen = new Set<string>();

  const sorted = [...params.items].sort((a, b) => a.rank - b.rank);
  for (const item of sorted) {
    if (item.confidence === "official") continue;
    const teamId = nbaTradeMachineTeamIdFromAbbr(item.fromTeamAbbr);
    if (!teamId) continue;
    const names = splitTradeBuzzPlayerNames(item.playerName);
    if (names.length === 0) continue;
    const detail = params.detailsByTeamId[teamId];
    const roster = detail?.rosterBlock?.players ?? [];
    const payroll = detail?.payroll ?? null;
    const abbr = (
      TEAM_SHORT[teamId] ??
      item.fromTeamAbbr ??
      ""
    ).toUpperCase();

    for (const name of names) {
      const hit = findTradeMachineRosterPlayer(roster, name);
      const playerId = hit ? String(hit.id) : null;
      const dedupe = playerId
        ? `id:${playerId}`
        : `name:${teamId}:${normName(name)}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);

      const line = playerId ? payLineFor(playerId, payroll) : null;
      rows.push({
        buzzId: item.id,
        rank: item.rank,
        confidence: item.confidence,
        teamId,
        teamAbbr: abbr,
        playerId,
        displayName: hit
          ? `${hit.firstName} ${hit.lastName}`.trim()
          : name,
        position: hit?.position ?? null,
        capHit: line?.capHit ?? line?.salary ?? null,
        gp: hit && Number.isFinite(hit.gp) ? Math.max(0, Math.round(hit.gp)) : null,
        ppg: hit && Number.isFinite(hit.ppg) ? Math.max(0, hit.ppg) : null,
        headlineJa: item.headlineJa,
      });
      if (rows.length >= limit) return rows;
    }
  }
  return rows;
}

/** Buzz 行の所属チーム ID（重複なし・rank 順） */
export function teamIdsForBuzzPlayerRows(
  rows: readonly NbaTradeMachineBuzzPlayerRow[]
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.teamId)) continue;
    seen.add(row.teamId);
    out.push(row.teamId);
  }
  return out;
}
