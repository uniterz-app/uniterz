/**
 * BDL / ロスターの国籍が明らかに違う選手の上書き。
 * クイズの「出身国」問題で誤答にならないようにする。
 * key = BDL playerId
 */
export const NBA_QUIZ_COUNTRY_OVERRIDES: Readonly<Record<string, string>> = {
  // VJ Edgecombe — Bimini, Bahamas（FIBA も BAH）。BDL は USA
  "1057261935": "Bahamas",
};

export function nbaQuizResolveCountry(
  playerId: string,
  raw: string | null | undefined
): string | null {
  const id = String(playerId ?? "").trim();
  const override = id ? NBA_QUIZ_COUNTRY_OVERRIDES[id] : undefined;
  if (override) return override;
  const c = String(raw ?? "").trim();
  return c || null;
}
