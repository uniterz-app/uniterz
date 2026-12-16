/**
 * キャリア Regular 行の束 → クイズ用キット（パス／推移／同チーム出場）。
 * ingest・クライアント並列取得の共通の組み立て。
 */
import type { NbaPlayerCareerSeasonRow } from "@/lib/predict/nbaPlayerDetailPreviewMocks";
import {
  EMPTY_NBA_QUIZ_CAREER_KIT,
  type NbaQuizCareerKit,
  type NbaQuizCareerMembership,
  type NbaQuizCareerTrail,
} from "./nbaQuizCareerKit";
import type { NbaQuizCareerPathItem } from "./nbaQuizCareerPaths";
import { nbaQuizCareerPathFromSeasons } from "./nbaQuizCareerPathFromSeasons";

export type NbaQuizCareerRowInput = {
  playerId: string;
  playerName: string;
  regular: readonly NbaPlayerCareerSeasonRow[];
};

export function buildNbaQuizCareerKitFromCareers(
  rows: readonly NbaQuizCareerRowInput[]
): NbaQuizCareerKit {
  if (rows.length === 0) return EMPTY_NBA_QUIZ_CAREER_KIT;

  const pathSeen = new Set<string>();
  const paths: NbaQuizCareerPathItem[] = [];
  const trails: NbaQuizCareerTrail[] = [];
  const memberships: NbaQuizCareerMembership[] = [];

  for (const row of rows) {
    const playerId = String(row.playerId ?? "").trim();
    const playerName = String(row.playerName ?? "").trim();
    if (!playerId || !playerName) continue;
    const regular = row.regular ?? [];

    const path = nbaQuizCareerPathFromSeasons({
      playerId,
      playerName,
      regular,
    });
    if (path) {
      const key = `${path.path}::${path.playerIds?.[0] ?? path.id}`;
      if (!pathSeen.has(key)) {
        pathSeen.add(key);
        paths.push(path);
      }
    }

    const withGames = regular
      .filter((r) => r.games >= 15 && Number.isFinite(r.pts))
      .sort((a, b) => a.seasonStart - b.seasonStart);
    const last5 = withGames.slice(-5);
    if (last5.length >= 3) {
      trails.push({
        playerId,
        name: playerName,
        pts: last5.map((r) => ({
          seasonStart: r.seasonStart,
          value: r.pts,
        })),
      });
    }

    const keySet = new Set<string>();
    for (const r of regular) {
      const tid = String(r.teamId ?? "").trim();
      if (!tid || !Number.isFinite(r.seasonStart)) continue;
      if (r.games < 5) continue;
      keySet.add(`${r.seasonStart}:${tid}`);
    }
    if (keySet.size > 0) {
      memberships.push({
        playerId,
        name: playerName,
        keys: [...keySet],
      });
    }
  }

  return { paths, trails, memberships };
}
