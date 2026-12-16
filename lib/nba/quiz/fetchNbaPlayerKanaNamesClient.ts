/**
 * GET /api/nba/player-kana-names — クイズサジェスト用。
 */
export type NbaQuizPlayerKanaMap = ReadonlyMap<string, readonly string[]>;

function root(base: string | null | undefined): string {
  return (base ?? "").replace(/\/$/, "");
}

export async function fetchNbaPlayerKanaNamesMap(options: {
  apiBaseUrl?: string | null;
  signal?: AbortSignal;
}): Promise<NbaQuizPlayerKanaMap> {
  const path = `/api/nba/player-kana-names`;
  const base = root(options.apiBaseUrl);
  const url = base ? `${base}${path}` : path;
  const res = await fetch(url, {
    signal: options.signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return new Map();
  const data = (await res.json()) as {
    ok?: boolean;
    players?: Record<string, { name?: string; kana?: string[] }>;
  };
  if (!data?.ok || !data.players) return new Map();
  const map = new Map<string, readonly string[]>();
  for (const [id, e] of Object.entries(data.players)) {
    if (!Array.isArray(e?.kana) || e.kana.length === 0) continue;
    map.set(id, e.kana);
  }
  return map;
}
