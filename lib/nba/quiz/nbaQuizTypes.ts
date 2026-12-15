import type { NbaQuizDifficulty } from "./nbaQuizDifficulty";
import type { NbaQuizPlayerHitLike } from "./nbaQuizCareerPaths";

export type NbaQuizChoice = {
  id: string;
  label: string;
  /** チーム色・バッジ用（選手なら所属、チームなら自身） */
  teamId?: string;
  /** 正解表示用（任意） */
  detail?: string;
};

/** ロゴ無しで出せる簡易ビジュアル（色見本・棒グラフ） */
export type NbaQuizVisual =
  | {
      kind: "teamColors";
      primary: string;
      secondary: string | null;
    }
  | {
      kind: "bars";
      bars: readonly {
        label: string;
        value: number;
        /** 0–1。未指定なら value の相対 */
        ratio?: number;
        color?: string;
      }[];
    };

export type NbaQuizQuestion = {
  id: string;
  difficulty: NbaQuizDifficulty;
  /**
   * choice = 二択／四択
   * playerSearch = 名前入力
   * order = 候補をタップして正しい順に並べる
   */
  kind: "choice" | "playerSearch" | "order";
  prompt: string;
  choices?: readonly NbaQuizChoice[];
  /** choice の正解 id */
  correctChoiceId?: string;
  /** order: 正解の並び（choices の id） */
  correctOrderIds?: readonly string[];
  /** 選手検索ヒット照合 */
  checkPlayerHit?: (hit: NbaQuizPlayerHitLike) => boolean;
  /** 表示用の正解文 */
  answerLabel: string;
  /** 1 問あたりのヒント（挑戦全体で最大 3 回まで使える） */
  hints: readonly string[];
  /** 任意の簡易ビジュアル */
  visual?: NbaQuizVisual;
};

/** 1 挑戦あたり使えるヒント回数 */
export const NBA_QUIZ_HINTS_PER_RUN = 3;
