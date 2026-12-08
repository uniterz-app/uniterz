/**
 * トレードマシン — 公開 API から今の噂選手一覧を取る。
 * GET /api/nba/trade-buzz + 所属チームの GET /api/nba/team-detail
 * trade 案は作らない。
 */
import { getUniterzApiBaseUrl } from "../../submitPredictionApi";
import { fetchTeamDetailBundle } from "../../../../../../../lib/nba/teamDetail/fetchTeamDetailClient";
import { CURRENT_NBA_SEASON_KEY } from "../../../../../../../lib/rankings/nbaSeason";
import {
  buildTradeMachineBuzzPlayerRows,
  mapTeamDetailToTradeMachineTeam,
  nbaTradeMachineTeamIdFromAbbr,
  type NbaTradeMachineBuzzPlayerRow,
} from "../../../../../../../lib/predict/nbaTradeMachineLiveKit";
import type { NbaTradeMachineTeamMock } from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { fetchTradeBuzzNative } from "../buzz/fetchTradeBuzzNative";

export type FetchTradeMachineBuzzListResult =
  | {
      ok: true;
      asOfJst: string | null;
      rows: NbaTradeMachineBuzzPlayerRow[];
      teamsById: Record<string, NbaTradeMachineTeamMock>;
    }
  | { ok: false; error: string };

export async function fetchTradeMachineBuzzListNative(): Promise<FetchTradeMachineBuzzListResult> {
  const apiBaseUrl = getUniterzApiBaseUrl();
  if (!apiBaseUrl) {
    return { ok: false, error: "API ベース URL が未設定です" };
  }

  const buzz = await fetchTradeBuzzNative();
  if (!buzz || buzz.notModified || !buzz.payload) {
    return { ok: false, error: "trade-buzz を取得できませんでした" };
  }

  const seasonKey = CURRENT_NBA_SEASON_KEY;
  // 確度順の上位だけ team-detail（全部取ると重い）
  const teamIds: string[] = [];
  const seenTeam = new Set<string>();
  const sorted = [...buzz.payload.items].sort((a, b) => a.rank - b.rank);
  for (const item of sorted) {
    if (item.confidence === "official") continue;
    const tid = nbaTradeMachineTeamIdFromAbbr(item.fromTeamAbbr);
    if (!tid || seenTeam.has(tid)) continue;
    seenTeam.add(tid);
    teamIds.push(tid);
    if (teamIds.length >= 10) break;
  }

  const detailsByTeamId: Record<
    string,
    Awaited<ReturnType<typeof fetchTeamDetailBundle>>
  > = {};
  try {
    await Promise.all(
      teamIds.map(async (teamId) => {
        detailsByTeamId[teamId] = await fetchTeamDetailBundle({
          teamId,
          apiBaseUrl,
          season: seasonKey,
        });
      })
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "team-detail 失敗";
    return { ok: false, error: msg };
  }

  const rows = buildTradeMachineBuzzPlayerRows({
    items: buzz.payload.items,
    detailsByTeamId,
  });

  const teamsById: Record<string, NbaTradeMachineTeamMock> = {};
  const seenRowTeam = new Set<string>();
  for (const row of rows) {
    if (seenRowTeam.has(row.teamId)) continue;
    seenRowTeam.add(row.teamId);
    const detail = detailsByTeamId[row.teamId];
    if (!detail) continue;
    const mapped = mapTeamDetailToTradeMachineTeam(detail);
    if (mapped) teamsById[row.teamId] = mapped;
  }

  return {
    ok: true,
    asOfJst: buzz.payload.asOfJst,
    rows,
    teamsById,
  };
}
