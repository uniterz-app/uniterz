/**
 * 連勝クイズの難易度スケジュール。
 *
 * 出題の中身（複合）は `nbaQuizGenerate` の FAMILY_WEIGHTS が正:
 * - easy: 試合結果・背番号・有名スタッツ1位
 * - normal: ゾーン・年俸・並び替え・仲間外れ・過去季タイトル
 * - hard: スタッツ当て・PPG推移・チームメイト・微妙な差
 * （歴代リング／通算1位／永久欠番のシードは出さない）
 */

export type NbaQuizDifficulty = "easy" | "normal" | "hard";

export type NbaQuizDifficultyQuota = Record<NbaQuizDifficulty, number>;

/**
 * 10問ブロックごとの枚数。
 * 序盤は easy 多め・hard は遅らせる（連勝の立ち上がりを殺さない）。
 * 0: 7/3/0 → 1: 5/4/1 → 2: 4/4/2 → 3: 3/4/3 → 以降 hard を徐々に増やす
 */
export function nbaQuizDifficultyQuotaForBlock(
  blockIndex: number
): NbaQuizDifficultyQuota {
  const b = Math.max(0, Math.floor(blockIndex));
  if (b === 0) return { easy: 7, normal: 3, hard: 0 };
  if (b === 1) return { easy: 5, normal: 4, hard: 1 };
  if (b === 2) return { easy: 4, normal: 4, hard: 2 };
  if (b === 3) return { easy: 3, normal: 4, hard: 3 };
  let easy = Math.max(1, 3 - (b - 3));
  let hard = Math.min(6, 3 + (b - 3));
  let normal = 10 - easy - hard;
  if (normal < 2) {
    normal = 2;
    hard = Math.min(7, 10 - easy - normal);
    normal = 10 - easy - hard;
  }
  return { easy, normal, hard };
}

/** ブロック内の難易度列。先頭ブロックは最初の数問を easy 固定 */
export function nbaQuizBuildBlockDifficulties(
  blockIndex: number,
  rng: () => number = Math.random
): NbaQuizDifficulty[] {
  const q = nbaQuizDifficultyQuotaForBlock(blockIndex);
  const list: NbaQuizDifficulty[] = [
    ...Array.from({ length: q.easy }, () => "easy" as const),
    ...Array.from({ length: q.normal }, () => "normal" as const),
    ...Array.from({ length: q.hard }, () => "hard" as const),
  ];
  // 0 ブロック目: 先頭 4 問は easy のまま、残りだけシャッフル
  if (blockIndex === 0) {
    const leadEasy = 4;
    const head: NbaQuizDifficulty[] = Array.from(
      { length: leadEasy },
      () => "easy" as const
    );
    const restPool = [
      ...Array.from({ length: q.easy - leadEasy }, () => "easy" as const),
      ...Array.from({ length: q.normal }, () => "normal" as const),
      ...Array.from({ length: q.hard }, () => "hard" as const),
    ];
    for (let i = restPool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = restPool[i]!;
      restPool[i] = restPool[j]!;
      restPool[j] = tmp;
    }
    return [...head, ...restPool];
  }
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i]!;
    list[i] = list[j]!;
    list[j] = tmp;
  }
  return list;
}

/** 0始まりの問題番号 → その問の難易度（ブロック列を都度組む） */
export function nbaQuizDifficultyAt(
  questionIndex0: number,
  rng: () => number = Math.random
): NbaQuizDifficulty {
  const block = Math.floor(questionIndex0 / 10);
  const slot = questionIndex0 % 10;
  return nbaQuizBuildBlockDifficulties(block, rng)[slot]!;
}
