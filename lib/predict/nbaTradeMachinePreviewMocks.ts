/**
 * トレードマシン — チーム形と年俸判定。
 * 実ロスターは公開 API、指名権はコード内の保有表。年俸マッチは 2023 CBA §6(j)。
 */
import { NBA_TEAM_NAME_BY_ID, getNbaTeamNicknameById } from "@/lib/nba-team-names";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "@/lib/nba/nbaConferenceTeams";
import { nbaSalaryCapLinesForSeason } from "@/lib/nba/teamPayroll/mapBdlToTeamPayroll";
import type { NbaApronStatus } from "@/lib/predict/nbaTeamDetailPreviewMocks";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { TEAM_SHORT } from "@/lib/team-short";
import { formatSalaryUsd } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import type { NbaTradeMachineHardCap } from "@/lib/predict/nbaTradeMachineLedger";
import {
  tradeMachineAbsorbIncoming,
  tradeMachineCashLimit,
  tradeMachineCashRemaining,
  tradeMachineCanUseExistingTpe,
  tradeMachineHardCapLine,
} from "@/lib/predict/nbaTradeMachineRules";
import {
  tradeMachineFrontOfficeActiveRemoved,
  tradeMachineFrontOfficeDeadThisSeason,
  type NbaTradeMachineFrontOfficeAction,
} from "@/lib/predict/nbaTradeMachineFrontOffice";

export type NbaTradeMachinePlayerMock = {
  playerId: string;
  firstName: string;
  lastName: string;
  position: string;
  /** 背番号（無いときは空） */
  jerseyNumber: string;
  /** 今季 cap hit（USD） */
  capHit: number;
  yearsRemaining: number;
  /** 今季・来季・再来季の cap hit（無い年は 0） */
  yearHits: readonly [number, number, number];
  /** 今季出場試合数（ロスター。無いときは 0） */
  gp: number;
  /** 今季平均得点（ロスター。無いときは 0） */
  ppg: number;
};

/** ボード／一覧用。例: `42G · 26.1 PPG` */
export function tradeMachinePlayerSeasonStatLabel(
  player: Pick<NbaTradeMachinePlayerMock, "gp" | "ppg">
): string | null {
  const gp = Math.max(0, Math.round(player.gp));
  const ppg = Number.isFinite(player.ppg) ? player.ppg : 0;
  if (gp <= 0 && !(ppg > 0)) return null;
  const parts: string[] = [];
  if (gp > 0) parts.push(`${gp}G`);
  if (ppg > 0) {
    const n = Math.round(ppg * 10) / 10;
    parts.push(`${Number.isInteger(n) ? String(n) : n.toFixed(1)} PPG`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export type NbaTradeMachineDraftPickMock = {
  pickId: string;
  label: string;
  /** 指名年（例 2027） */
  year: number;
  /** 1 = 1巡、2 = 2巡 */
  round: 1 | 2;
};

export type NbaTradeMachineTeamMock = {
  teamId: string;
  abbr: string;
  nickname: string;
  fullName: string;
  conference: "east" | "west";
  /** 取引前の総年俸（Active + Dead 相当） */
  totalSalary: number;
  apronStatus: NbaApronStatus;
  players: readonly NbaTradeMachinePlayerMock[];
  /** 密度確認用。無いチームは空 */
  draftPicks: readonly NbaTradeMachineDraftPickMock[];
};

export type NbaTradeMachineCapLinesMock = {
  seasonKey: string;
  salaryCap: number;
  taxLine: number;
  firstApron: number;
  secondApron: number;
};

/** 下端バーの結論 */
export type NbaTradeMachineVerdictKind =
  | "empty"
  | "need_partner"
  | "pass"
  | "fail_apron"
  | "fail_stepien"
  | "fail_match"
  | "fail_cash"
  | "fail_sign_and_trade";

export type NbaTradeMachineVerdictMock = {
  kind: NbaTradeMachineVerdictKind;
  title: string;
  detail: string;
};

function abbrOf(teamId: string): string {
  return (TEAM_SHORT[teamId] ?? teamId.replace(/^nba-/, "")).toUpperCase();
}

function confOf(teamId: string): "east" | "west" {
  return (NBA_EAST_TEAM_IDS as readonly string[]).includes(teamId)
    ? "east"
    : "west";
}

function p(
  playerId: string,
  firstName: string,
  lastName: string,
  position: string,
  capHit: number,
  yearsRemaining: number,
  y1 = 0,
  y2 = 0,
  gp = 0,
  ppg = 0
): NbaTradeMachinePlayerMock {
  return {
    playerId,
    firstName,
    lastName,
    position,
    jerseyNumber: "",
    capHit,
    yearsRemaining,
    yearHits: [capHit, y1, y2],
    gp,
    ppg,
  };
}

/** 詳細モック。噂シード用に NOP / PHX も実名。他チームは薄いスタブ。 */
const DETAILED: Record<string, Omit<NbaTradeMachineTeamMock, "teamId" | "abbr" | "nickname" | "fullName" | "conference">> = {
  "nba-lakers": {
    totalSalary: 198_400_000,
    apronStatus: "tax_payer",
    draftPicks: [
      { pickId: "lal-2027-1st", label: "2027 1st", year: 2027, round: 1 },
      { pickId: "lal-2028-1st", label: "2028 1st", year: 2028, round: 1 },
      { pickId: "lal-2029-2nd", label: "2029 2nd", year: 2029, round: 2 },
    ],
    players: [
      p("tm-lal-1", "LeBron", "James", "F", 52_600_000, 2, 52_600_000, 0),
      p("tm-lal-2", "Anthony", "Davis", "F-C", 43_200_000, 3, 45_400_000, 48_600_000),
      p("tm-lal-3", "Austin", "Reaves", "G", 13_900_000, 4, 14_900_000, 15_900_000),
      p("tm-lal-4", "D'Angelo", "Russell", "G", 18_700_000, 2, 18_700_000, 0),
      p("tm-lal-5", "Rui", "Hachimura", "F", 17_000_000, 3, 18_300_000, 19_600_000),
      p("tm-lal-6", "Jarred", "Vanderbilt", "F", 10_700_000, 2, 11_600_000, 0),
      p("tm-lal-7", "Gabe", "Vincent", "G", 11_000_000, 2, 11_000_000, 0),
      p("tm-lal-8", "Max", "Christie", "G", 4_300_000, 2, 4_500_000, 0),
      p("tm-lal-9", "Jaxson", "Hayes", "C", 2_500_000, 1, 0, 0),
      p("tm-lal-10", "Cam", "Reddish", "F", 2_300_000, 1, 0, 0),
    ],
  },
  "nba-celtics": {
    totalSalary: 206_800_000,
    apronStatus: "first_apron",
    draftPicks: [
      { pickId: "bos-2027-1st", label: "2027 1st", year: 2027, round: 1 },
      { pickId: "bos-2028-2nd", label: "2028 2nd", year: 2028, round: 2 },
    ],
    players: [
      p("tm-bos-1", "Jayson", "Tatum", "F", 34_800_000, 4, 37_600_000, 40_600_000),
      p("tm-bos-2", "Jaylen", "Brown", "G-F", 49_200_000, 4, 53_100_000, 57_300_000),
      p("tm-bos-3", "Kristaps", "Porziņģis", "F-C", 30_000_000, 3, 30_000_000, 30_000_000),
      p("tm-bos-4", "Derrick", "White", "G", 28_100_000, 3, 29_500_000, 30_900_000),
      p("tm-bos-5", "Jrue", "Holiday", "G", 32_400_000, 3, 34_000_000, 35_700_000),
      p("tm-bos-6", "Al", "Horford", "C", 9_500_000, 1, 0, 0),
      p("tm-bos-7", "Payton", "Pritchard", "G", 6_700_000, 2, 7_200_000, 0),
      p("tm-bos-8", "Sam", "Hauser", "F", 2_100_000, 1, 0, 0),
      p("tm-bos-9", "Luke", "Kornet", "C", 2_300_000, 1, 0, 0),
      p("tm-bos-10", "Neemias", "Queta", "C", 2_200_000, 2, 2_400_000, 0),
    ],
  },
  "nba-nuggets": {
    totalSalary: 191_200_000,
    apronStatus: "tax_payer",
    draftPicks: [
      { pickId: "den-2027-1st", label: "2027 1st", year: 2027, round: 1 },
      { pickId: "den-2028-2nd", label: "2028 2nd", year: 2028, round: 2 },
    ],
    players: [
      p("tm-den-1", "Nikola", "Jokić", "C", 51_400_000, 3, 55_500_000, 59_800_000),
      p("tm-den-2", "Jamal", "Murray", "G", 33_800_000, 3, 36_500_000, 39_400_000),
      p("tm-den-3", "Aaron", "Gordon", "F", 22_800_000, 2, 22_800_000, 0),
      p("tm-den-4", "Michael", "Porter Jr.", "F", 35_900_000, 3, 38_300_000, 40_800_000),
      p("tm-den-5", "Kentavious", "Caldwell-Pope", "G", 21_600_000, 2, 22_700_000, 0),
      p("tm-den-6", "Christian", "Braun", "G", 3_000_000, 2, 4_900_000, 0),
      p("tm-den-7", "Peyton", "Watson", "F", 2_500_000, 2, 4_000_000, 0),
      p("tm-den-8", "Julian", "Strawther", "G", 2_400_000, 3, 2_500_000, 2_600_000),
      p("tm-den-9", "Zeke", "Nnaji", "F", 8_900_000, 3, 8_900_000, 8_900_000),
      p("tm-den-10", "DeAndre", "Jordan", "C", 3_300_000, 1, 0, 0),
    ],
  },
  /** Trade Buzz 上位: Dejounte Murray の移籍話 */
  "nba-pelicans": {
    totalSalary: 172_400_000,
    apronStatus: "tax_payer",
    draftPicks: [
      { pickId: "nop-2027-1st", label: "2027 1st", year: 2027, round: 1 },
      { pickId: "nop-2028-2nd", label: "2028 2nd", year: 2028, round: 2 },
      { pickId: "nop-2029-2nd", label: "2029 2nd", year: 2029, round: 2 },
    ],
    players: [
      p("tm-nop-1", "Zion", "Williamson", "F", 36_700_000, 3, 40_000_000, 43_000_000),
      p("tm-nop-2", "Dejounte", "Murray", "G", 32_700_000, 2, 32_000_000, 0),
      p("tm-nop-3", "Brandon", "Ingram", "F", 36_000_000, 1, 0, 0),
      p("tm-nop-4", "CJ", "McCollum", "G", 30_700_000, 2, 33_300_000, 0),
      p("tm-nop-5", "Trey", "Murphy III", "F", 25_000_000, 4, 27_000_000, 29_000_000),
      p("tm-nop-6", "Herbert", "Jones", "F", 13_000_000, 3, 14_000_000, 15_000_000),
      p("tm-nop-7", "Yves", "Missi", "C", 3_100_000, 3, 3_300_000, 5_200_000),
      p("tm-nop-8", "Jordan", "Hawkins", "G", 4_500_000, 3, 4_700_000, 6_000_000),
      p("tm-nop-9", "Jose", "Alvarado", "G", 4_400_000, 2, 4_700_000, 0),
      p("tm-nop-10", "Larry", "Nance Jr.", "F", 11_200_000, 1, 0, 0),
    ],
  },
  /** Trade Buzz: Jalen Green ↔ Murray の交換話 */
  "nba-suns": {
    totalSalary: 188_600_000,
    apronStatus: "first_apron",
    draftPicks: [
      { pickId: "phx-2027-2nd", label: "2027 2nd", year: 2027, round: 2 },
      { pickId: "phx-2028-2nd", label: "2028 2nd", year: 2028, round: 2 },
      { pickId: "phx-2029-1st", label: "2029 1st", year: 2029, round: 1 },
    ],
    players: [
      p("tm-phx-1", "Devin", "Booker", "G", 53_100_000, 4, 57_300_000, 61_900_000),
      p("tm-phx-2", "Kevin", "Durant", "F", 51_200_000, 2, 54_700_000, 0),
      p("tm-phx-3", "Jalen", "Green", "G", 33_300_000, 1, 0, 0),
      p("tm-phx-4", "Bradley", "Beal", "G", 50_200_000, 2, 53_700_000, 0),
      p("tm-phx-5", "Grayson", "Allen", "G", 17_000_000, 3, 18_300_000, 19_600_000),
      p("tm-phx-6", "Royce", "O'Neale", "F", 10_000_000, 2, 10_000_000, 0),
      p("tm-phx-7", "Nick", "Richards", "C", 5_000_000, 2, 5_000_000, 0),
      p("tm-phx-8", "Ryan", "Dunn", "F", 2_700_000, 3, 2_800_000, 4_500_000),
      p("tm-phx-9", "Oso", "Ighodaro", "F", 2_000_000, 3, 2_100_000, 2_200_000),
      p("tm-phx-10", "Bol", "Bol", "C", 2_300_000, 1, 0, 0),
    ],
  },
};

const STUB_NAMES: readonly { first: string; last: string; pos: string }[] = [
  { first: "Star", last: "Guard", pos: "G" },
  { first: "Wing", last: "Forward", pos: "F" },
  { first: "Big", last: "Center", pos: "C" },
  { first: "Sixth", last: "Man", pos: "G" },
  { first: "Stretch", last: "Four", pos: "F" },
  { first: "Backup", last: "Point", pos: "G" },
  { first: "Rim", last: "Protector", pos: "C" },
  { first: "Three", last: "Specialist", pos: "G-F" },
  { first: "Defense", last: "Wing", pos: "F" },
  { first: "Two-Way", last: "Prospect", pos: "G" },
];

const STUB_CAPS = [
  38_000_000, 28_000_000, 18_000_000, 12_000_000, 9_000_000, 6_500_000,
  4_200_000, 3_100_000, 2_400_000, 2_100_000,
] as const;

function stubTeam(
  teamId: string
): Omit<
  NbaTradeMachineTeamMock,
  "teamId" | "abbr" | "nickname" | "fullName" | "conference"
> {
  const seed = teamId.length * 17;
  const totalBase = 165_000_000 + (seed % 50) * 1_000_000;
  const players = STUB_NAMES.map((n, i) => {
    const hit = STUB_CAPS[i] ?? 2_000_000;
    const yrs = i < 3 ? 3 : i < 6 ? 2 : 1;
    return p(
      `tm-stub-${teamId}-${i}`,
      n.first,
      n.last,
      n.pos,
      hit,
      yrs,
      yrs >= 2 ? hit + 1_000_000 : 0,
      yrs >= 3 ? hit + 2_000_000 : 0
    );
  });
  let apronStatus: NbaApronStatus = "over_cap";
  if (totalBase < 141_000_000) apronStatus = "under_cap";
  else if (totalBase >= 189_000_000) apronStatus = "second_apron";
  else if (totalBase >= 179_000_000) apronStatus = "first_apron";
  else if (totalBase >= 171_000_000) apronStatus = "tax_payer";
  const slug = abbrOf(teamId).toLowerCase();
  const yShift = seed % 2;
  return {
    totalSalary: totalBase,
    apronStatus,
    draftPicks: [
      {
        pickId: `${slug}-${2027 + yShift}-1st`,
        label: `${2027 + yShift} 1st`,
        year: 2027 + yShift,
        round: 1,
      },
      {
        pickId: `${slug}-${2028 + yShift}-2nd`,
        label: `${2028 + yShift} 2nd`,
        year: 2028 + yShift,
        round: 2,
      },
      // Stepien 確認用: 連続1巡も選べる（出すと fail）
      {
        pickId: `${slug}-${2028 + yShift}-1st`,
        label: `${2028 + yShift} 1st`,
        year: 2028 + yShift,
        round: 1,
      },
    ],
    players,
  };
}

function buildTeam(teamId: string): NbaTradeMachineTeamMock {
  const core = DETAILED[teamId] ?? stubTeam(teamId);
  return {
    teamId,
    abbr: abbrOf(teamId),
    nickname: getNbaTeamNicknameById(teamId),
    fullName: NBA_TEAM_NAME_BY_ID[teamId] ?? teamId,
    conference: confOf(teamId),
    ...core,
  };
}

const TEAM_CACHE = new Map<string, NbaTradeMachineTeamMock>();

/** 公開 API 由来の実ロスター／年俸。無いチームは従来モックに戻る。 */
let LIVE_TEAMS: Readonly<Record<string, NbaTradeMachineTeamMock>> | null = null;

export function setTradeMachineLiveTeams(
  teams: Readonly<Record<string, NbaTradeMachineTeamMock>> | null
): void {
  LIVE_TEAMS = teams;
}

export function getTradeMachineLiveTeams(): Readonly<
  Record<string, NbaTradeMachineTeamMock>
> | null {
  return LIVE_TEAMS;
}

export function getTradeMachineTeamMock(
  teamId: string
): NbaTradeMachineTeamMock | null {
  if (!NBA_TEAM_NAME_BY_ID[teamId]) return null;
  const live = LIVE_TEAMS?.[teamId];
  if (live) return live;
  let hit = TEAM_CACHE.get(teamId);
  if (!hit) {
    hit = buildTeam(teamId);
    TEAM_CACHE.set(teamId, hit);
  }
  return hit;
}

export function tradeMachineCapLinesMock(
  seasonKey: string = CURRENT_NBA_SEASON_KEY
): NbaTradeMachineCapLinesMock {
  const lines = nbaSalaryCapLinesForSeason(seasonKey);
  return {
    seasonKey,
    salaryCap: lines.salaryCap,
    taxLine: lines.taxLine,
    firstApron: lines.firstApron,
    secondApron: lines.secondApron,
  };
}

export type NbaTradeMachineTeamOption = {
  teamId: string;
  abbr: string;
  nickname: string;
  conference: "east" | "west";
};

export function tradeMachineTeamOptions(
  conference: "east" | "west"
): NbaTradeMachineTeamOption[] {
  const ids = conference === "east" ? NBA_EAST_TEAM_IDS : NBA_WEST_TEAM_IDS;
  return ids.map((teamId) => ({
    teamId,
    abbr: abbrOf(teamId),
    nickname: getNbaTeamNicknameById(teamId),
    conference,
  }));
}

export function playerDisplayName(player: NbaTradeMachinePlayerMock): string {
  return `${player.firstName} ${player.lastName}`.trim();
}

/** 電光板用。`Kristaps Porzingis` → `K.PORZINGIS`（Jr. のピリオドでは略さない） */
export function tradeMachinePlayerBoardName(
  playerOrFull: NbaTradeMachinePlayerMock | string
): string {
  const full =
    typeof playerOrFull === "string"
      ? playerOrFull.trim()
      : playerDisplayName(playerOrFull);
  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0]!.toUpperCase();
  // すでに `K.PORZINGIS` 形ならそのまま
  if (/^[A-Za-z]\./.test(parts[0]!)) return full.toUpperCase();
  const rest = parts
    .slice(1)
    .map((p) => p.replace(/\.$/, ""))
    .join(" ");
  return `${parts[0]!.charAt(0)}.${rest}`.toUpperCase();
}

export function yearsRemainingLabel(years: number): string {
  if (years <= 0) return "—";
  return `${years}年`;
}

/**
 * 出す選手。
 * `toTeamId` が空文字のときは台に乗っているが送り先未定（噂タップ直後など）。
 */
export type NbaTradeMachineOutgoingPlayer = {
  playerId: string;
  /** 送り先。未定は "" */
  toTeamId: string;
};

/** 出す指名権（送り先つき） */
export type NbaTradeMachineOutgoingPick = {
  pickId: string;
  toTeamId: string;
};

export type NbaTradeMachineSideTotals = {
  teamId: string;
  outgoing: number;
  incoming: number;
  /** 取引後の総年俸（概算） */
  postTotal: number;
  taxSpaceAfter: number;
  firstApronSpaceAfter: number;
  secondApronSpaceAfter: number;
  apronStatusAfter: NbaApronStatus;
};

function resolveApronFromTotal(
  total: number,
  cap: NbaTradeMachineCapLinesMock
): NbaApronStatus {
  if (total <= cap.salaryCap) return "under_cap";
  if (total < cap.taxLine) return "over_cap";
  if (total < cap.firstApron) return "tax_payer";
  if (total < cap.secondApron) return "first_apron";
  return "second_apron";
}

/**
 * ボード表示用の出す／受け取る合計。
 * incoming は「自分宛て（toTeamId）」の選手年俸だけ足す。
 * FRONT OFFICE の死金は取引後年俸に反映する。
 */
export function computeTradeMachineSideTotals(params: {
  teamIds: readonly string[];
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  cap: NbaTradeMachineCapLinesMock;
  frontOfficeByTeam?: Readonly<
    Record<string, readonly NbaTradeMachineFrontOfficeAction[]>
  >;
}): NbaTradeMachineSideTotals[] {
  const { teamIds, outgoingByTeam, cap, frontOfficeByTeam = {} } = params;
  const outSum = new Map<string, number>();
  const inSum = new Map<string, number>();
  for (const id of teamIds) {
    outSum.set(id, 0);
    inSum.set(id, 0);
  }

  for (const fromId of teamIds) {
    const team = getTradeMachineTeamMock(fromId);
    if (!team) continue;
    const foIds = new Set(
      (frontOfficeByTeam[fromId] ?? []).map((a) => a.playerId)
    );
    for (const row of outgoingByTeam[fromId] ?? []) {
      if (foIds.has(row.playerId)) continue;
      const pl = team.players.find((x) => x.playerId === row.playerId);
      if (!pl) continue;
      outSum.set(fromId, (outSum.get(fromId) ?? 0) + pl.capHit);
      if (teamIds.includes(row.toTeamId) && row.toTeamId !== fromId) {
        inSum.set(row.toTeamId, (inSum.get(row.toTeamId) ?? 0) + pl.capHit);
      }
    }
  }

  return teamIds.map((teamId) => {
    const team = getTradeMachineTeamMock(teamId);
    const outgoing = outSum.get(teamId) ?? 0;
    const incoming = inSum.get(teamId) ?? 0;
    const fo = frontOfficeByTeam[teamId] ?? [];
    const foRemoved = team
      ? tradeMachineFrontOfficeActiveRemoved({
          actions: fo,
          players: team.players,
        })
      : 0;
    const foDead = team
      ? tradeMachineFrontOfficeDeadThisSeason({
          actions: fo,
          players: team.players,
          seasonKey: cap.seasonKey,
        })
      : 0;
    const base = team?.totalSalary ?? 0;
    const postTotal = base - foRemoved + foDead - outgoing + incoming;
    return {
      teamId,
      outgoing,
      incoming,
      postTotal,
      taxSpaceAfter: cap.taxLine - postTotal,
      firstApronSpaceAfter: cap.firstApron - postTotal,
      secondApronSpaceAfter: cap.secondApron - postTotal,
      apronStatusAfter: resolveApronFromTotal(postTotal, cap),
    };
  });
}

function teamHasOutgoingAssets(params: {
  teamId: string;
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  pickOutByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPick[]>
  >;
}): boolean {
  const { teamId, outgoingByTeam, pickOutByTeam } = params;
  // 送り先が決まっていない行はトレード資産に数えない
  const players = (outgoingByTeam[teamId] ?? []).some(
    (r) => !!r.toTeamId && r.toTeamId !== teamId
  );
  const picks = (pickOutByTeam[teamId] ?? []).some(
    (r) => !!r.toTeamId && r.toTeamId !== teamId
  );
  return players || picks;
}

/**
 * 連続する2年で1巡が残らない出し方（Stepien）。
 * その年に残る1巡（自前でも取得分でも）が1本あれば通る。
 */
export function tradeMachineStepienViolation(params: {
  teamId: string;
  pickOutIds: readonly string[];
}): boolean {
  const team = getTradeMachineTeamMock(params.teamId);
  if (!team) return false;
  const traded = new Set(params.pickOutIds);
  const firsts = team.draftPicks.filter((pk) => pk.round === 1);
  const years = [...new Set(firsts.map((pk) => pk.year))].sort((a, b) => a - b);
  const remains = (year: number) =>
    firsts.some((pk) => pk.year === year && !traded.has(pk.pickId));
  for (let i = 1; i < years.length; i++) {
    const prev = years[i - 1]!;
    const year = years[i]!;
    if (year - prev !== 1) continue;
    if (!remains(prev) && !remains(year)) return true;
  }
  return false;
}

/**
 * 自分宛て（toTeamId）の選手・指名権だけ受け取りに出す。
 */
export function tradeMachineIncomingAssets(params: {
  teamId: string;
  teamIds: readonly string[];
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  pickOutByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPick[]>
  >;
}): {
  players: readonly {
    fromTeamId: string;
    fromAbbr: string;
    player: NbaTradeMachinePlayerMock;
  }[];
  picks: readonly {
    fromTeamId: string;
    fromAbbr: string;
    pick: NbaTradeMachineDraftPickMock;
  }[];
} {
  const { teamId, teamIds, outgoingByTeam, pickOutByTeam } = params;
  const players: {
    fromTeamId: string;
    fromAbbr: string;
    player: NbaTradeMachinePlayerMock;
  }[] = [];
  const picks: {
    fromTeamId: string;
    fromAbbr: string;
    pick: NbaTradeMachineDraftPickMock;
  }[] = [];

  for (const otherId of teamIds) {
    if (otherId === teamId) continue;
    const other = getTradeMachineTeamMock(otherId);
    if (!other) continue;
    for (const row of outgoingByTeam[otherId] ?? []) {
      if (row.toTeamId !== teamId) continue;
      const pl = other.players.find((x) => x.playerId === row.playerId);
      if (pl) {
        players.push({
          fromTeamId: otherId,
          fromAbbr: other.abbr,
          player: pl,
        });
      }
    }
    for (const row of pickOutByTeam[otherId] ?? []) {
      if (row.toTeamId !== teamId) continue;
      const pk = other.draftPicks.find((x) => x.pickId === row.pickId);
      if (pk) {
        picks.push({
          fromTeamId: otherId,
          fromAbbr: other.abbr,
          pick: pk,
        });
      }
    }
  }
  return { players, picks };
}

export type NbaTradeMachineCashLeg = {
  toTeamId: string;
  amount: number;
};

/** FRONT OFFICE 反映後の取引前年俸（マッチ判定用） */
export function tradeMachineTeamSalaryForMatch(params: {
  teamId: string;
  cap: NbaTradeMachineCapLinesMock;
  frontOfficeByTeam?: Readonly<
    Record<string, readonly NbaTradeMachineFrontOfficeAction[]>
  >;
}): number {
  const team = getTradeMachineTeamMock(params.teamId);
  if (!team) return 0;
  const fo = params.frontOfficeByTeam?.[params.teamId] ?? [];
  const removed = tradeMachineFrontOfficeActiveRemoved({
    actions: fo,
    players: team.players,
  });
  const dead = tradeMachineFrontOfficeDeadThisSeason({
    actions: fo,
    players: team.players,
    seasonKey: params.cap.seasonKey,
  });
  return team.totalSalary - removed + dead;
}

/** 下端バー用の判定（年俸マッチ・既存 TPE・Stepien・現金・サイン＆トレード） */
export function tradeMachineVerdictMock(params: {
  teamIds: readonly string[];
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  pickOutByTeam?: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPick[]>
  >;
  sides: readonly NbaTradeMachineSideTotals[];
  cap: NbaTradeMachineCapLinesMock;
  /** チームが出す現金。キャップには入らない */
  cashByTeam?: Readonly<Record<string, NbaTradeMachineCashLeg>>;
  /** チームごとの既存トレード例外残高（USD）。1 本だけの手入力 */
  existingTpeByTeam?: Readonly<Record<string, number>>;
  /** チームごとの既存 TPE 額一覧（台帳）。あれば手入力より優先して複数本扱う */
  existingTpesByTeam?: Readonly<Record<string, readonly number[]>>;
  /** 今季すでに送った現金 */
  cashSentByTeam?: Readonly<Record<string, number>>;
  /** 今季すでに受け取った現金 */
  cashReceivedByTeam?: Readonly<Record<string, number>>;
  /** ハードキャップ */
  hardCapByTeam?: Readonly<Record<string, NbaTradeMachineHardCap>>;
  frontOfficeByTeam?: Readonly<
    Record<string, readonly NbaTradeMachineFrontOfficeAction[]>
  >;
  /** 受ける側を第2エプロンで止める */
  signAndTrade?: boolean;
}): NbaTradeMachineVerdictMock {
  const {
    teamIds,
    outgoingByTeam,
    sides,
    cap,
    pickOutByTeam = {},
    cashByTeam = {},
    existingTpeByTeam = {},
    existingTpesByTeam = {},
    cashSentByTeam = {},
    cashReceivedByTeam = {},
    hardCapByTeam = {},
    frontOfficeByTeam = {},
    signAndTrade = false,
  } = params;
  const filled = teamIds.filter(Boolean);
  if (filled.length < 2) {
    return {
      kind: "empty",
      title: filled.length === 1 ? "相手チームを選ぶ" : "チームを選ぶ",
      detail:
        filled.length === 1
          ? "SELECT PLAYER で選手を押すとメニューが出ます。相手がいなくても Waive などはできます。トレードは相手を追加してから。"
          : "2チームを選ぶと、出す年俸と受け取る年俸・指名権が並びます。3チーム以上は送り先も指定します。",
    };
  }

  const anyAsset = filled.some((id) =>
    teamHasOutgoingAssets({
      teamId: id,
      outgoingByTeam,
      pickOutByTeam,
    })
  );
  if (!anyAsset) {
    return {
      kind: "empty",
      title: "SELECT PLAYER で出すものを選ぶ",
      detail:
        "各チームの SELECT PLAYER から選手・指名権を選びます。3チーム以上では送り先を先に選んでから出します。",
    };
  }

  const sidesWithAsset = filled.filter((id) =>
    teamHasOutgoingAssets({
      teamId: id,
      outgoingByTeam,
      pickOutByTeam,
    })
  );
  if (sidesWithAsset.length < 2) {
    return {
      kind: "need_partner",
      title: "もう一方からも出す",
      detail:
        "片方だけだとトレードになりません。相手チームの SELECT PLAYER からも選手か指名権を出してください。",
    };
  }

  for (const id of filled) {
    if (
      tradeMachineStepienViolation({
        teamId: id,
        pickOutIds: (pickOutByTeam[id] ?? []).map((r) => r.pickId),
      })
    ) {
      const t = getTradeMachineTeamMock(id);
      return {
        kind: "fail_stepien",
        title: "連続する1巡指名は出せない",
        detail: `${t?.abbr ?? "チーム"}は連続する2年とも1巡が残らなくなります。どちらかの年の1巡を残してください。`,
      };
    }
  }

  const seasonCashLimit = tradeMachineCashLimit(cap.seasonKey);
  for (const id of filled) {
    const leg = cashByTeam[id];
    if (!leg || leg.amount <= 0) continue;
    const team = getTradeMachineTeamMock(id);
    const abbr = team?.abbr ?? "チーム";
    if (!filled.includes(leg.toTeamId) || leg.toTeamId === id) {
      return {
        kind: "fail_cash",
        title: "現金の送り先がない",
        detail: `${abbr}の現金は、このトレードに入っている相手へ出してください。`,
      };
    }
    const sendRemain = tradeMachineCashRemaining({
      seasonKey: cap.seasonKey,
      alreadyUsedUsd: cashSentByTeam[id] ?? 0,
    });
    if (leg.amount > sendRemain + 1) {
      return {
        kind: "fail_cash",
        title: "現金が上限を超えている",
        detail: `${abbr}の送れる現金は残り ${formatSalaryUsd(sendRemain)}（今季上限 ${formatSalaryUsd(seasonCashLimit)}）です。`,
      };
    }
    const recvRemain = tradeMachineCashRemaining({
      seasonKey: cap.seasonKey,
      alreadyUsedUsd: cashReceivedByTeam[leg.toTeamId] ?? 0,
    });
    if (leg.amount > recvRemain + 1) {
      const toAbbr = getTradeMachineTeamMock(leg.toTeamId)?.abbr ?? "相手";
      return {
        kind: "fail_cash",
        title: "受け取り現金が上限を超えている",
        detail: `${toAbbr}の受け取れる現金は残り ${formatSalaryUsd(recvRemain)} です。`,
      };
    }
    const salaryForCash = tradeMachineTeamSalaryForMatch({
      teamId: id,
      cap,
      frontOfficeByTeam,
    });
    if (salaryForCash >= cap.secondApron) {
      return {
        kind: "fail_cash",
        title: "第2エプロンは現金を出せない",
        detail: `${abbr}は第2エプロン以上なので、トレードで現金を送れません。`,
      };
    }
    const side = sides.find((s) => s.teamId === id);
    if (side && side.postTotal > cap.secondApron) {
      return {
        kind: "fail_cash",
        title: "現金を出すと第2エプロンを超えられない",
        detail: `${abbr}が現金を出すと、取引後の年俸は第2エプロン以下に収める必要があります。`,
      };
    }
  }

  for (const side of sides) {
    if (side.incoming <= 0) continue;
    const team = getTradeMachineTeamMock(side.teamId);
    if (!team) continue;
    const foIds = new Set(
      (frontOfficeByTeam[side.teamId] ?? []).map((a) => a.playerId)
    );
    const salaries = (outgoingByTeam[side.teamId] ?? [])
      .filter((row) => !!row.toTeamId && row.toTeamId !== side.teamId)
      .filter((row) => !foIds.has(row.playerId))
      .map(
        (row) =>
          team.players.find((pl) => pl.playerId === row.playerId)?.capHit ?? 0
      )
      .filter((n) => n > 0);
    const incomingHits = tradeMachineIncomingAssets({
      teamId: side.teamId,
      teamIds: filled,
      outgoingByTeam,
      pickOutByTeam,
    }).players.map((row) => row.player.capHit);
    const teamSalary = tradeMachineTeamSalaryForMatch({
      teamId: side.teamId,
      cap,
      frontOfficeByTeam,
    });
    const ledgerTpes = existingTpesByTeam[side.teamId];
    const manualTpe = Math.max(
      0,
      Math.round(existingTpeByTeam[side.teamId] ?? 0)
    );
    const absorb = tradeMachineAbsorbIncoming({
      teamSalary,
      outgoingSalaries: salaries,
      incomingSalaries: incomingHits,
      existingTpes:
        ledgerTpes && ledgerTpes.length > 0
          ? ledgerTpes
          : manualTpe > 0
            ? [manualTpe]
            : [],
      cap,
    });
    if (!absorb.ok) {
      return {
        kind: "fail_match",
        title: "受け取れる年俸を超えている",
        detail: `${team.abbr}：${absorb.detail}`,
      };
    }
    const largest = salaries.length > 0 ? Math.max(...salaries) : 0;
    if (
      salaries.length >= 2 &&
      side.incoming > largest &&
      (teamSalary >= cap.secondApron || side.postTotal > cap.secondApron)
    ) {
      return {
        kind: "fail_apron",
        title: "年俸をまとめられない",
        detail: `${team.abbr}は第2エプロンに関わるので、複数の年俸を足して1本の大きな年俸は受け取れません。`,
      };
    }
    const hardCap = hardCapByTeam[side.teamId] ?? "none";
    const hardLine = tradeMachineHardCapLine({ hardCap, cap });
    if (hardLine != null && side.postTotal > hardLine + 1) {
      return {
        kind: "fail_apron",
        title: "ハードキャップを超える",
        detail: `${team.abbr}は${hardCap === "first_apron" ? "第1" : "第2"}エプロンのハードキャップなので、取引後は ${formatSalaryUsd(hardLine)} 以下にする必要があります。`,
      };
    }
    if (
      signAndTrade &&
      side.incoming > 0 &&
      side.postTotal > cap.secondApron
    ) {
      return {
        kind: "fail_sign_and_trade",
        title: "サイン＆トレードで第2エプロンを超える",
        detail: `${team.abbr}がサイン＆トレードで選手を受けると、取引後の年俸は第2エプロン以下にする必要があります。`,
      };
    }
  }

  const anySalary = sides.some((s) => s.outgoing > 0 || s.incoming > 0);
  const anyPick = filled.some((id) =>
    (pickOutByTeam[id] ?? []).some(
      (r) => !!r.toTeamId && r.toTeamId !== id && filled.includes(r.toTeamId)
    )
  );
  const anyCash = filled.some((id) => {
    const leg = cashByTeam[id];
    return !!leg && leg.amount > 0 && filled.includes(leg.toTeamId);
  });

  // 送り先付きの選手・指名権・現金が無いのに通さない
  if (!anySalary && !anyPick && !anyCash) {
    return {
      kind: "empty",
      title: "SELECT PLAYER で出すものを選ぶ",
      detail:
        "各チームの SELECT PLAYER から選手・指名権を選び、送り先を決めてから判定します。",
    };
  }

  if (!anySalary) {
    return {
      kind: "pass",
      title: "指名権の交換は通る",
      detail:
        "選手の年俸のやり取りはなく、指名権の交換は通ります。確定で中身を確認できます。",
    };
  }

  return {
    kind: "pass",
    title: "年俸は収まる",
    detail:
      "各チームが受け取れる年俸の範囲に収まっています。確定で中身を確認できます。",
  };
}

/** キャップ行の「？」 */
export const TRADE_MACHINE_CAP_HELP = {
  title: "キャップとエプロン",
  body: "キャップはチーム年俸の基準。タックスはその上の課税ライン。第1エプロンと第2エプロンはさらに上で、超えるほど受け取れる年俸が厳しくなります。",
} as const;

/** 右上はてな用。画面内に使い方の長文は出さない。 */
export const TRADE_MACHINE_HOW_TO = {
  title: "使い方",
  body: [
    "① NOW ON MARKET の選手を押すと、その選手が TRADE に載り基準になります。別の選手を押すと一人目は外れて、押した選手が上（基準）になります。",
    "② 下のチーム箱を押しても台に追加できます。点線枠の＋で相手を足します。",
    "③ SELECT PLAYER で選手を押すとメニューが重なって出ます。相手がいれば送り先、いなくても Waive / Stretch / Buyout が使えます。",
    "④ 下の判定バーで成立・不可の理由を確認。キャップ／エプロンの？は各チーム枠内にあります。",
  ].join("\n\n"),
} as const;

/**
 * 最初のボードに載せる噂パッケージ（Trade Buzz 上位）。
 * Dejounte Murray（NOP）↔ Jalen Green（PHX）の交換話。
 */
export const TRADE_MACHINE_RUMOR_SEED = {
  slots: ["nba-pelicans", "nba-suns"] as const,
  outgoing: {
    "nba-pelicans": [{ playerId: "tm-nop-2", toTeamId: "nba-suns" }],
    "nba-suns": [{ playerId: "tm-phx-3", toTeamId: "nba-pelicans" }],
  } as Record<string, NbaTradeMachineOutgoingPlayer[]>,
  pickOut: {
    "nba-pelicans": [] as NbaTradeMachineOutgoingPick[],
    "nba-suns": [] as NbaTradeMachineOutgoingPick[],
  } as Record<string, NbaTradeMachineOutgoingPick[]>,
};

/** @deprecated 呼び名互換。中身は噂シード */
export const TRADE_MACHINE_EXAMPLE = TRADE_MACHINE_RUMOR_SEED;

export function nearestCapLabel(params: {
  postTotal: number;
  cap: NbaTradeMachineCapLinesMock;
}): { label: string; space: number } {
  const { postTotal, cap } = params;
  if (postTotal <= cap.salaryCap) {
    return { label: "キャップまで", space: cap.salaryCap - postTotal };
  }
  if (postTotal < cap.taxLine) {
    return { label: "タックスまで", space: cap.taxLine - postTotal };
  }
  if (postTotal < cap.firstApron) {
    return { label: "1st エプロンまで", space: cap.firstApron - postTotal };
  }
  if (postTotal < cap.secondApron) {
    return { label: "2nd エプロンまで", space: cap.secondApron - postTotal };
  }
  return { label: "2nd エプロン超過", space: cap.secondApron - postTotal };
}

/** 年ごとの折りたたみ行ラベル */
export const TRADE_MACHINE_YEAR_LABELS = ["今季", "来季", "再来季"] as const;

export function sumYearHitsForOutgoing(params: {
  teamId: string;
  playerIds: readonly string[];
  yearIndex: 0 | 1 | 2;
}): number {
  const team = getTradeMachineTeamMock(params.teamId);
  if (!team) return 0;
  let sum = 0;
  for (const pid of params.playerIds) {
    const pl = team.players.find((x) => x.playerId === pid);
    if (pl) sum += pl.yearHits[params.yearIndex] ?? 0;
  }
  return sum;
}
