/**
 * リーグ表などの選手名短縮。
 * 既定: `Luka Dončić` → `L.Doncic`
 * 例外: 長い定番名は通称（SGA / NAW / KCP など）
 */
const NAME_SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;

/** playerId（BDL）優先。なければ正規化氏名で照合。 */
const NBA_PLAYER_LIST_ALIAS_BY_ID: Record<string, string> = {
  // Shai Gilgeous-Alexander
  "175": "SGA",
  // Giannis Antetokounmpo
  "15": "Giannis",
  // Nickeil Alexander-Walker
  "666400": "NAW",
  // Kentavious Caldwell-Pope
  "81": "KCP",
  // Victor Wembanyama
  "56677822": "WEMBY",
};

const NBA_PLAYER_LIST_ALIAS_BY_NAME: Record<string, string> = {
  "shai gilgeous-alexander": "SGA",
  "s. gilgeous-alexander": "SGA",
  "s gilgeous-alexander": "SGA",
  "giannis antetokounmpo": "Giannis",
  "g. antetokounmpo": "Giannis",
  "g antetokounmpo": "Giannis",
  "nickeil alexander-walker": "NAW",
  "n. alexander-walker": "NAW",
  "n alexander-walker": "NAW",
  "kentavious caldwell-pope": "KCP",
  "k. caldwell-pope": "KCP",
  "k caldwell-pope": "KCP",
  "victor wembanyama": "WEMBY",
  "v. wembanyama": "WEMBY",
  "v.wembanyama": "WEMBY",
  "v wembanyama": "WEMBY",
};

function normalizeNameKey(fullName: string): string {
  return fullName
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function titleCaseToken(token: string): string {
  if (!token) return token;
  if (NAME_SUFFIX.test(token)) {
    const core = token.replace(/\.$/, "");
    if (/^jr$/i.test(core)) return "Jr.";
    if (/^sr$/i.test(core)) return "Sr.";
    return core.toUpperCase();
  }
  return token
    .split(/(['’-])/)
    .map((part) => {
      if (part === "'" || part === "’" || part === "-") return part;
      if (!part) return part;
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join("");
}

/** リスト行・検索ヒット用の短縮表示名 */
export function formatNbaPlayerListName(
  fullName: string,
  playerId?: string | null
): string {
  if (playerId && NBA_PLAYER_LIST_ALIAS_BY_ID[playerId]) {
    return NBA_PLAYER_LIST_ALIAS_BY_ID[playerId]!;
  }
  const alias = NBA_PLAYER_LIST_ALIAS_BY_NAME[normalizeNameKey(fullName)];
  if (alias) return alias;

  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (parts.length === 1) return titleCaseToken(parts[0]!);
  const initial = parts[0]!.charAt(0).toUpperCase();
  const last = parts.slice(1).map(titleCaseToken).join(" ");
  return `${initial}.${last}`;
}

/**
 * 打ち込み照合用の英字略称（SGA / NAW / WEMBY など）。
 * 表示が略称でも、フルネーム入力と略称入力の両方を拾う。
 */
export function nbaPlayerListAliasTokens(
  fullName: string,
  playerId?: string | null
): readonly string[] {
  const out: string[] = [];
  if (playerId && NBA_PLAYER_LIST_ALIAS_BY_ID[playerId]) {
    out.push(NBA_PLAYER_LIST_ALIAS_BY_ID[playerId]!);
  }
  const byName = NBA_PLAYER_LIST_ALIAS_BY_NAME[normalizeNameKey(fullName)];
  if (byName && !out.includes(byName)) out.push(byName);
  return out;
}

/** プレイヤー詳細ヒーロー用。通称は使わずフルネーム。 */
export function formatNbaPlayerDisplayName(
  firstName: string,
  lastName: string,
  _playerId?: string | null
): string {
  return `${firstName} ${lastName}`.trim();
}
