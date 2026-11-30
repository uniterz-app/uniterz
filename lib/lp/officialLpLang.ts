export type OfficialLpLang = "ja" | "en";

export const OFFICIAL_LP_LANG_COOKIE = "uniterz_lp_lang";

export function parseOfficialLpLang(raw: string | null | undefined): OfficialLpLang | null {
  const v = raw?.trim().toLowerCase();
  if (v === "en" || v === "ja") return v;
  return null;
}

/** query → cookie → Accept-Language。ja 以外は英語（フィリピン等）。 */
export function resolveOfficialLpLang(opts: {
  query?: string | null;
  cookie?: string | null;
  acceptLanguage?: string | null;
}): OfficialLpLang {
  const fromQuery = parseOfficialLpLang(opts.query);
  if (fromQuery) return fromQuery;
  const fromCookie = parseOfficialLpLang(opts.cookie);
  if (fromCookie) return fromCookie;
  const accept = opts.acceptLanguage?.toLowerCase() ?? "";
  if (!accept) return "ja";
  const first = accept.split(",")[0]?.trim() ?? "";
  if (first.startsWith("ja")) return "ja";
  return "en";
}
