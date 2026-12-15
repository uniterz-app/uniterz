/**
 * キャリア Regular 行 → クイズ用の移籍パス。
 * 手書きシードではなく `buildTeamHistoryFromCareerSeasons` を正にする。
 */
import { buildTeamHistoryFromCareerSeasons } from "@/lib/nba/playerDetail/buildTeamHistoryFromCareerSeasons";
import type { NbaPlayerCareerSeasonRow } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import { TEAM_SHORT } from "@/lib/team-short";
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";

function abbrFor(teamId: string, teamAbbr?: string | null): string {
  const a = (teamAbbr ?? "").trim().toUpperCase();
  if (a && a !== "NBA") return a;
  return (TEAM_SHORT[teamId] ?? teamId.replace(/^nba-/i, "")).toUpperCase();
}

function nameAliases(playerName: string): string[] {
  const full = playerName.trim();
  if (!full) return [];
  const parts = full.split(/\s+/).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1]! : full;
  const out = [full, last];
  if (parts.length >= 2) out.push(`${parts[0]} ${last}`);
  return [...new Set(out.map((s) => s.trim()).filter(Boolean))];
}

export function nbaQuizCareerPathFromSeasons(input: {
  playerId: string;
  playerName: string;
  regular: readonly NbaPlayerCareerSeasonRow[];
}): NbaQuizCareerPathItem | null {
  const playerId = String(input.playerId ?? "").trim();
  const playerName = String(input.playerName ?? "").trim();
  if (!playerId || !playerName) return null;

  const history = buildTeamHistoryFromCareerSeasons(input.regular);
  if (history.length < 2) return null;

  const abbrs = history.map((h) => abbrFor(h.teamId, h.teamAbbr));
  // 連続同一略号は潰す（データ揺れ対策）
  const pathParts: string[] = [];
  for (const a of abbrs) {
    if (!a) continue;
    if (pathParts[pathParts.length - 1] === a) continue;
    pathParts.push(a);
  }
  if (pathParts.length < 2) return null;

  const path = pathParts.join(" → ");
  const aliases = nameAliases(playerName);

  // パスに書いてある情報はヒントにしない（「2チーム」「最初は MIN」は無意味）
  const seasons = [...input.regular].sort(
    (a, b) => a.seasonStart - b.seasonStart
  );
  const debut = seasons[0];
  const peak = seasons.reduce((best, row) =>
    row.pts > best.pts ? row : best
  );
  const hints: string[] = [];
  if (debut) {
    hints.push(
      `${debut.seasonStart}-${String(debut.seasonStart + 1).slice(2)} シーズン頃から NBA`
    );
  }
  if (peak && peak.pts >= 12) {
    hints.push(`ピーク季はだいたい ${peak.pts.toFixed(0)} PPG`);
  }
  const pos = String(peak?.position ?? debut?.position ?? "").trim();
  if (pos) hints.push(`ポジション寄り: ${pos}`);
  if (hints.length === 0) hints.push("移籍パスを思い出す");

  return {
    id: `live:${playerId}`,
    path,
    playerIds: [playerId],
    aliases,
    hints: hints.slice(0, 3),
  };
}
