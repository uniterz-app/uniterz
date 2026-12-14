/**
 * トレードマシンの年俸マッチ・現金・余り。
 * 2023 CBA §6(j)。既存 TPE / 既送現金 / ハードキャップは台帳（手入力）から。
 */
import { nbaSalaryCapLinesForSeason } from "@/lib/nba/teamPayroll/mapBdlToTeamPayroll";
import { formatSalaryUsd } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import type { NbaTradeMachineHardCap } from "@/lib/predict/nbaTradeMachineLedger";
import type { NbaTradeMachineCapLinesMock } from "@/lib/predict/nbaTradeMachinePreviewMocks";

/** 2023-24 のサラリーキャップ。拡大例外の $7.5M を今季キャップ比で伸ばす分母 */
const CBA_2023_24_SALARY_CAP = 136_021_000;
/** 拡大例外・非同時 TPE の定額。条文上はキャップ連動しない */
const MATCH_ALLOWANCE = 250_000;
/** 2025-26 の現金上限（送る・受け取るは別枠） */
const CASH_LIMIT_2025_26 = 7_964_000;

export function tradeMachineCashLimit(seasonKey: string): number {
  const base = nbaSalaryCapLinesForSeason("2025-26").salaryCap;
  const current = nbaSalaryCapLinesForSeason(seasonKey).salaryCap;
  if (base <= 0) return CASH_LIMIT_2025_26;
  return Math.round((CASH_LIMIT_2025_26 * current) / base);
}

/** 今季すでに使った分を引いた、まだ送れる／受け取れる現金 */
export function tradeMachineCashRemaining(params: {
  seasonKey: string;
  alreadyUsedUsd: number;
}): number {
  const limit = tradeMachineCashLimit(params.seasonKey);
  return Math.max(0, limit - Math.max(0, Math.round(params.alreadyUsedUsd)));
}

/** ハードキャップがあるとき、取引後に超えてはいけないライン */
export function tradeMachineHardCapLine(params: {
  hardCap: NbaTradeMachineHardCap;
  cap: NbaTradeMachineCapLinesMock;
}): number | null {
  if (params.hardCap === "first_apron") return params.cap.firstApron;
  if (params.hardCap === "second_apron") return params.cap.secondApron;
  return null;
}

export type TradeMachineMatchLimit = {
  /** 受け取れる年俸の上限（同時マッチのみ。既存 TPE は含まない） */
  limit: number;
  /** 判定に使った条文の短い名前 */
  rule: string;
};

/**
 * 既存（非同時）TPE を使えるか。
 * 2023-24 レギュラー終了以降、第1エプロン以上は前年生成 TPE を使えない。
 * マシンの「既存残高」は前年扱いとする。
 */
export function tradeMachineCanUseExistingTpe(params: {
  teamSalary: number;
  cap: NbaTradeMachineCapLinesMock;
}): boolean {
  return params.teamSalary < params.cap.firstApron;
}

/** 非同時 TPE 1 本で吸収できる上限（残高 + $25万） */
export function tradeMachineExistingTpeAbsorbLimit(existingTpe: number): number {
  const tpe = Math.max(0, Math.round(existingTpe));
  if (tpe <= 0) return 0;
  return tpe + MATCH_ALLOWANCE;
}

/**
 * 受け取る年俸の上限（同時マッチ）。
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

export type TradeMachineAbsorbResult = {
  ok: boolean;
  /** 同時マッチ側の上限 */
  matchLimit: number;
  matchRule: string;
  /** 判定に使った既存 TPE（使えなければ 0） */
  tpeUsed: number;
  /** TPE で吸収した選手年俸（0 = 使っていない） */
  tpeAbsorbed: number;
  /** 同時マッチで見る受け取り合計 */
  matchedIncoming: number;
  detail: string;
};

/**
 * 受け取り年俸を、同時マッチ + 既存 TPE（各 1 選手）で吸収できるか。
 * TPE は第1エプロン未満のときだけ。複数本は合算せず、1本につき1人。
 */
export function tradeMachineAbsorbIncoming(params: {
  teamSalary: number;
  outgoingSalaries: readonly number[];
  incomingSalaries: readonly number[];
  /** 1 本だけのとき互換。`existingTpes` があればそちら優先 */
  existingTpe?: number;
  existingTpes?: readonly number[];
  cap: NbaTradeMachineCapLinesMock;
}): TradeMachineAbsorbResult {
  const match = tradeMachineMaxIncoming({
    teamSalary: params.teamSalary,
    outgoingSalaries: params.outgoingSalaries,
    cap: params.cap,
  });
  const incoming = params.incomingSalaries
    .map((n) => Math.max(0, Math.round(n)))
    .filter((n) => n > 0)
    .sort((a, b) => b - a);
  const incomingTotal = incoming.reduce((s, n) => s + n, 0);
  const canTpe = tradeMachineCanUseExistingTpe({
    teamSalary: params.teamSalary,
    cap: params.cap,
  });
  const tpeListRaw =
    params.existingTpes && params.existingTpes.length > 0
      ? params.existingTpes.map((n) => Math.max(0, Math.round(n))).filter((n) => n > 0)
      : params.existingTpe && params.existingTpe > 0
        ? [Math.round(params.existingTpe)]
        : [];
  const tpeList = canTpe ? [...tpeListRaw].sort((a, b) => b - a) : [];
  const tpeSum = tpeList.reduce((s, n) => s + n, 0);

  if (incomingTotal <= 0) {
    return {
      ok: true,
      matchLimit: match.limit,
      matchRule: match.rule,
      tpeUsed: 0,
      tpeAbsorbed: 0,
      matchedIncoming: 0,
      detail: match.rule,
    };
  }

  if (incomingTotal <= match.limit + 1) {
    return {
      ok: true,
      matchLimit: match.limit,
      matchRule: match.rule,
      tpeUsed: 0,
      tpeAbsorbed: 0,
      matchedIncoming: incomingTotal,
      detail: match.rule,
    };
  }

  // 大きい選手から、収まる最大の TPE を1本ずつ割り当て
  if (tpeList.length > 0) {
    const pool = [...tpeList];
    let absorbed = 0;
    let usedSum = 0;
    const restHits: number[] = [];
    for (const hit of incoming) {
      let bestIdx = -1;
      let bestAmt = 0;
      for (let i = 0; i < pool.length; i++) {
        const capAmt = tradeMachineExistingTpeAbsorbLimit(pool[i]!);
        if (hit <= capAmt + 1 && pool[i]! > bestAmt) {
          bestAmt = pool[i]!;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        absorbed += hit;
        usedSum += pool[bestIdx]!;
        pool.splice(bestIdx, 1);
      } else {
        restHits.push(hit);
      }
    }
    const rest = restHits.reduce((s, n) => s + n, 0);
    if (rest <= match.limit + 1) {
      return {
        ok: true,
        matchLimit: match.limit,
        matchRule: match.rule,
        tpeUsed: usedSum,
        tpeAbsorbed: absorbed,
        matchedIncoming: rest,
        detail:
          rest > 0
            ? `${match.rule} + 既存トレード例外`
            : "既存トレード例外",
      };
    }
  }

  const blockedTpe =
    tpeSum > 0 && !canTpe
      ? params.teamSalary >= params.cap.secondApron
        ? "第2エプロン以上なので既存のトレード例外は使えません。"
        : "第1エプロン以上なので前年のトレード例外は使えません。"
      : "";

  if (tpeSum > 0 && canTpe) {
    const maxOne = tradeMachineExistingTpeAbsorbLimit(tpeList[0] ?? 0);
    return {
      ok: false,
      matchLimit: match.limit,
      matchRule: match.rule,
      tpeUsed: tpeSum,
      tpeAbsorbed: 0,
      matchedIncoming: incomingTotal,
      detail: `${match.rule}（上限 ${formatSalaryUsd(match.limit)}）と既存例外（最大1人 ${formatSalaryUsd(maxOne)}×${tpeList.length}本）でも、受け取り ${formatSalaryUsd(incomingTotal)} は収まりません。`,
    };
  }

  return {
    ok: false,
    matchLimit: match.limit,
    matchRule: match.rule,
    tpeUsed: 0,
    tpeAbsorbed: 0,
    matchedIncoming: incomingTotal,
    detail: blockedTpe
      ? `${blockedTpe}同時マッチは ${formatSalaryUsd(match.limit)} までで、いま ${formatSalaryUsd(incomingTotal)} 入っています。`
      : `${match.rule}。受け取れるのは ${formatSalaryUsd(match.limit)} までで、いま ${formatSalaryUsd(incomingTotal)} 入っています。`,
  };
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
