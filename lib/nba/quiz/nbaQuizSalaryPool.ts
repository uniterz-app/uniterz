/**
 * クイズ用の今季年俸プール。
 * `/api/nba/team-payroll` 1 本から組み立て（BDL なし）。
 * 複数年契約の残り年数は個別 contract doc が要るのでここでは扱わない。
 */
import type { NbaTeamPayrollsBundle } from "@/lib/nba/teamPayroll/teamPayrollTypes";
import type { NbaPlayerStatLeaderRow } from "@/lib/predict/nbaPlayerStatLeadersMocks";

export type NbaQuizSalaryPlayer = {
  playerId: string;
  name: string;
  teamId: string;
  salary: number;
};

export type NbaQuizTeamPayrollTotal = {
  teamId: string;
  totalSalary: number;
};

function prettyName(
  playerId: string,
  payrollName: string,
  nameById: Map<string, string>
): string {
  const fromLeaders = nameById.get(playerId)?.trim();
  if (fromLeaders) return fromLeaders;
  const raw = payrollName.trim();
  if (!raw) return `Player ${playerId}`;
  // L.DONCIC → そのままでも可読。ドット後をタイトルケース気味に
  return raw
    .split(/\s+/)
    .map((p) =>
      p.includes(".")
        ? p
            .split(".")
            .map((s, i) =>
              i === 0
                ? s
                : s.charAt(0) + s.slice(1).toLowerCase()
            )
            .join(".")
        : p
    )
    .join(" ");
}

/** リーダー表から playerId → フルネーム */
export function nbaQuizNameMapFromLeaders(
  playerLeaders: Partial<Record<string, readonly NbaPlayerStatLeaderRow[]>>
): Map<string, string> {
  const map = new Map<string, string>();
  for (const rows of Object.values(playerLeaders)) {
    for (const r of rows ?? []) {
      const id = String(r.playerId ?? "").trim();
      const name = String(r.playerName ?? "").trim();
      if (id && name && !map.has(id)) map.set(id, name);
    }
  }
  return map;
}

export function nbaQuizBuildSalaryPool(
  bundle: NbaTeamPayrollsBundle | null | undefined,
  nameById: Map<string, string>
): {
  players: NbaQuizSalaryPlayer[];
  teams: NbaQuizTeamPayrollTotal[];
} {
  if (!bundle?.teams) return { players: [], teams: [] };

  const best = new Map<string, NbaQuizSalaryPlayer>();
  const teams: NbaQuizTeamPayrollTotal[] = [];

  for (const [teamId, payroll] of Object.entries(bundle.teams)) {
    const total = Number(payroll.totalSalary);
    if (Number.isFinite(total) && total > 0) {
      teams.push({ teamId, totalSalary: total });
    }
    for (const line of payroll.lines ?? []) {
      if (line.isTwoWay || line.isNonGuaranteed) continue;
      const salary = Number(line.salary);
      if (!Number.isFinite(salary) || salary <= 0) continue;
      const playerId = String(line.playerId ?? "").trim();
      if (!playerId) continue;
      const prev = best.get(playerId);
      if (prev && prev.salary >= salary) continue;
      best.set(playerId, {
        playerId,
        name: prettyName(playerId, line.name ?? "", nameById),
        teamId,
        salary,
      });
    }
  }

  const players = [...best.values()].sort((a, b) => b.salary - a.salary);
  teams.sort((a, b) => b.totalSalary - a.totalSalary);
  return { players, teams };
}

export function nbaQuizFmtSalaryUsd(usd: number): string {
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`;
  if (usd >= 1_000) return `$${Math.round(usd / 1_000)}K`;
  return `$${Math.round(usd)}`;
}
