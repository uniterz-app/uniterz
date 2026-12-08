/**
 * トレードマシンの年俸マッチ・現金・余り。
 * 2023 CBA §6(j)。既存のトレード例外残高と今季の既送現金は持っていない。
 */
import { nbaSalaryCapLinesForSeason } from "@/lib/nba/teamPayroll/mapBdlToTeamPayroll";
import type { NbaTradeMachineCapLinesMock } from "@/lib/predict/nbaTradeMachinePreviewMocks";

/** 2023-24 のサラリーキャップ。拡大例外の $7.5M を今季キャップ比で伸ばす分母 */
const CBA_2023_24_SALARY_CAP = 136_021_000;
/** 拡大例外の定額。条文上はキャップ連動しない */
const MATCH_ALLOWANCE = 250_000;
/** 2025-26 の現金上限（送る・受け取るは別枠） */
const CASH_LIMIT_2025_26 = 7_964_000;

export function tradeMachineCashLimit(seasonKey: string): number {
  const base = nbaSalaryCapLinesForSeason("2025-26").salaryCap;
  const current = nbaSalaryCapLinesForSeason(seasonKey).salaryCap;
  if (base <= 0) return CASH_LIMIT_2025_26;
  return Math.round((CASH_LIMIT_2025_26 * current) / base);
}

export type TradeMachineMatchLimit = {
  /** 受け取れる年俸の上限 */
  limit: number;
  /** 判定に使った条文の短い名前 */
  rule: string;
};

/**
 * 受け取る年俸の上限。
 * キャップ下は空き+$25万、または拡大例外の多い方。
 * 第1エプロン未満は拡大（200% と +バンドの小さい方、それと 125% の大きい方）。
 * 第1エプロン以上は出す額の 100%。第2エプロンは1人分の 100%（まとめない）。
 */
export function tradeMachineMaxIncoming(params: {
  teamSalary: number;
  outgoingSalaries: readonly number[];
  cap: NbaTradeMachineCapLinesMock;
}): TradeMachineMatchLimit {
  const salaries = params.outgoingSalaries.filter((n) => n > 0);
  const outgoing = salaries.reduce((sum, n) => sum + n, 0);
  const { teamSalary, cap } = params;
  const scaledBand =
    (7_500_000 * cap.salaryCap) / CBA_2023_24_SALARY_CAP;
  const postBase = teamSalary - outgoing;
  const room =
    teamSalary < cap.salaryCap
      ? Math.max(0, cap.salaryCap + MATCH_ALLOWANCE - postBase)
      : 0;

  if (outgoing <= 0) {
    if (room > 0) return { limit: room, rule: "キャップ空き" };
    return { limit: 0, rule: "出す年俸がない" };
  }

  const twoHundred = outgoing * 2 + MATCH_ALLOWANCE;
  const plusBand = outgoing + scaledBand;
  const oneTwentyFive = outgoing * 1.25 + MATCH_ALLOWANCE;
  const expanded = Math.max(Math.min(twoHundred, plusBand), oneTwentyFive);
  const largest = Math.max(...salaries);

  if (teamSalary >= cap.secondApron) {
    return {
      limit: largest,
      rule: "第2エプロンは1人分の100%まで",
    };
  }

  if (teamSalary >= cap.firstApron) {
    return { limit: outgoing, rule: "第1エプロン以上は出す額の100%まで" };
  }

  const underFirst = Math.min(
    expanded,
    Math.max(0, cap.firstApron - postBase)
  );
  const overFirst = outgoing;
  const limit = Math.max(room, underFirst, overFirst);
  if (limit === room && room >= underFirst && room >= overFirst) {
    return { limit, rule: "キャップ空き" };
  }
  if (overFirst > underFirst && limit === overFirst) {
    return { limit, rule: "第1エプロンを超えるので100%" };
  }
  return { limit, rule: "拡大トレード例外" };
}

/**
 * キャップ上のチームが、出す額より少なく受け取った余り。
 * 後から使う例外の細かい上限ではなく、この取引で余った額。
 */
export function tradeMachineCreatedTpe(params: {
  teamSalary: number;
  outgoing: number;
  incoming: number;
  cap: NbaTradeMachineCapLinesMock;
}): number {
  if (params.teamSalary < params.cap.salaryCap) return 0;
  return Math.max(0, params.outgoing - params.incoming);
}
