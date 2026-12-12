/**
 * iPad でも iPhone 向けレイアウトを同じ幅で中央寄せする。
 * 2 カラム化はしない（電話 UI のまま画面いっぱいに黒帯を出さない段）。
 */
export const PHONE_COLUMN_MAX_WIDTH = 440;

export const phoneColumnStyle = {
  width: "100%" as const,
  maxWidth: PHONE_COLUMN_MAX_WIDTH,
  alignSelf: "center" as const,
};
