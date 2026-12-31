/**
 * トレードマシン — FRONT OFFICE（ウェイブ / ストレッチ / バイアウト）。
 * 相手チームが無いときでも、死金でキャップを動かす。
 */
import type { NbaTradeMachinePlayerMock } from "@/lib/predict/nbaTradeMachinePreviewMocks";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";

export type NbaTradeMachineFrontOfficeMode = "waive" | "stretch" | "buyout";

export type NbaTradeMachineFrontOfficeAction = {
  playerId: string;
  mode: NbaTradeMachineFrontOfficeMode;
  /** バイアウト額（USD）。waive / stretch では使わない */
  buyoutAmount?: number;
};

export type NbaTradeMachineDeadSeason = {
  /** 例: 2025 */
  seasonStart: number;
  /** 例: 25-26 */
  label: string;
  amount: number;
};

function seasonStartFromKey(seasonKey: string): number {
  const n = Number.parseInt(seasonKey.slice(0, 4), 10);
  return Number.isFinite(n) ? n : 2025;
}

export function tradeMachineSeasonLabel(seasonStart: number): string {
  const a = String(seasonStart).slice(-2);
  const b = String(seasonStart + 1).slice(-2);
  return `${a}-${b}`;
}

/** 残保証の概算（yearHits を残年数ぶん足す。足りない年は最終年を繰り返す） */
export function tradeMachineRemainingGuaranteed(
  player: Pick<NbaTradeMachinePlayerMock, "yearHits" | "yearsRemaining" | "capHit">
): number {
  const years = Math.max(1, Math.trunc(player.yearsRemaining) || 1);
  const hits = player.yearHits.length
    ? [...player.yearHits]
    : [player.capHit];
  let sum = 0;
  for (let i = 0; i < years; i++) {
    const hit = hits[i] ?? hits[hits.length - 1] ?? player.capHit;
    sum += Math.max(0, hit);
  }
  return sum;
}

/**
 * ストレッチ年数 = 残契約年 × 2 + 1（CBA の簡易）。
 * 例: 残り 2 年 → 5 年に均等割り。
 */
export function tradeMachineStretchSeasonCount(yearsRemaining: number): number {
  const y = Math.max(1, Math.trunc(yearsRemaining) || 1);
  return y * 2 + 1;
}

export function tradeMachineFrontOfficeDeadSchedule(params: {
  player: NbaTradeMachinePlayerMock;
  mode: NbaTradeMachineFrontOfficeMode;
  buyoutAmount?: number;
  seasonKey?: string;
}): NbaTradeMachineDeadSeason[] {
  const seasonKey = params.seasonKey ?? CURRENT_NBA_SEASON_KEY;
  const start = seasonStartFromKey(seasonKey);
  const remaining = tradeMachineRemainingGuaranteed(params.player);
  const years = Math.max(1, Math.trunc(params.player.yearsRemaining) || 1);

  if (params.mode === "buyout") {
    const amount = Math.max(
      0,
      Math.round(params.buyoutAmount ?? Math.round(remaining * 0.5))
    );
    if (amount <= 0) return [];
    return [
      {
        seasonStart: start,
        label: tradeMachineSeasonLabel(start),
        amount,
      },
    ];
  }

  if (params.mode === "stretch") {
    const n = tradeMachineStretchSeasonCount(years);
    const each = Math.round(remaining / n);
    if (each <= 0) return [];
    const out: NbaTradeMachineDeadSeason[] = [];
    let allocated = 0;
    for (let i = 0; i < n; i++) {
      const amount = i === n - 1 ? remaining - allocated : each;
      allocated += amount;
      out.push({
        seasonStart: start + i,
        label: tradeMachineSeasonLabel(start + i),
        amount: Math.max(0, amount),
      });
    }
    return out.filter((row) => row.amount > 0);
  }

  // waive: 残契約どおり死金
  const hits = params.player.yearHits.length
    ? [...params.player.yearHits]
    : [params.player.capHit];
  const out: NbaTradeMachineDeadSeason[] = [];
  for (let i = 0; i < years; i++) {
    const amount = Math.max(
      0,
      hits[i] ?? hits[hits.length - 1] ?? params.player.capHit
    );
    if (amount <= 0) continue;
    out.push({
      seasonStart: start + i,
      label: tradeMachineSeasonLabel(start + i),
      amount,
    });
  }
  return out;
}

export function tradeMachineFrontOfficeModeLabel(
  mode: NbaTradeMachineFrontOfficeMode
): string {
  switch (mode) {
    case "waive":
      return "Waive";
    case "stretch":
      return "Stretch";
    case "buyout":
      return "Buyout";
  }
}

/** 今季の死金合計（キャップ表示用） */
export function tradeMachineFrontOfficeDeadThisSeason(params: {
  actions: readonly NbaTradeMachineFrontOfficeAction[];
  players: readonly NbaTradeMachinePlayerMock[];
  seasonKey?: string;
}): number {
  const seasonKey = params.seasonKey ?? CURRENT_NBA_SEASON_KEY;
  const start = seasonStartFromKey(seasonKey);
  let sum = 0;
  for (const action of params.actions) {
    const player = params.players.find((p) => p.playerId === action.playerId);
    if (!player) continue;
    const schedule = tradeMachineFrontOfficeDeadSchedule({
      player,
      mode: action.mode,
      buyoutAmount: action.buyoutAmount,
      seasonKey,
    });
    sum += schedule.find((row) => row.seasonStart === start)?.amount ?? 0;
  }
  return sum;
}

/** FRONT OFFICE で外した選手のアクティブ年俸合計 */
export function tradeMachineFrontOfficeActiveRemoved(params: {
  actions: readonly NbaTradeMachineFrontOfficeAction[];
  players: readonly NbaTradeMachinePlayerMock[];
}): number {
  let sum = 0;
  for (const action of params.actions) {
    const player = params.players.find((p) => p.playerId === action.playerId);
    if (!player) continue;
    sum += player.capHit;
  }
  return sum;
}
