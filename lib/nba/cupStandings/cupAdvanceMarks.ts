/**
 * グループ戦完了後の進出印（グループ勝者 / ワイルドカード）。
 * シード投影と同じ規則（勝者 3 + 2 位最良 = WC）。
 */
import { projectConferenceSeeds } from "@/lib/nba/cupBracket/projectCupBracketFromStandings";
import type {
  NbaCupGroupBoard,
  NbaCupStandingsBoard,
} from "./nbaCupStandingsTypes";

export type CupAdvanceMark = "group" | "wildcard";

/** 各チーム 4 試合消化でグループ戦完了とみなす */
function conferenceGroupPlayComplete(groups: NbaCupGroupBoard[]): boolean {
  if (groups.length < 3) return false;
  return groups.every(
    (g) =>
      g.rows.length >= 4 &&
      g.rows.every((r) => r.wins + r.losses >= 4)
  );
}

/**
 * teamId → group（x）/ wildcard（y）。
 * カンファレンスごとにグループ戦が終わってからだけ付ける。
 */
export function resolveCupAdvanceMarks(
  board: NbaCupStandingsBoard | null | undefined
): Readonly<Record<string, CupAdvanceMark>> {
  if (!board?.groups?.length) return {};
  const marks: Record<string, CupAdvanceMark> = {};
  for (const conf of ["east", "west"] as const) {
    const groups = board.groups.filter((g) => g.id.startsWith(`${conf}-`));
    if (!conferenceGroupPlayComplete(groups)) continue;
    const seeds = projectConferenceSeeds(groups);
    if (!seeds) continue;
    for (const s of seeds) {
      marks[s.teamId] = s.seed === 4 ? "wildcard" : "group";
    }
  }
  return marks;
}
