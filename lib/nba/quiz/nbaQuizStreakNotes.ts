/**
 * 連勝クイズ終了時の1行メモ。
 * 連続正解数に近い NBA の連勝・偉業を当てはめる（だいたいの対応）。
 */

export type NbaQuizStreakNote = {
  /** この連勝数以上で候補になる */
  minStreak: number;
  lineJa: string;
};

/**
 * minStreak 降順。最初に当たった行を使う。
 * 0 は別扱い（挑戦した／まだこれから）。
 */
export const NBA_QUIZ_STREAK_NOTES: readonly NbaQuizStreakNote[] = [
  {
    minStreak: 33,
    lineJa: "NBA 最長・1971-72 レイカーズの 33 連勝に並ぶ領域。伝説級。",
  },
  {
    minStreak: 27,
    lineJa: "2012-13 ヒートの 27 連勝クラス。ファイナル王者の勢い。",
  },
  {
    minStreak: 25,
    lineJa: "2017-18 ウォリアーズの 25 連勝と同じ。現代最強の連勝帯。",
  },
  {
    minStreak: 22,
    lineJa: "2007-08 ロケッツの 22 連勝クラス。姚明＆マクグレイディ時代。",
  },
  {
    minStreak: 20,
    lineJa: "20 連勝突破。NBA では「シーズンを象徴する勢い」のライン。",
  },
  {
    minStreak: 19,
    lineJa: "2007-08 セルティックスの 19 連勝クラス。ビッグ3 初年度の火力。",
  },
  {
    minStreak: 18,
    lineJa: "2014-15 ホークスの 19 連勝に手が届く帯。東の台風の目。",
  },
  {
    minStreak: 16,
    lineJa: "2015-16 ウォリアーズ開幕 24 連勝への助走帯。16 はもう上位。",
  },
  {
    minStreak: 15,
    lineJa: "15 連勝。多くの強豪が「シーズン最高連勝」で止まるライン。",
  },
  {
    minStreak: 13,
    lineJa: "13 連勝はプレーオフ一回戦を勝ち抜くような粘り。",
  },
  {
    minStreak: 11,
    lineJa: "11 連勝。月間を支配したチームの連勝数に近い。",
  },
  {
    minStreak: 10,
    lineJa: "二桁連勝。スタッツボードに載るチームの勢いと同じ桁。",
  },
  {
    minStreak: 8,
    lineJa: "8 連勝。ロードトリップを無傷で乗り切るイメージ。",
  },
  {
    minStreak: 7,
    lineJa: "1 週間勝ち続けるイメージの 7 連勝。調子の波に乗った帯。",
  },
  {
    minStreak: 5,
    lineJa: "5 連勝。B2B を挟んでも勝ち続ける「調子いい週」の感触。",
  },
  {
    minStreak: 3,
    lineJa: "3 連勝スタート。開幕カードを取り切ったチームの気配。",
  },
  {
    minStreak: 2,
    lineJa: "2 連勝。まずは連勝の入口。次の1問が分岐点。",
  },
  {
    minStreak: 1,
    lineJa: "1 問正解。ウォームアップ完了。ここからが本番。",
  },
];

export function nbaQuizStreakNoteFor(streak: number): string {
  const n = Math.max(0, Math.floor(streak));
  if (n <= 0) {
    return "連続正解 0。次は1問目からウォリアーズ級を目指そう。";
  }
  for (const row of NBA_QUIZ_STREAK_NOTES) {
    if (n >= row.minStreak) return row.lineJa;
  }
  return "いい感じの連勝。もう1回いける。";
}
