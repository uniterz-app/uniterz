/**
 * クイズ用ロスター扁平化（bio・背番号・ドラフト）。
 * `/api/nba/team-rosters` 1 本から。
 */
import type { NbaTeamRostersBundle } from "@/lib/nba/teamRosters/teamRosterTypes";
import { playerCardName } from "@/lib/predict/nbaRoster";

import { nbaQuizResolveCountry } from "./nbaQuizCountryOverrides";

export type NbaQuizRosterPlayer = {
  playerId: string;
  name: string;
  teamId: string;
  jerseyNumber: string | null;
  height: string | null;
  /** cm。パースできなければ null */
  heightCm: number | null;
  country: string | null;
  college: string | null;
  draftYear: number | null;
  draftRound: number | null;
  draftNumber: number | null;
  ppg: number;
  rpg: number;
  apg: number;
  gp: number;
};

/** "6-7" / "6'7\"" → cm */
export function nbaQuizParseHeightCm(height: string | null | undefined): number | null {
  const raw = String(height ?? "").trim();
  if (!raw) return null;
  const m = /^(\d+)\s*[-']\s*(\d+)/.exec(raw);
  if (!m) return null;
  const ft = Number(m[1]);
  const inch = Number(m[2]);
  if (!Number.isFinite(ft) || !Number.isFinite(inch)) return null;
  return Math.round((ft * 12 + inch) * 2.54);
}

export function nbaQuizBuildRosterPool(
  bundle: NbaTeamRostersBundle | null | undefined
): NbaQuizRosterPlayer[] {
  if (!bundle?.teams) return [];
  const out: NbaQuizRosterPlayer[] = [];
  const seen = new Set<string>();
  for (const [teamId, block] of Object.entries(bundle.teams)) {
    for (const p of block.players ?? []) {
      const playerId = String(p.id ?? "").trim();
      if (!playerId || seen.has(playerId)) continue;
      seen.add(playerId);
      const height = p.height?.trim() || null;
      out.push({
        playerId,
        name: playerCardName(p),
        teamId,
        jerseyNumber: p.jerseyNumber?.trim() || null,
        height,
        heightCm: nbaQuizParseHeightCm(height),
        country: nbaQuizResolveCountry(playerId, p.country),
        college: p.college?.trim() || null,
        draftYear:
          typeof p.draftYear === "number" && Number.isFinite(p.draftYear)
            ? p.draftYear
            : null,
        draftRound:
          typeof p.draftRound === "number" && Number.isFinite(p.draftRound)
            ? p.draftRound
            : null,
        draftNumber:
          typeof p.draftNumber === "number" && Number.isFinite(p.draftNumber)
            ? p.draftNumber
            : null,
        ppg: Number(p.ppg) || 0,
        rpg: Number(p.rpg) || 0,
        apg: Number(p.apg) || 0,
        gp: Number(p.gp) || 0,
      });
    }
  }
  return out;
}

export function nbaQuizRosterNameAliases(p: NbaQuizRosterPlayer): string[] {
  const full = p.name.trim();
  const parts = full.split(/\s+/).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1]! : full;
  return [...new Set([full, last].filter(Boolean))];
}
