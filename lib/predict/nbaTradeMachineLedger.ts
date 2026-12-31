/**
 * トレードマシン用の運営台帳（TPE / 現金残 / ハードキャップ）。
 * 公開 GET は Firestore だけ。BDL なし。
 */

export type NbaTradeMachineHardCap = "none" | "first_apron" | "second_apron";

/** 1 本の非同時トレード例外 */
export type NbaTradeMachineTpeEntry = {
  id: string;
  /** USD */
  amount: number;
  /** 期限 YYYY-MM-DD。無いときは今季中扱い */
  expiresDay: string | null;
  /** 例: via Holiday */
  label: string;
};

export type NbaTradeMachineTeamLedger = {
  teamId: string;
  tpes: readonly NbaTradeMachineTpeEntry[];
  /** 今季すでに送った現金（USD） */
  cashSentUsd: number;
  /** 今季すでに受け取った現金（USD） */
  cashReceivedUsd: number;
  hardCap: NbaTradeMachineHardCap;
  note: string;
};

export type NbaTradeMachineLedgerSnapshot = {
  seasonKey: string;
  asOfJst: string;
  updatedAtMs: number;
  teams: readonly NbaTradeMachineTeamLedger[];
};

/** 公開 API / マシンが使う薄い形 */
export type NbaTradeMachineLedgerPublic = {
  seasonKey: string;
  asOfJst: string | null;
  updatedAtMs: number | null;
  teams: readonly NbaTradeMachineTeamLedger[];
};

export function emptyNbaTradeMachineTeamLedger(
  teamId: string
): NbaTradeMachineTeamLedger {
  return {
    teamId,
    tpes: [],
    cashSentUsd: 0,
    cashReceivedUsd: 0,
    hardCap: "none",
    note: "",
  };
}

/** 期限切れを除いた TPE 額の一覧（大きい順） */
export function usableNbaTradeMachineTpeAmounts(
  tpes: readonly NbaTradeMachineTpeEntry[],
  asOfDay?: string | null
): number[] {
  const today =
    asOfDay && /^\d{4}-\d{2}-\d{2}$/.test(asOfDay)
      ? asOfDay
      : new Date().toISOString().slice(0, 10);
  const amounts: number[] = [];
  for (const t of tpes) {
    const amount = Math.max(0, Math.round(t.amount));
    if (amount <= 0) continue;
    if (t.expiresDay && t.expiresDay < today) continue;
    amounts.push(amount);
  }
  amounts.sort((a, b) => b - a);
  return amounts;
}

export function sumUsableNbaTradeMachineTpe(
  tpes: readonly NbaTradeMachineTpeEntry[],
  asOfDay?: string | null
): number {
  return usableNbaTradeMachineTpeAmounts(tpes, asOfDay).reduce(
    (s, n) => s + n,
    0
  );
}
