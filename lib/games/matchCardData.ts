import type { League } from "@/lib/leagues";
import type { NbaTopScorerCandidate } from "@/lib/nba/topScorer";
import type { SeriesStanding } from "./playoffSeriesUi";
import type { MatchCardTeamRecord } from "./useMatchCardTeamRecords";

export type Status = "scheduled" | "live" | "final";
export type TeamSide = { name: string; colorHex?: string; teamId?: string };

/** Web の画面を読み込まずに共有できる、試合一覧・予想・リザルト用のデータ。 */
export type MatchCardData = {
  id: string;
  league: League;
  season?: string | null;
  seasonPhase?: "preseason" | "regular" | "play_in" | "playoffs" | null;
  venue?: string;
  roundLabel?: string;
  knockout?: boolean;
  broadcastLabels?: string[];
  startAtJst: Date | null;
  status: Status;
  home: TeamSide;
  away: TeamSide;
  score: { home: number; away: number } | null;
  liveClock?: string | null;
  pkScore?: { home: number; away: number } | null;
  seriesStanding?: SeriesStanding | null;
  liveMeta: { period: string; runningTime?: string } | null;
  finalMeta: { ot?: boolean } | null;
  viewPredictionHref: string;
  makePredictionHref: string;
  marketBias?: { homePct: number; awayPct: number };
  predictorCount?: number;
  topScorerCandidates?: NbaTopScorerCandidate[] | null;
  isPickup?: boolean;
  dense?: boolean;
  disableCardMotion?: boolean;
  heavyListEntry?: boolean;
  showMarketBias?: boolean;
  homeRecord?: MatchCardTeamRecord | null;
  awayRecord?: MatchCardTeamRecord | null;
};
