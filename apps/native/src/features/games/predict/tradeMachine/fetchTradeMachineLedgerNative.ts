/**
 * トレードマシン台帳 — 公開 GET のみ（BDL なし）。
 */
import { getUniterzApiBaseUrl } from "../../submitPredictionApi";
import type {
  NbaTradeMachineHardCap,
  NbaTradeMachineLedgerPublic,
  NbaTradeMachineTeamLedger,
} from "../../../../../../../lib/predict/nbaTradeMachineLedger";
import {
  sumUsableNbaTradeMachineTpe,
  usableNbaTradeMachineTpeAmounts,
} from "../../../../../../../lib/predict/nbaTradeMachineLedger";

export type TradeMachineLedgerMaps = {
  existingTpesByTeam: Record<string, number[]>;
  existingTpeSumByTeam: Record<string, number>;
  cashSentByTeam: Record<string, number>;
  cashReceivedByTeam: Record<string, number>;
  hardCapByTeam: Record<string, NbaTradeMachineHardCap>;
  asOfJst: string | null;
  updatedAtMs: number | null;
};

function mapsFromTeams(
  teams: readonly NbaTradeMachineTeamLedger[]
): TradeMachineLedgerMaps {
  const existingTpesByTeam: Record<string, number[]> = {};
  const existingTpeSumByTeam: Record<string, number> = {};
  const cashSentByTeam: Record<string, number> = {};
  const cashReceivedByTeam: Record<string, number> = {};
  const hardCapByTeam: Record<string, NbaTradeMachineHardCap> = {};
  for (const t of teams) {
    const amounts = usableNbaTradeMachineTpeAmounts(t.tpes);
    if (amounts.length > 0) {
      existingTpesByTeam[t.teamId] = amounts;
      existingTpeSumByTeam[t.teamId] = sumUsableNbaTradeMachineTpe(t.tpes);
    }
    if (t.cashSentUsd > 0) cashSentByTeam[t.teamId] = t.cashSentUsd;
    if (t.cashReceivedUsd > 0) cashReceivedByTeam[t.teamId] = t.cashReceivedUsd;
    if (t.hardCap !== "none") hardCapByTeam[t.teamId] = t.hardCap;
  }
  return {
    existingTpesByTeam,
    existingTpeSumByTeam,
    cashSentByTeam,
    cashReceivedByTeam,
    hardCapByTeam,
    asOfJst: null,
    updatedAtMs: null,
  };
}

export const EMPTY_TRADE_MACHINE_LEDGER_MAPS: TradeMachineLedgerMaps =
  mapsFromTeams([]);

export async function fetchTradeMachineLedgerNative(): Promise<
  | { ok: true; maps: TradeMachineLedgerMaps }
  | { ok: false; error: string }
> {
  const apiBaseUrl = getUniterzApiBaseUrl();
  if (!apiBaseUrl) {
    return { ok: false, error: "API ベース URL が未設定です" };
  }
  try {
    const res = await fetch(
      `${apiBaseUrl.replace(/\/$/, "")}/api/nba/trade-machine-ledger`,
      { method: "GET", headers: { Accept: "application/json" } }
    );
    if (!res.ok) {
      return { ok: false, error: `ledger ${res.status}` };
    }
    const data = (await res.json()) as NbaTradeMachineLedgerPublic;
    const maps = mapsFromTeams(data.teams ?? []);
    maps.asOfJst = data.asOfJst ?? null;
    maps.updatedAtMs = data.updatedAtMs ?? null;
    return { ok: true, maps };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "ledger 取得失敗",
    };
  }
}
