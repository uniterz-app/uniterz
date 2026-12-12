import type {
  DetailTrendDelta,
  TeamDetailInsights,
  TeamDetailSummary,
} from "@/lib/nba/detailInsights/detailInsightTypes";
import { teamFieldValue } from "@/lib/nba/detailInsights/leagueRankUtils";
import { rankBucket } from "@/lib/nba/detailInsights/rankBuckets";
import {
  buildTeamIdentityChips,
  type TeamIdentityInput,
} from "@/lib/nba/detailInsights/teamIdentityCandidates";
import { buildScheduleDifficulty } from "@/lib/nba/detailInsights/buildScheduleDifficulty";
import type { NbaTeamAceOutRecord } from "@/lib/nba/insights/aceOutRecordTypes";
import type { NbaLeagueTeamStatRow } from "@/lib/predict/nbaLeagueTeamStatsMocks";
import type { NbaTeamPositionDefense } from "@/lib/nba/teamGameLog/teamPositionDefense";
import { formatMetricValue } from "@/lib/predict/nbaLeagueTeamStatsMocks";
import type {
  NbaTeamDetailPreview,
  NbaTeamMetricWithRank,
} from "@/lib/predict/nbaTeamDetailPreviewMocks";
export type BuildTeamDetailInsightsInput = {
  detail: NbaTeamDetailPreview;
  seasonRow?: NbaLeagueTeamStatRow;
  last10Row?: NbaLeagueTeamStatRow;
  seasonRows: NbaLeagueTeamStatRow[];
  aceOut?: NbaTeamAceOutRecord | null;
  /** ポジション別失点。順位 1 は最少 */
  positionDefense?: NbaTeamPositionDefense | null;
};

function extreme(rank: number | null): "hi" | "lo" | null {
  const bucket = rank == null ? null : rankBucket(rank);
  if (bucket === "elite") return "hi";
  if (bucket === "bottom") return "lo";
  return null;
}

function rankDesc(
  rows: readonly NbaLeagueTeamStatRow[],
  pick: (row: NbaLeagueTeamStatRow) => number,
  value: number
): number {
  return 1 + rows.filter((row) => pick(row) > value).length;
}

type DefensePick =
  | { kind: "paint" | "three"; hard: boolean; score: number }
  | { kind: "pos"; group: "G" | "F" | "C"; hard: boolean; score: number };

function traitScore(rank: number): { hard: boolean; score: number } | null {
  if (rank <= 8) return { hard: true, score: 9 - rank };
  if (rank >= 23) return { hard: false, score: rank - 22 };
  return null;
}

function strongestDefense(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow,
  positionDefense: NbaTeamPositionDefense | null | undefined
): DefensePick | null {
  const candidates: DefensePick[] = [];
  const stats: Array<{ kind: "paint" | "three"; value: number; lowerIsBetter: true }> = [
    { kind: "paint", value: row.oppPtsPaint ?? 0, lowerIsBetter: true },
    { kind: "three", value: row.oppFg3Pct ?? 0, lowerIsBetter: true },
  ];
  for (const option of stats) {
    if (!(option.value > 0)) continue;
    const pick = (item: NbaLeagueTeamStatRow) =>
      option.kind === "paint" ? (item.oppPtsPaint ?? 0) : (item.oppFg3Pct ?? 0);
    const fewRank = 1 + rows.filter((item) => pick(item) > 0 && pick(item) < option.value).length;
    const manyRank = rankDesc(rows, pick, option.value);
    const few = traitScore(fewRank);
    const many = traitScore(manyRank);
    const best = few && many ? (few.score >= many.score ? few : many) : (few ?? many);
    if (best) candidates.push({ kind: option.kind, hard: best.hard, score: best.score });
  }
  for (const group of ["G", "F", "C"] as const) {
    const cell = positionDefense?.groups[group]?.pts;
    if (!cell || !(cell.rank > 0)) continue;
    const trait = traitScore(cell.rank);
    if (trait) candidates.push({ kind: "pos", group, hard: trait.hard, score: trait.score });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ?? null;
}

function defenseSentenceJa(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow,
  positionDefense: NbaTeamPositionDefense | null | undefined
): string {
  const style = strongestDefense(rows, row, positionDefense);
  if (style?.kind === "paint") {
    return style.hard ? "守備はペイント内が硬い" : "守備はペイントを割られやすい";
  }
  if (style?.kind === "three") {
    return style.hard ? "守備は3点を打たせにくい" : "守備は3点をよく決められる";
  }
  if (style?.kind === "pos") {
    const who = style.group === "G" ? "ガード" : style.group === "F" ? "フォワード" : "センター";
    return style.hard ? `守備は${who}への失点が少ない` : `守備は${who}に点を与えやすい`;
  }
  const def = extreme(rankDesc(rows, (item) => -item.drtg, -row.drtg));
  if (def === "hi") return "守備は失点が少ない";
  if (def === "lo") return "守備は失点が多い";
  return "守備は平均的";
}

function defenseSentenceEn(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow,
  positionDefense: NbaTeamPositionDefense | null | undefined
): string {
  const style = strongestDefense(rows, row, positionDefense);
  if (style?.kind === "paint") {
    return style.hard ? "Defense is strong in the paint" : "Defense gives up the paint";
  }
  if (style?.kind === "three") {
    return style.hard ? "Defense limits threes" : "Defense gives up a lot of threes";
  }
  if (style?.kind === "pos") {
    const who = style.group === "G" ? "guards" : style.group === "F" ? "forwards" : "centers";
    return style.hard ? `Defense limits ${who}` : `Defense gives up points to ${who}`;
  }
  const def = extreme(rankDesc(rows, (item) => -item.drtg, -row.drtg));
  if (def === "hi") return "Defense allows few points";
  if (def === "lo") return "Defense allows a lot of points";
  return "Defense is about average";
}

type MixKind = "three" | "paint" | "fastbreak";

function strongestMix(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow
): MixKind | null {
  const options: Array<{ kind: MixKind; value: number }> = [
    { kind: "three", value: row.pctPts3 ?? 0 },
    { kind: "paint", value: row.pctPtsPaint ?? 0 },
    { kind: "fastbreak", value: row.pctPtsFb ?? 0 },
  ];
  let best: { kind: MixKind; rank: number } | null = null;
  for (const option of options) {
    if (!(option.value > 0)) continue;
    const rank = rankDesc(
      rows,
      (item) =>
        option.kind === "three"
          ? (item.pctPts3 ?? 0)
          : option.kind === "paint"
            ? (item.pctPtsPaint ?? 0)
            : (item.pctPtsFb ?? 0),
      option.value
    );
    if (extreme(rank) !== "hi") continue;
    if (!best || rank < best.rank) best = { kind: option.kind, rank };
  }
  return best?.kind ?? null;
}

function offenseDefenseSentenceJa(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow | undefined,
  positionDefense: NbaTeamPositionDefense | null | undefined
): string | null {
  if (!row || !(row.ortg > 0) || !(row.drtg > 0)) return null;
  const pace = extreme(rankDesc(rows, (item) => item.pace, row.pace));
  const off = extreme(rankDesc(rows, (item) => item.ortg, row.ortg));
  const mix = strongestMix(rows, row);

  const mixJa =
    mix === "three" ? "3点が多い" : mix === "paint" ? "ペイントが多い" : mix === "fastbreak" ? "速攻が多い" : null;

  let offense: string;
  if (pace && off) {
    const paceJa = pace === "hi" ? "速い" : "遅い";
    const offJa = off === "hi" ? "効率がいい" : "効率が低い";
    const join = pace === off ? "、" : "が";
    offense = `攻撃は${paceJa}${join}${offJa}`;
  } else if (off && mixJa) {
    offense = off === "hi" ? `攻撃は効率よく${mixJa}` : `攻撃は効率が低く、${mixJa}`;
  } else if (pace && mixJa) {
    offense = `攻撃はペースが${pace === "hi" ? "速く" : "遅く"}、${mixJa}`;
  } else if (off) {
    offense = off === "hi" ? "攻撃は効率がいい" : "攻撃は効率が低い";
  } else if (pace) {
    offense = pace === "hi" ? "攻撃はペースが速い" : "攻撃はペースが遅い";
  } else if (mixJa) {
    offense = `攻撃は${mixJa}`;
  } else {
    offense = "攻撃は平均的";
  }

  const defense = defenseSentenceJa(rows, row, positionDefense);
  return `${offense}。${defense}。`;
}

function offenseDefenseSentenceEn(
  rows: readonly NbaLeagueTeamStatRow[],
  row: NbaLeagueTeamStatRow | undefined,
  positionDefense: NbaTeamPositionDefense | null | undefined
): string | null {
  if (!row || !(row.ortg > 0) || !(row.drtg > 0)) return null;
  const pace = extreme(rankDesc(rows, (item) => item.pace, row.pace));
  const off = extreme(rankDesc(rows, (item) => item.ortg, row.ortg));
  const mix = strongestMix(rows, row);

  const mixEn =
    mix === "three"
      ? "a lot of threes"
      : mix === "paint"
        ? "a lot of paint points"
        : mix === "fastbreak"
          ? "a lot of fast-break points"
          : null;

  let offense: string;
  if (pace && off) {
    offense = `Offense is ${pace === "hi" ? "fast" : "slow"} and ${off === "hi" ? "efficient" : "inefficient"}`;
  } else if (off && mixEn) {
    offense =
      off === "hi" ? `Offense is efficient, with ${mixEn}` : `Offense is inefficient, with ${mixEn}`;
  } else if (pace && mixEn) {
    offense = `Offense is ${pace === "hi" ? "fast" : "slow"}, with ${mixEn}`;
  } else if (off) {
    offense = off === "hi" ? "Offense is efficient" : "Offense is inefficient";
  } else if (pace) {
    offense = pace === "hi" ? "Offense is fast" : "Offense is slow";
  } else if (mixEn) {
    offense = `Offense has ${mixEn}`;
  } else {
    offense = "Offense is about average";
  }

  const defense = defenseSentenceEn(rows, row, positionDefense);
  return `${offense}. ${defense}.`;
}

function buildTeamSummary(input: BuildTeamDetailInsightsInput): TeamDetailSummary | null {
  const { detail } = input;
  const ortg = detail.metrics.season.find((m) => m.id === "ortg");
  const drtg = detail.metrics.season.find((m) => m.id === "drtg");
  const l10 = detail.last10Record;
  const hasL10 = l10.wins + l10.losses > 0;
  const hasMetrics = (ortg?.value ?? 0) !== 0 || detail.season.wins + detail.season.losses > 0;
  if (!hasMetrics && !hasL10) return null;

  const ja: string[] = [];
  const en: string[] = [];

  if (hasL10) {
    ja.push(`直近10試合は${l10.wins}勝${l10.losses}敗。`);
    en.push(`Last 10: ${l10.wins}-${l10.losses}.`);
  }

  const odJa = offenseDefenseSentenceJa(input.seasonRows, input.seasonRow, input.positionDefense);
  const odEn = offenseDefenseSentenceEn(input.seasonRows, input.seasonRow, input.positionDefense);
  if (odJa) ja.push(odJa);
  if (odEn) en.push(odEn);

  if (!ja.length) return null;
  return { linesJa: ja.join(""), linesEn: en.join("") };
}

function metricById(
  metrics: NbaTeamMetricWithRank[],
  id: NbaTeamMetricWithRank["id"]
): NbaTeamMetricWithRank | undefined {
  return metrics.find((m) => m.id === id);
}

function buildTeamTrends(detail: NbaTeamDetailPreview): DetailTrendDelta[] {
  const pairs: Array<{
    id: string;
    label: string;
    higherIsBetter: boolean;
    threshold: number;
  }> = [
    { id: "ortg", label: "ORTG", higherIsBetter: true, threshold: 1.0 },
    { id: "drtg", label: "DRTG", higherIsBetter: false, threshold: 1.0 },
    { id: "pace", label: "PACE", higherIsBetter: true, threshold: 0.8 },
    { id: "fg3Pct", label: "3P%", higherIsBetter: true, threshold: 0.015 },
    { id: "netrtg", label: "NET", higherIsBetter: true, threshold: 1.0 },
  ];

  const out: DetailTrendDelta[] = [];
  for (const p of pairs) {
    const season = metricById(detail.metrics.season, p.id as NbaTeamMetricWithRank["id"]);
    const last10 = metricById(detail.metrics.last10, p.id as NbaTeamMetricWithRank["id"]);
    if (!season || !last10) continue;
    if (!season.value || !last10.value) continue;
    const delta = last10.value - season.value;
    if (Math.abs(delta) < p.threshold) continue;
    out.push({
      id: p.id,
      label: p.label,
      seasonDisplay: season.display,
      last10Display: last10.display,
      delta,
      higherIsBetter: p.higherIsBetter,
    });
  }
  return out;
}

export function buildTeamDetailInsights(
  input: BuildTeamDetailInsightsInput
): TeamDetailInsights {
  const identityInput: TeamIdentityInput = {
    teamId: input.detail.teamId,
    seasonRows: input.seasonRows,
    seasonRow: input.seasonRow,
    last10Row: input.last10Row,
    injuries: input.detail.injuries,
    aceOut: input.aceOut,
  };

  return {
    summary: buildTeamSummary(input),
    identity: buildTeamIdentityChips(identityInput),
    trends: buildTeamTrends(input.detail),
    scheduleDifficulty: buildScheduleDifficulty({
      upcomingGames: input.detail.upcomingGames,
      seasonRows: input.seasonRows,
    }),
  };
}

export function formatTeamTrendDelta(delta: DetailTrendDelta): string {
  const sign = delta.delta > 0 ? "+" : "";
  if (delta.id === "fg3Pct") {
    return `${sign}${(delta.delta * 100).toFixed(1)}%`;
  }
  return `${sign}${delta.delta.toFixed(1)}`;
}

export function isTrendImproved(delta: DetailTrendDelta): boolean {
  const raw = delta.delta > 0;
  return delta.higherIsBetter ? raw : !raw;
}

export { teamFieldValue, formatMetricValue };
