/** 勝つチームごとに点差ボタン 1 / 3 / 6 / 10 / 15 / 20 の票。試合 doc に載せる。 */

export const MARGIN_PICK_BUCKETS = [1, 3, 6, 10, 15, 20] as const;

export type MarginPickBucket = (typeof MARGIN_PICK_BUCKETS)[number];

export type MarginPickSide = "home" | "away";

export type MarginPickSideCounts = Record<MarginPickBucket, number>;

export type MarginPickCounts = Record<MarginPickSide, MarginPickSideCounts>;

export type MarginPickSlot = { side: MarginPickSide; bucket: MarginPickBucket };

const EMPTY_SIDE: MarginPickSideCounts = { 1: 0, 3: 0, 6: 0, 10: 0, 15: 0, 20: 0 };

/** 0 点差は入れない。真ん中は小さいボタン側。18 以上は 20。 */
export function marginPickBucket(absMargin: number): MarginPickBucket | null {
  if (!Number.isFinite(absMargin) || absMargin <= 0) return null;
  const n = Math.floor(absMargin);
  if (n <= 2) return 1;
  if (n <= 4) return 3;
  if (n <= 8) return 6;
  if (n <= 12) return 10;
  if (n <= 17) return 15;
  return 20;
}

export function marginPickSlotFromPrediction(prediction: unknown): MarginPickSlot | null {
  if (!prediction || typeof prediction !== "object") return null;
  const winner = (prediction as { winner?: unknown }).winner;
  if (winner !== "home" && winner !== "away") return null;
  const score = (prediction as { score?: { home?: unknown; away?: unknown } }).score;
  if (!score || typeof score !== "object") return null;
  const home = typeof score.home === "number" ? score.home : Number(score.home);
  const away = typeof score.away === "number" ? score.away : Number(score.away);
  if (!Number.isInteger(home) || !Number.isInteger(away)) return null;
  const bucket = marginPickBucket(Math.abs(home - away));
  if (!bucket) return null;
  return { side: winner, bucket };
}

export function emptyMarginPickCounts(): MarginPickCounts {
  return { home: { ...EMPTY_SIDE }, away: { ...EMPTY_SIDE } };
}

function readSide(raw: unknown): MarginPickSideCounts {
  const out = { ...EMPTY_SIDE };
  if (!raw || typeof raw !== "object") return out;
  const src = raw as Record<string, unknown>;
  for (const bucket of MARGIN_PICK_BUCKETS) {
    const n = src[String(bucket)];
    if (typeof n === "number" && Number.isFinite(n) && n > 0) out[bucket] = Math.floor(n);
  }
  return out;
}

export function readMarginPickCounts(
  game: Record<string, unknown> | null | undefined
): MarginPickCounts {
  const raw = game?.marginPickCounts;
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!src) return emptyMarginPickCounts();
  return { home: readSide(src.home), away: readSide(src.away) };
}

export function marginPickSlotKey(slot: MarginPickSlot | null): string {
  return slot ? `${slot.side}:${slot.bucket}` : "";
}

export function applyMarginPickDelta(
  counts: MarginPickCounts,
  slot: MarginPickSlot | null,
  delta: 1 | -1
): MarginPickCounts {
  const next = emptyMarginPickCounts();
  next.home = { ...counts.home };
  next.away = { ...counts.away };
  if (!slot) return next;
  next[slot.side][slot.bucket] = Math.max(0, next[slot.side][slot.bucket] + delta);
  return next;
}

/** 両チームを合わせた票に対する、そのチームの各点差の百分率。票が無いときは null。 */
export function marginPickPercents(
  counts: MarginPickCounts,
  side: MarginPickSide
): Record<MarginPickBucket, number> | null {
  const total =
    MARGIN_PICK_BUCKETS.reduce((sum, bucket) => sum + counts.home[bucket], 0) +
    MARGIN_PICK_BUCKETS.reduce((sum, bucket) => sum + counts.away[bucket], 0);
  if (total <= 0) return null;
  const row = counts[side];
  return {
    1: Math.round((row[1] / total) * 100),
    3: Math.round((row[3] / total) * 100),
    6: Math.round((row[6] / total) * 100),
    10: Math.round((row[10] / total) * 100),
    15: Math.round((row[15] / total) * 100),
    20: Math.round((row[20] / total) * 100),
  };
}
