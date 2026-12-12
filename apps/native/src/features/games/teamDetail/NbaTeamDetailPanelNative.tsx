/** Team Detail 再構築 — 参考ダッシュボード UI をそのまま再現（微調整前提） */
import { useEffect, useMemo, useState } from "react";
import PageBannerDockNative from "../../ads/PageBannerDockNative";
import { Animated as RNAnimated, Modal, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import DetailStickyTitleNative, {
  useDetailStickyTitleNative,
} from "../DetailStickyTitleNative";
import DetailTabBarNative from "../DetailTabBarNative";
import { nbaDetailTabLabel, type NbaTeamDetailTab } from "../../../../../../lib/nba/detailTabs";

const TEAM_DETAIL_TABS = ["overview", "games", "roster", "lineup", "office"] as const;
type TeamDetailTab = (typeof TEAM_DETAIL_TABS)[number];

function teamDetailTabLabel(tab: TeamDetailTab): string {
  if (tab === "lineup") return "LINEUP";
  if (tab === "overview") return "TEAM";
  return nbaDetailTabLabel(tab as NbaTeamDetailTab);
}
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  getTeamJerseyPrimaryColor,
  getTeamRosterMarkColor,
  getTeamJerseySecondaryColor,
  getTeamUiAccentColor,
} from "../../../../../../lib/team-colors";
import {
  formatStreakLabel,
  getNbaTeamDetailPreview,
  payrollDisplaySlices,
  type NbaApronStatus,
  type NbaTeamFuturePayrollYear,
  type NbaTeamHeadToHeadEntry,
  type NbaTeamInjuryEntry,
  type NbaTeamMetricWithRank,
  type NbaTeamPayroll,
  type NbaTeamRecentGame,
  type NbaTeamStreak,
  type NbaTeamUpcomingGame,
} from "../../../../../../lib/predict/nbaTeamDetailPreviewMocks";
import {
  formatSalaryUsd,
} from "../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import {
  formatInjuryReturnEstimate,
  injuryReasonLabel,
} from "../../../../../../lib/nba/teamInjuries/injuryReasonDisplay";
import {
  formatTeamInjuryStatus,
  teamInjuryStatusColor,
} from "../../../../../../lib/nba/teamInjuries/injuryStatusDisplay";
import type { NbaTeamPayrollLine } from "../../../../../../lib/predict/nbaTeamDetailPreviewMocks";
import {
  buildFuturePayrollYearsFromLines,
  buildSynchronizedTeamPayrollLines,
  nbaSalaryCapLinesForSeason,
  nbaTwoWaySalaryForSeason,
  resolveApronStatus,
} from "../../../../../../lib/nba/teamPayroll/mapBdlToTeamPayroll";
import { CURRENT_NBA_SEASON_KEY } from "../../../../../../lib/rankings/nbaSeason";
import { getNbaTeamFranchiseInfo } from "../../../../../../lib/nba/teamFranchise/nbaTeamFranchiseInfo";
import { nbaTeamFranchiseUiCopy } from "../../../../../../lib/nba/teamFranchise/nbaTeamFranchiseUiCopy";
import { CyberSlantedSegBarNative } from "../../rankings/CyberSlantedSegBarNative";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";
import {
  MATCH_CARD_BRACKET_LETTER_SPACING_12,
  MATCH_CARD_BRACKET_TEXT,
} from "../matchCardTypography";
import JerseyMarkSvg from "../JerseyMarkSvg";
import NbaFavoriteStarButtonNative from "../NbaFavoriteStarButtonNative";
import { NbaTeamDisciplineSectionNative } from "../NbaDisciplineSectionNative";
import { NbaTeamRosterCardNative } from "../predict/NbaRosterPanelNative";
import NbaTeamHowTheyPlayNative from "./NbaTeamHowTheyPlayNative";
import NbaTeamLineupsNative from "./NbaTeamLineupsNative";
import NbaTeamOnOffNative from "./NbaTeamOnOffNative";
import { NbaTeamOffseasonMovesNative } from "./NbaTeamOffseasonMovesNative";
import { NbaTeamPositionDefenseNative } from "./NbaTeamPositionDefenseNative";
import {
  NbaTeamStatSplitTableNative,
  type NbaTeamStatSplitTableRow,
} from "./NbaTeamStatSplitTableNative";
import type {
  NbaTeamGameLogDetail,
  NbaTeamGameLogDetailGame,
  NbaTeamHeadToHeadStatRow,
} from "../../../../../../lib/nba/teamGameLog/teamGameLogDetail";
import {
  apronStatusLabel,
  draftBadgeHeadline,
  nbaTeamDetailUiCopy,
  type NbaTeamDetailUiCopy,
} from "./nbaTeamDetailUiCopy";
import {
  draftFlexibilityLabel,
  draftPickBodyLines,
  draftPickBodyText,
} from "../../../../../../lib/nba/draftPicks/nbaDraftAssetsUiCopy";
import { draftTextSegmentsWithTeamColors } from "../../../../../../lib/nba/draftPicks/draftTextTeamColors";
import { useLeagueTeamStatsBundle } from "../../../../../../lib/nba/useLeagueTeamStatsBundle";
import { leagueTeamCleanNetRank } from "../../../../../../lib/nba/cleanRatings/leagueTeamCleanRatings";
import {
  formatMetricValue,
  metricValue,
  type NbaLeagueTeamStatRow,
} from "../../../../../../lib/predict/nbaLeagueTeamStatsMocks";
import { fetchLeagueTeamWindow } from "../../../../../../lib/nba/leagueTeamStats/fetchLeagueTeamWindowClient";
import { fillWindowRatingsFromSeasonPace } from "../../../../../../lib/nba/leagueTeamStats/buildTeamWindowRowsFromGameLogs";
import { useNbaTeamDetailLiveOverlay } from "../../../../../../lib/nba/teamDetail/useNbaTeamDetailLiveOverlay";
import type { NbaTeamDetailShapeEdges } from "../../../../../../lib/nba/teamShapes/fetchTeamShapeEdgesClient";
import {
  resolveTeamShapeCondition,
  resolveTeamShapeEdgeKindLabel,
  resolveTeamShapeLabel,
} from "../../../../../../lib/nba/teamShapes/shapeDefs";
import { buildTeamDetailInsights } from "../../../../../../lib/nba/detailInsights/buildTeamDetailInsights";
import {
  DetailIdentityChipRowNative,
  DetailInsightSummaryNative,
} from "../detailInsights/DetailInsightBlocksNative";
import { DetailTrendTableNative } from "../detailInsights/DetailTrendTableNative";
import { DetailScheduleSectionNative } from "../detailInsights/DetailScheduleSectionNative";
import type { DetailTrendDelta } from "../../../../../../lib/nba/detailInsights/detailInsightTypes";
import { playerCardName, type NbaRosterTeamBlock } from "../../../../../../lib/predict/nbaRoster";
import { getUniterzApiBaseUrl } from "../submitPredictionApi";
import NbaGameBoxScoreModalNative from "../live/NbaGameBoxScoreModalNative";
import NbaStatsWindowChipsNative from "../stats/NbaStatsWindowChipsNative";
import {
  filterLogsByWindow,
  nbaStatsWindowId,
  nbaStatsWindowsForLogs,
  type NbaStatsWindow,
} from "../../../../../../lib/nba/nbaStatsWindow";
import { getNbaTeamDraftCapital } from "../../../../../../lib/nba/draftPicks/nbaDraftCapitalData";
import { resolveDraftPickOrigin } from "../../../../../../lib/nba/draftPicks/nbaDraftPickViaTrade";
import type {
  NbaDraftPickEntry,
  NbaTeamDraftCapital,
} from "../../../../../../lib/nba/draftPicks/draftPicksTypes";

type Props = {
  language: string;
  teamId?: string;
  onSelectPlayer?: (playerId: string) => void;
  onSelectTeam?: (teamId: string) => void;
};

const FORM_WIN = "#00F5FF";
const CYBER_TAB_CYAN_DIM = "rgba(0,245,255,0.55)";
const FORM_LOSS = "#FF2D78";
const OXANIUM = "Oxanium_800ExtraBold";
/** 予想入力 `NbaTeamStatsPanelNative` と同じ */
const LEAGUE_RANK_SEGMENTS = 6;
/** PERFORMANCE METRICS — 攻撃=ホットレッド / 守備=アイスブルー */
const METRIC_OFFENSE = "#FF3D5A";
const METRIC_DEFENSE = "#3BA0FF";
const METRIC_OFFENSE_GLOW = "rgba(255,61,90,0.34)";
const METRIC_DEFENSE_GLOW = "rgba(59,160,255,0.34)";
/** キャップ余裕・勝率など「良い」系 */
const POSITIVE_TEAL = "#5cf0b5";

function windowTeamMetric(
  rows: readonly NbaLeagueTeamStatRow[],
  teamId: string,
  metric: "ortg" | "drtg" | "netrtg",
  higherIsBetter: boolean
): { display: string; leagueRank: number } | null {
  const team = rows.find((r) => r.teamId === teamId);
  if (!team) return null;
  const value = metricValue(team, metric);
  if (!Number.isFinite(value)) return null;
  if (metric !== "netrtg" && value <= 0) return null;
  const sorted = [...rows].sort((a, b) => {
    const va = metricValue(a, metric);
    const vb = metricValue(b, metric);
    if (va === vb) return a.teamId.localeCompare(b.teamId);
    return higherIsBetter ? vb - va : va - vb;
  });
  const rank = sorted.findIndex((r) => r.teamId === teamId) + 1;
  return {
    display: formatMetricValue(metric, value),
    leagueRank: rank > 0 ? rank : rows.length,
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return `rgba(255,255,255,${alpha})`;
  const n = parseInt(raw, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** 予想入力と同じ: 順位 1–5 → 6/6 … 26–30 → 1/6 */
function leagueRankSegPct(rank: number | null | undefined): number {
  if (rank == null || !Number.isFinite(rank) || rank < 1) return 0;
  const r = Math.min(30, Math.round(rank));
  const bucket = Math.min(LEAGUE_RANK_SEGMENTS - 1, Math.floor((r - 1) / 5));
  return ((LEAGUE_RANK_SEGMENTS - bucket) / LEAGUE_RANK_SEGMENTS) * 100;
}

function RatingRow({
  label,
  value,
  rank,
  color,
  barAccent,
  replayKey,
}: {
  label: string;
  value: string;
  rank: number;
  color: string;
  barAccent: { border: string; glow: string; bg: string };
  replayKey: string;
}) {
  return (
    <View style={styles.ratingBlock}>
      <View style={styles.ratingTop}>
        <Text style={styles.ratingLabel}>{label}</Text>
        <Text style={[styles.ratingValue, { color }]}>
          {value}{" "}
          <Text style={[styles.ratingRank, { color }]}>
            ({ordinal(rank)})
          </Text>
        </Text>
      </View>
      <CyberSlantedSegBarNative
        pct={leagueRankSegPct(rank)}
        segments={LEAGUE_RANK_SEGMENTS}
        compact
        accent={barAccent}
        forceStatic
        replayKey={replayKey}
      />
    </View>
  );
}

type NetCompareCell = { key: string; value: string; rank: number; strong: boolean };

function NetRatingCompare({
  cells,
  frameColor,
  ui,
}: {
  cells: readonly NetCompareCell[];
  frameColor: string;
  ui: NbaTeamDetailUiCopy;
}) {
  return (
    <View style={styles.netCompare}>
      <Text style={styles.ratingLabel}>NET RATING</Text>
      <View style={styles.netCompareRow}>
        {cells.map((c) => (
          <View
            key={c.key}
            style={[
              styles.netCompareCell,
              { borderColor: c.strong ? CYBER_TAB_CYAN_DIM : frameColor },
            ]}
          >
            <Text style={styles.netCompareKey} numberOfLines={1}>
              {c.key}
            </Text>
            <Text
              style={[
                styles.ratingValue,
                { color: c.strong ? "#00F5FF" : "rgba(255,255,255,0.9)" },
              ]}
            >
              {c.value}{" "}
              <Text style={styles.ratingRank}>({ordinal(c.rank)})</Text>
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.netCompareNote}>{ui.netCompareNote}</Text>
    </View>
  );
}

function SectionHeader({
  title,
  accent,
}: {
  title: string;
  accent: string;
}) {
  return (
    <View style={styles.advTitleRow}>
      <Text style={[styles.advTitle, { color: "rgba(255,255,255,0.75)" }]}>
        {title}
      </Text>
      <View
        style={[
          styles.advTitleLine,
          { backgroundColor: hexToRgba(accent, 0.35) },
        ]}
      />
    </View>
  );
}

function TeamInformationSectionNative({
  teamId,
  accent,
  language,
}: {
  teamId: string;
  accent: string;
  language: string | null | undefined;
}) {
  const info = getNbaTeamFranchiseInfo(teamId);
  if (!info) return null;
  const copy = nbaTeamFranchiseUiCopy(language);
  const frame = hexToRgba(accent, 0.3);
  const rows: { label: string; value: string; colors?: boolean }[] = [
    { label: copy.city, value: info.city },
    { label: copy.arena, value: info.arena },
    { label: copy.conference, value: copy.conferenceLabel(info.conference) },
    { label: copy.division, value: copy.divisionLabel(info) },
    {
      label: copy.headCoach,
      value: copy.personWithSince(info.headCoach, info.headCoachSinceYear),
    },
    {
      label: copy.generalManager,
      value: copy.personWithSince(
        info.generalManager,
        info.generalManagerSinceYear
      ),
    },
    { label: copy.owner, value: info.owner },
    { label: copy.founded, value: String(info.foundedYear) },
    { label: copy.formerNames, value: copy.formerNamesValue(info) },
    { label: copy.championships, value: String(info.championships) },
    { label: copy.lastTitle, value: copy.lastTitleValue(info) },
    {
      label: copy.mascot,
      value: info.mascot?.trim() ? info.mascot : copy.none,
    },
    { label: copy.colors, value: "", colors: true },
  ];

  return (
    <View style={styles.franchiseWrap}>
      <SectionHeader title={copy.sectionTitle} accent={accent} />
      <View style={[styles.franchiseCard, { borderColor: frame }]}>
        {rows.map((row) => (
          <View key={row.label} style={styles.franchiseRow}>
            <Text style={styles.franchiseLabel}>{row.label}</Text>
            {row.colors ? (
              <View style={styles.franchiseColorRow}>
                <View
                  style={[
                    styles.franchiseColorSwatch,
                    { backgroundColor: info.colors.primary },
                  ]}
                />
                {info.colors.secondary ? (
                  <View
                    style={[
                      styles.franchiseColorSwatch,
                      { backgroundColor: info.colors.secondary },
                    ]}
                  />
                ) : null}
              </View>
            ) : (
              <Text style={styles.franchiseValue}>{row.value}</Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

function FormChip({
  result,
  index,
  total,
}: {
  result: "W" | "L";
  index: number;
  total: number;
}) {
  const win = result === "W";
  const last = total > 0 && index === total - 1;
  const t = total <= 1 ? 1 : index / (total - 1);
  const opacity = 0.34 + t * 0.66;
  return (
    <View
      style={[
        styles.formChip,
        { backgroundColor: win ? FORM_WIN : FORM_LOSS, opacity },
        last ? styles.formChipLast : null,
      ]}
    >
      <Text style={styles.formChipText}>{result}</Text>
    </View>
  );
}

export function RecentFormSection({
  games,
  streak,
  accent,
  ui,
  trends = [],
  isJa = false,
}: {
  games: NbaTeamRecentGame[];
  streak: NbaTeamStreak;
  accent: string;
  ui: NbaTeamDetailUiCopy;
  trends?: DetailTrendDelta[];
  isJa?: boolean;
}) {
  const results = games
    .slice(0, 10)
    .reverse()
    .map((g) => g.result);
  const wins = results.filter((r) => r === "W").length;
  const losses = results.length - wins;
  const streakLabel = formatStreakLabel(streak);
  const streakWin = streak.kind === "W";
  const emptyCopy = ui.noData;
  const oppWinPct = last10OpponentWinPct(games);

  return (
    <View style={styles.formSection}>
      <View style={styles.formHeadPress}>
        <Text
          style={[styles.sectionTitleInline, { color: "rgba(255,255,255,0.75)" }]}
        >
          RECENT FORM (LAST 10)
        </Text>
        {results.length > 0 ? (
          <Text
            style={[
              styles.streakBadge,
              streakWin ? styles.streakWin : styles.streakLoss,
            ]}
          >
            {streakLabel}
          </Text>
        ) : null}
      </View>
      {results.length === 0 ? (
        <Text style={styles.injuryEmpty}>{emptyCopy}</Text>
      ) : (
        <View style={styles.formBlock}>
          <View style={styles.formChips}>
            {results.map((r, i) => (
              <FormChip
                key={`f-${i}`}
                result={r}
                index={i}
                total={results.length}
              />
            ))}
          </View>
          <Text style={styles.formRecord}>
            {wins}-{losses}
          </Text>
        </View>
      )}
      {oppWinPct ? (
        <Text style={styles.formOpp}>
          {isJa ? `直近10試合の相手勝率 ${oppWinPct}` : `LAST 10 OPP WIN% ${oppWinPct}`}
        </Text>
      ) : null}
      <DetailTrendTableNative trends={trends} />
    </View>
  );
}

const GAME_LOGS_COLLAPSED = 10;

function last10OpponentWinPct(games: NbaTeamRecentGame[]): string | null {
  const pcts: number[] = [];
  for (const game of games.slice(0, 10)) {
    if (game.oppWinPct == null || !Number.isFinite(game.oppWinPct)) continue;
    pcts.push(game.oppWinPct);
  }
  if (pcts.length === 0) return null;
  const avg = pcts.reduce((sum, pct) => sum + pct, 0) / pcts.length;
  return avg.toFixed(3).replace(/^0/, "");
}

export function GameLogsSection({
  games,
  accent,
  ui,
  language,
  statsWindow: statsWindowProp,
  onStatsWindowChange,
  onSelectPlayer,
  onSelectTeam,
}: {
  /** 新しい順 */
  games: NbaTeamGameLogDetailGame[];
  accent: string;
  ui: NbaTeamDetailUiCopy;
  language: string;
  statsWindow?: NbaStatsWindow;
  onStatsWindowChange?: (next: NbaStatsWindow) => void;
  onSelectPlayer?: (playerId: string) => void;
  onSelectTeam?: (teamId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [boxGameId, setBoxGameId] = useState<string | null>(null);
  const windows = useMemo(() => nbaStatsWindowsForLogs(games), [games]);
  const [innerWindow, setInnerWindow] = useState<NbaStatsWindow>({
    kind: "season",
  });
  const statsWindow = statsWindowProp ?? innerWindow;
  const filtered = useMemo(
    () => filterLogsByWindow(games, statsWindow),
    [games, statsWindow]
  );
  const windowRecord = useMemo(() => {
    let wins = 0;
    let pts = 0;
    let opp = 0;
    for (const g of filtered) {
      if (g.result === "W") wins += 1;
      pts += g.teamScore;
      opp += g.oppScore;
    }
    const n = filtered.length;
    return {
      wins,
      losses: n - wins,
      ppg: n > 0 ? Math.round((pts / n) * 10) / 10 : 0,
      papg: n > 0 ? Math.round((opp / n) * 10) / 10 : 0,
    };
  }, [filtered]);
  const anyOpenable = filtered.some((g) => Boolean(g.gameId));
  const canExpand = filtered.length > GAME_LOGS_COLLAPSED;
  const list =
    expanded || !canExpand ? filtered : filtered.slice(0, GAME_LOGS_COLLAPSED);
  const frame = hexToRgba(accent, 0.3);
  const line = hexToRgba(accent, 0.12);
  const emptyCopy = ui.noData;
  return (
    <View style={styles.schedSection}>
      <SectionHeader
        title={
          list.length === 0
            ? "GAME LOGS"
            : expanded && canExpand
              ? `GAME LOGS (${filtered.length})`
              : `GAME LOGS (${list.length})`
        }
        accent={accent}
      />
      <NbaStatsWindowChipsNative
        windows={windows}
        value={statsWindow}
        onChange={onStatsWindowChange ?? setInnerWindow}
        accent={accent}
        language={language}
      />
      {filtered.length > 0 ? (
        <Text style={[styles.formRecord, { textAlign: "left", minWidth: 0, marginTop: 8 }]}>
          {windowRecord.wins}-{windowRecord.losses}
          {`  ·  ${windowRecord.ppg} PPG  ·  ${windowRecord.papg} PAPG`}
        </Text>
      ) : null}
      {anyOpenable ? (
        <Text style={styles.splitStatsHint}>{ui.gameLogsTapHint}</Text>
      ) : null}
      <View style={[styles.gameList, { borderColor: frame }]}>
        {list.length === 0 ? (
          <View style={styles.gameRow}>
            <Text style={styles.injuryEmpty}>{emptyCopy}</Text>
          </View>
        ) : (
          <>
            <View
              style={[
                styles.gameRow,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: line,
                },
              ]}
            >
              <Text style={[styles.gameDate, styles.gameHead]}>DATE</Text>
              <Text style={[styles.gameVs, styles.gameHead]}>GAME</Text>
              <Text style={[styles.gameScore, styles.gameHead]}>SCORE</Text>
              <Text style={[styles.gameResult, styles.gameHead]}> </Text>
            </View>
            {list.map((g, i) => (
              <Pressable
                key={`${g.dateLabel}-${g.oppAbbr}-${i}`}
                disabled={!g.gameId}
                onPress={() => g.gameId && setBoxGameId(g.gameId)}
                accessibilityRole={g.gameId ? "button" : undefined}
                accessibilityLabel={g.gameId ? `Box score ${g.oppAbbr} ${g.dateLabel}` : undefined}
                style={({ pressed }) => [
                  styles.gameRow,
                  i < list.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: line,
                      }
                    : null,
                  pressed ? { backgroundColor: hexToRgba(accent, 0.1) } : null,
                ]}
              >
                <Text style={styles.gameDate}>{g.dateLabel}</Text>
                <Text style={styles.gameVs} numberOfLines={1}>
                  {g.home ? "vs" : "@"} {g.oppAbbr}
                  {g.b2b ? <Text style={styles.b2bTag}>{"  B2B"}</Text> : null}
                  {g.threeInFour ? <Text style={styles.b2bTag}>{"  3IN4"}</Text> : null}
                </Text>
                <Text style={styles.gameScore}>
                  {g.teamScore}-{g.oppScore}
                </Text>
                <Text
                  style={[
                    styles.gameResult,
                    g.result === "W" ? styles.win : styles.loss,
                  ]}
                >
                  {g.result}
                </Text>
              </Pressable>
            ))}
          </>
        )}
      </View>
      {canExpand ? (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.gameLogsToggle,
            { borderColor: frame },
            pressed ? { backgroundColor: hexToRgba(accent, 0.12) } : null,
          ]}
        >
          <Text style={[styles.gameLogsToggleText, { color: accent }]}>
            {expanded ? ui.showFewerGames : ui.showAllGames(filtered.length)}
          </Text>
        </Pressable>
      ) : null}
      {boxGameId ? (
        <NbaGameBoxScoreModalNative
          gameId={boxGameId}
          language={language}
          onClose={() => setBoxGameId(null)}
          onOpenTeamDetail={
            onSelectTeam
              ? (teamId) => {
                  setBoxGameId(null);
                  onSelectTeam(teamId);
                }
              : undefined
          }
          onOpenPlayerDetail={
            onSelectPlayer
              ? (playerId) => {
                  setBoxGameId(null);
                  onSelectPlayer(playerId);
                }
              : undefined
          }
        />
      ) : null}
    </View>
  );
}

export function InjuriesSection({
  injuries,
  accent,
  ui,
  onSelectPlayer,
}: {
  injuries: NbaTeamInjuryEntry[];
  accent: string;
  ui: NbaTeamDetailUiCopy;
  onSelectPlayer?: (playerId: string) => void;
}) {
  const lang = ui.lang;
  const frame = hexToRgba(accent, 0.35);
  return (
    <View style={styles.schedSection}>
      <SectionHeader title="INJURIES" accent={accent} />
      <View style={[styles.gameList, { borderColor: frame }]}>
        {injuries.length === 0 ? (
          <View style={styles.gameRow}>
            <Text style={styles.injuryEmpty}>
              {ui.noData}
            </Text>
          </View>
        ) : (
          injuries.map((inj, i) => {
            const tone = teamInjuryStatusColor(inj.status);
            const reasonLabel = injuryReasonLabel(inj.reason, lang);
            const returnLabel = formatInjuryReturnEstimate(
              inj.returnEstimate,
              lang,
              inj.returnGameStartMs
            );
            const canOpen = Boolean(onSelectPlayer && inj.playerId);
            return (
              <Pressable
                key={inj.playerId}
                disabled={!canOpen}
                onPress={() => onSelectPlayer?.(inj.playerId)}
                accessibilityRole={canOpen ? "button" : undefined}
                style={({ pressed }) => [
                  styles.injuryRow,
                  i < injuries.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: hexToRgba(accent, 0.12),
                      }
                    : null,
                  pressed && canOpen
                    ? { backgroundColor: "rgba(255,255,255,0.06)" }
                    : null,
                ]}
              >
                <View style={styles.injuryTop}>
                  <Text style={styles.injuryName}>{inj.name}</Text>
                  <Text style={[styles.injuryStatus, { color: tone }]}>
                    {formatTeamInjuryStatus(inj.status, lang)}
                  </Text>
                </View>
                <View style={styles.injuryMeta}>
                  <Text style={styles.injuryReason} numberOfLines={1}>
                    {reasonLabel}
                  </Text>
                  {returnLabel ? (
                    <Text
                      style={[
                        styles.injuryReturn,
                        { color: hexToRgba(tone, 0.85) },
                      ]}
                    >
                      {returnLabel}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

function HeadToHeadSection({
  rows,
  statRows,
  accent,
  ui,
}: {
  rows: NbaTeamHeadToHeadEntry[];
  /** 明細 doc があれば平均スタッツ付きの表 */
  statRows: NbaTeamHeadToHeadStatRow[] | null;
  accent: string;
  ui: NbaTeamDetailUiCopy;
}) {
  const frame = hexToRgba(accent, 0.3);
  const line = hexToRgba(accent, 0.12);
  const emptyCopy = ui.noData;
  if (statRows && statRows.length > 0) {
    return (
      <View style={styles.schedSection}>
        <SectionHeader title="HEAD-TO-HEAD" accent={accent} />
        <Text style={styles.splitStatsHint}>{ui.splitStatsHint}</Text>
        <NbaTeamStatSplitTableNative
          accent={accent}
          rows={statRows.map((r) => ({
            key: r.oppTeamId,
            label: r.oppAbbr,
            row: r,
          }))}
        />
      </View>
    );
  }
  return (
    <View style={styles.schedSection}>
      <SectionHeader title="HEAD-TO-HEAD" accent={accent} />
      <View style={[styles.gameList, { borderColor: frame }]}>
        {rows.length === 0 ? (
          <View style={styles.gameRow}>
            <Text style={styles.injuryEmpty}>{emptyCopy}</Text>
          </View>
        ) : (
          rows.map((row, i) => (
            <View
              key={row.oppTeamId}
              style={[
                styles.gameRow,
                i < rows.length - 1
                  ? {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: line,
                    }
                  : null,
              ]}
            >
              <Text style={[styles.gameVs, { flex: 1 }]}>{row.oppAbbr}</Text>
              <Text style={styles.gameScore}>
                {row.wins}-{row.losses}
              </Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}



function winPctLabel(wins: number, losses: number): string {
  const n = wins + losses;
  if (n <= 0) return ".000";
  return (wins / n).toFixed(3).replace(/^0/, "");
}

function teamSplitTableRows(
  detail: Pick<NbaTeamGameLogDetail, "splits">
): NbaTeamStatSplitTableRow[] {
  const s = detail.splits;
  return [
    { key: "home", label: "HOME", row: s.home },
    { key: "away", label: "AWAY", row: s.away },
    { key: "vsEast", label: "VS EAST", labelColor: "#EF3B24", row: s.vsEast },
    { key: "vsWest", label: "VS WEST", labelColor: "#007AC1", row: s.vsWest },
    { key: "vsOver500", label: "VS .500+", row: s.vsOver500 },
    { key: "vsUnder500", label: "VS SUB-.500", row: s.vsUnder500 },
    { key: "b2b", label: "B2B", row: s.b2b },
    { key: "threeInFour", label: "3IN4", row: s.threeInFour },
  ];
}

function SplitCard({
  label,
  wins,
  losses,
  labelColor,
  accent,
}: {
  label: string;
  wins: number;
  losses: number;
  labelColor?: string;
  accent: string;
}) {
  return (
    <View style={[styles.splitCard, { borderColor: hexToRgba(accent, 0.3) }]}>
      <Text style={[styles.splitLabel, labelColor ? { color: labelColor } : null]}>
        {label}
      </Text>
      <View style={styles.splitValues}>
        <Text style={styles.splitValue}>
          {wins}-{losses}
        </Text>
        <Text style={styles.splitPct}>{winPctLabel(wins, losses)}</Text>
      </View>
    </View>
  );
}

function shapeDeltaPpLabel(deltaWinPct: number): string {
  const pp = Math.round(deltaWinPct * 100);
  return `${pp > 0 ? "+" : ""}${pp}pp`;
}

export function TeamShapeEdgesSectionNative({
  shapeEdges,
  accent,
  lang,
}: {
  shapeEdges: NbaTeamDetailShapeEdges | null;
  accent: string;
  lang: import("../../../../../../lib/i18n/localize").LocalizedLang;
}) {
  if (!shapeEdges) return null;
  const frame = hexToRgba(accent, 0.3);
  return (
    <View style={styles.edgeSection}>
      <View style={styles.advTitleRow}>
        <Text style={[styles.advTitle, { color: "rgba(255,255,255,0.75)" }]}>
          EDGE
        </Text>
        {shapeEdges.fromPriorSeason ? (
          <View
            style={[
              styles.edgeSeasonBadge,
              { borderColor: hexToRgba(accent, 0.35) },
            ]}
          >
            <Text style={styles.edgeSeasonBadgeText}>{shapeEdges.season}</Text>
          </View>
        ) : null}
        <View
          style={[
            styles.advTitleLine,
            { backgroundColor: hexToRgba(accent, 0.35) },
          ]}
        />
      </View>
      {shapeEdges.edges.map((edge) => {
        const strength = edge.kind === "strength";
        const kindColor = strength ? "#00F5FF" : "#FF8A00";
        const kindLabel = resolveTeamShapeEdgeKindLabel(edge.kind, lang);
        return (
          <View
            key={`${edge.kind}-${edge.shapeId}`}
            style={[styles.edgeRow, { borderColor: frame }]}
          >
            <View style={styles.edgeCopy}>
              <View style={styles.edgeLabelRow}>
                <Text style={[styles.edgeKind, { color: kindColor }]}>
                  {kindLabel}
                </Text>
                <Text style={styles.edgeLabel} numberOfLines={1}>
                  {resolveTeamShapeLabel(edge.shapeId, lang, {
                    ja: edge.labelJa,
                    en: edge.labelEn,
                  })}
                </Text>
              </View>
              <Text style={styles.edgeCondition} numberOfLines={2}>
                {resolveTeamShapeCondition(edge.shapeId, lang, {
                  ja: edge.conditionJa,
                  en: edge.conditionEn,
                })}
              </Text>
            </View>
            <View style={styles.edgeStats}>
              <Text style={styles.edgeWhen}>{edge.when}</Text>
              <Text style={[styles.edgeDelta, { color: kindColor }]}>
                {shapeDeltaPpLabel(edge.deltaWinPct)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ApronBadge({
  status,
  lang,
}: {
  status: NbaApronStatus;
  lang: import("../../../../../../lib/i18n/localize").LocalizedLang;
}) {
  let label = apronStatusLabel(status, lang);
  let color = "#00F5FF";
  let bg = "rgba(0,245,255,0.12)";
  let border = "rgba(0,245,255,0.45)";

  switch (status) {
    case "under_cap":
      color = "#00F5FF";
      bg = "rgba(0,245,255,0.12)";
      border = "rgba(0,245,255,0.45)";
      break;
    case "over_cap":
      color = "#D8D8D8";
      bg = "rgba(255,255,255,0.08)";
      border = "rgba(255,255,255,0.3)";
      break;
    case "tax_payer":
      color = "#FFD000";
      bg = "rgba(255,208,0,0.14)";
      border = "rgba(255,208,0,0.5)";
      break;
    case "first_apron":
      color = "#FF8A00";
      bg = "rgba(255,138,0,0.16)";
      border = "rgba(255,138,0,0.55)";
      break;
    case "second_apron":
      color = "#FF2D78";
      bg = "rgba(255,45,120,0.18)";
      border = "rgba(255,45,120,0.6)";
      break;
  }

  return (
    <View style={[styles.apronBadge, { backgroundColor: bg, borderColor: border }]}>
      <Text style={[styles.apronBadgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function PayrollSection({
  payroll,
  rosterBlock,
  accent,
  ui,
}: {
  payroll: NbaTeamPayroll;
  rosterBlock?: NbaRosterTeamBlock | null;
  accent: string;
  ui: NbaTeamDetailUiCopy;
}) {
  const lang = ui.lang;
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(0);
  const frame = hexToRgba(accent, 0.45);

  const seasonKeys = ["2026-27", "2027-28", "2028-29", "2029-30", "2030-31"];

  const seasonsList = seasonKeys.map((sKey, index) => {
    const capInfo = nbaSalaryCapLinesForSeason(sKey);
    const futureYearData =
      index > 0
        ? (payroll.futureYears ?? []).find((fy) => fy.seasonKey === sKey)
        : null;

    const sourceLines = futureYearData ? futureYearData.lines : payroll.lines;
    const linesRaw = buildSynchronizedTeamPayrollLines(
      rosterBlock?.players,
      sourceLines,
      sKey
    );
    const activeFromLines = linesRaw.reduce((s, l) => s + l.salary, 0);
    const deadLines =
      index === 0
        ? payroll.deadLines ?? []
        : futureYearData?.deadLines ?? [];
    const deadMoney =
      index === 0
        ? payroll.deadMoney ??
          deadLines.reduce((s, d) => s + d.salary, 0)
        : futureYearData?.deadMoney ??
          deadLines.reduce((s, d) => s + d.salary, 0);
    const activeSalary =
      index === 0 && payroll.activeSalary != null
        ? payroll.activeSalary
        : futureYearData?.activeSalary != null
          ? futureYearData.activeSalary
          : activeFromLines;
    const totalSalary =
      index === 0 && payroll.totalSalary > 0
        ? payroll.totalSalary
        : futureYearData != null && futureYearData.committedSalary > 0
          ? futureYearData.committedSalary
          : activeSalary + deadMoney;
    const lines =
      totalSalary > 0
        ? linesRaw.map((l) => ({ ...l, share: l.salary / totalSalary }))
        : linesRaw;

    return {
      key: sKey,
      label: sKey,
      isCurrent: index === 0,
      totalSalary,
      activeSalary,
      deadMoney,
      deadLines,
      salaryCap: capInfo.salaryCap,
      taxLine: capInfo.taxLine,
      firstApron: capInfo.firstApron,
      secondApron: capInfo.secondApron,
      capSpace: capInfo.salaryCap - totalSalary,
      taxSpace: capInfo.taxLine - totalSalary,
      firstApronSpace: capInfo.firstApron - totalSalary,
      secondApronSpace: capInfo.secondApron - totalSalary,
      apronStatus: resolveApronStatus(totalSalary, capInfo),
      taxBill: 0,
      guaranteed: totalSalary,
      lines,
      leagueRank: index === 0 ? payroll.leagueRank : null,
    };
  });

  const active = seasonsList[selectedSeasonIdx] ?? seasonsList[0];
  const overCap = active.capSpace < 0;
  const slices = payrollDisplaySlices(active.lines, accent);
  const deadBarShare =
    active.deadMoney > 0 && active.totalSalary > 0
      ? active.deadMoney / active.totalSalary
      : 0;
  const DEAD_BAR = "rgba(255,255,255,0.22)";

  return (
    <View style={styles.payrollWrap}>
      <SectionHeader title="PAYROLL" accent={accent} />

      {/* Year Selection Tabs */}
      <View style={styles.payrollYearTabsRow}>
        {seasonsList.map((s, idx) => {
          const isSelected = idx === selectedSeasonIdx;
          return (
            <Pressable
              key={s.key}
              onPress={() => setSelectedSeasonIdx(idx)}
              style={[
                styles.payrollYearTab,
                isSelected && {
                  borderColor: accent,
                  backgroundColor: hexToRgba(accent, 0.18),
                },
              ]}
            >
              <Text
                style={[
                  styles.payrollYearTabText,
                  isSelected && { color: accent, fontWeight: "800" },
                ]}
              >
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Selected Season Detail Card with Animation */}
      <Animated.View
        key={active.key}
        entering={FadeInDown.duration(200)}
        style={[styles.payrollCard, { borderColor: frame }]}
      >
        <View style={styles.payrollTop}>
          <View style={styles.payrollSalaryBlock}>
            <View style={styles.payrollLabelWithBadge}>
              <Text style={styles.payrollLabel}>
                {active.isCurrent
                  ? ui.totalSalary(active.label)
                  : ui.committedSalary(active.label)}
              </Text>
              <ApronBadge status={active.apronStatus} lang={lang} />
            </View>
            <Text style={styles.payrollSalary}>
              {formatSalaryUsd(active.totalSalary)}
            </Text>
            {active.deadMoney > 0 ? (
              <Text style={styles.payrollActiveDeadMeta}>
                {ui.activeSalaryLabel} {formatSalaryUsd(active.activeSalary)}
                {" · "}
                {ui.deadMoneyLabel} {formatSalaryUsd(active.deadMoney)}
              </Text>
            ) : null}
          </View>
          {active.leagueRank != null && (
            <View style={styles.payrollRankBlock}>
              <Text style={styles.payrollLabel}>RANK</Text>
              <Text style={[styles.payrollRank, { color: "#FFFFFF" }]}>
                #{active.leagueRank}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.payrollMetaRow}>
          <Text style={styles.payrollMeta}>
            CAP {formatSalaryUsd(active.salaryCap)}
          </Text>
          <Text style={[styles.payrollMetaDot, { color: "rgba(255,255,255,0.45)" }]}>
            ·
          </Text>
          <Text style={styles.payrollMeta}>
            TAX LINE {formatSalaryUsd(active.taxLine)}
          </Text>
        </View>

        <View style={styles.payrollMetaRow}>
          <Text style={[styles.payrollMeta, { color: "#FF8A00" }]}>
            1ST APRON {formatSalaryUsd(active.firstApron)}
          </Text>
          <Text style={[styles.payrollMetaDot, { color: "rgba(255,255,255,0.45)" }]}>
            ·
          </Text>
          <Text style={[styles.payrollMeta, { color: "#FF2D78" }]}>
            2ND APRON {formatSalaryUsd(active.secondApron)}
          </Text>
        </View>

        <View style={styles.payrollSpacesRow}>
          {active.firstApronSpace != null && (
            <Text
              style={[
                styles.payrollSpace,
                {
                  color:
                    active.firstApronSpace < 0 ? FORM_LOSS : POSITIVE_TEAL,
                },
              ]}
            >
              {ui.apronSpace1st}{" "}
              {active.firstApronSpace >= 0 ? "+" : ""}
              {formatSalaryUsd(active.firstApronSpace)}
            </Text>
          )}
          {active.secondApronSpace != null && (
            <Text
              style={[
                styles.payrollSpace,
                {
                  color:
                    active.secondApronSpace < 0 ? FORM_LOSS : POSITIVE_TEAL,
                },
              ]}
            >
              {ui.apronSpace2nd}{" "}
              {active.secondApronSpace >= 0 ? "+" : ""}
              {formatSalaryUsd(active.secondApronSpace)}
            </Text>
          )}
        </View>

        {/* Player composition stacked bar */}
        <Text style={styles.payrollBreakdownTitle}>
          {ui.byPlayerCapPct(slices.length)}
        </Text>
        <View style={styles.payrollStackWrap}>
          <View style={styles.payrollStack}>
            {slices.map((s) => (
              <View
                key={s.key}
                style={{
                  flexGrow: Math.max(s.share, 0.02),
                  flexBasis: 0,
                  height: "100%",
                  backgroundColor: s.color,
                }}
              />
            ))}
            {deadBarShare > 0 ? (
              <View
                key="dead-money"
                style={{
                  flexGrow: Math.max(deadBarShare, 0.02),
                  flexBasis: 0,
                  height: "100%",
                  backgroundColor: DEAD_BAR,
                }}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.payrollLines}>
          {slices.length === 0 ? (
            <Text style={styles.injuryEmpty}>
              {ui.noData}
            </Text>
          ) : (
          slices.map((s) => {
            const isTw = s.isTwoWay === true && active.key === CURRENT_NBA_SEASON_KEY;
            const isE10 =
              s.isNonGuaranteed === true &&
              !isTw &&
              active.key === CURRENT_NBA_SEASON_KEY;
            const displaySalary = isTw
              ? nbaTwoWaySalaryForSeason(active.key)
              : s.displaySalary != null && s.displaySalary > 0
                ? s.displaySalary
                : s.salary;
            const capPct =
              !isTw && !isE10 && s.salary > 0 && active.salaryCap > 0
                ? ((s.salary / active.salaryCap) * 100).toFixed(1)
                : null;
            return (
              <View key={s.key} style={styles.payrollLineRow}>
                <View
                  style={[styles.payrollSwatch, { backgroundColor: s.color }]}
                />
                <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={styles.payrollLineName} numberOfLines={1}>
                    {s.label}
                  </Text>
                  {s.option && active.key !== CURRENT_NBA_SEASON_KEY ? (
                    <Text
                      style={{
                        fontSize: 8,
                        fontWeight: "800",
                        color:
                          s.option === "TO"
                            ? "#FFB800"
                            : s.option === "PO"
                            ? "#00F5FF"
                            : "#C084FC",
                        backgroundColor:
                          s.option === "TO"
                            ? "rgba(255,180,0,0.18)"
                            : s.option === "PO"
                            ? "rgba(0,245,255,0.18)"
                            : "rgba(168,85,247,0.18)",
                        paddingHorizontal: 4,
                        paddingVertical: 1,
                        borderRadius: 2,
                        overflow: "hidden",
                      }}
                    >
                      {s.option === "TO"
                        ? "TEAM"
                        : s.option === "PO"
                        ? "PLAYER"
                        : s.option === "MO"
                        ? "MUTUAL"
                        : s.option}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.payrollContractBadgeSlot}>
                  {isTw || isE10 ? (
                    <Text style={styles.payrollContractBadge}>
                      {isTw ? "TW" : "E10"}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.payrollLineSalary}>
                  {displaySalary > 0 ? formatSalaryUsd(displaySalary) : "—"}
                </Text>
                <View style={styles.payrollCapPctBlock}>
                  {capPct !== null ? (
                    <Text style={styles.payrollCapPct}>
                      {capPct}% <Text style={styles.payrollCapPctSub}>CAP</Text>
                    </Text>
                  ) : (
                    <Text style={[styles.payrollCapPctSub, { color: "rgba(255,255,255,0.35)" }]}>—</Text>
                  )}
                </View>
              </View>
            );
          })
          )}
        </View>

        {active.deadLines.length > 0 ? (
          <View style={styles.payrollDeadWrap}>
            <Text style={styles.payrollBreakdownTitle}>
              {ui.deadMoneySection}
            </Text>
            {active.deadLines.map((d) => {
              const capPct =
                d.salary > 0 && active.salaryCap > 0
                  ? ((d.salary / active.salaryCap) * 100).toFixed(1)
                  : null;
              const note = lang === "ja" ? d.noteJa : d.noteEn;
              return (
                <View key={d.playerId} style={styles.payrollLineRow}>
                  <View
                    style={[styles.payrollSwatch, { backgroundColor: DEAD_BAR }]}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.payrollLineName, { color: "rgba(255,255,255,0.8)" }]} numberOfLines={1}>
                      {d.name}
                    </Text>
                    {note ? (
                      <Text style={styles.payrollDeadNote} numberOfLines={1}>
                        {note}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: "800",
                        color: "rgba(255,255,255,0.6)",
                        backgroundColor: "rgba(255,255,255,0.1)",
                        paddingHorizontal: 3,
                        paddingVertical: 1,
                        borderRadius: 2,
                        overflow: "hidden",
                      }}
                    >
                      {ui.deadSalaryBadge}
                    </Text>
                    <Text style={[styles.payrollLineSalary, { color: "rgba(255,255,255,0.65)" }]}>
                      {formatSalaryUsd(d.salary)}
                    </Text>
                  </View>
                  <View style={styles.payrollCapPctBlock}>
                    {capPct !== null ? (
                      <Text style={[styles.payrollCapPct, { color: "rgba(255,255,255,0.7)" }]}>
                        {capPct}% <Text style={styles.payrollCapPctSub}>CAP</Text>
                      </Text>
                    ) : (
                      <Text style={[styles.payrollCapPctSub, { color: "rgba(255,255,255,0.35)" }]}>—</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Option Badges & Contract Legend */}
        <View style={styles.payrollLegendWrap}>
          <Text style={styles.payrollLegendTitle}>
            {ui.contractLegendTitle}
          </Text>
          <View style={styles.payrollLegendList}>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "#FFB800",
                    backgroundColor: "rgba(255,180,0,0.18)",
                  },
                ]}
              >
                TEAM
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.teamOption}
              </Text>
            </View>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "#00F5FF",
                    backgroundColor: "rgba(0,245,255,0.18)",
                  },
                ]}
              >
                PLAYER
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.playerOption}
              </Text>
            </View>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "#C084FC",
                    backgroundColor: "rgba(168,85,247,0.18)",
                  },
                ]}
              >
                MUTUAL
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.mutualOption}
              </Text>
            </View>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "rgba(255,255,255,0.6)",
                    backgroundColor: "rgba(255,255,255,0.1)",
                  },
                ]}
              >
                TW
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.twoWayContract}
              </Text>
            </View>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "rgba(255,255,255,0.6)",
                    backgroundColor: "rgba(255,255,255,0.1)",
                  },
                ]}
              >
                E10
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.exhibit10Contract}
              </Text>
            </View>
            <View style={styles.payrollLegendItem}>
              <Text
                style={[
                  styles.payrollLegendBadge,
                  {
                    color: "rgba(255,255,255,0.6)",
                    backgroundColor: "rgba(255,255,255,0.1)",
                  },
                ]}
              >
                {ui.deadSalaryBadge}
              </Text>
              <Text style={styles.payrollLegendText}>
                {ui.deadSalaryLegend}
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function DraftTeamColoredTextNative({
  text,
  style,
  baseColor = "rgba(255,255,255,0.88)",
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  baseColor?: string;
}) {
  const segs = draftTextSegmentsWithTeamColors(text);
  return (
    <Text style={[{ color: baseColor }, style]}>
      {segs.map((seg, i) => (
        <Text
          key={`${i}-${seg.text.slice(0, 16)}`}
          style={seg.color ? { color: seg.color } : undefined}
        >
          {seg.text}
        </Text>
      ))}
    </Text>
  );
}

export function DraftPicksSection({
  teamId,
  accent,
  ui,
}: {
  teamId: string;
  accent: string;
  ui: NbaTeamDetailUiCopy;
}) {
  const [draftCapital, setDraftCapital] = useState(() => getNbaTeamDraftCapital(teamId));
  const [selectedPick, setSelectedPick] = useState<NbaDraftPickEntry | null>(null);
  const { summary } = draftCapital;
  const frame = hexToRgba(accent, 0.45);

  useEffect(() => {
    let cancelled = false;
    setDraftCapital(getNbaTeamDraftCapital(teamId));
    setSelectedPick(null);
    const base = getUniterzApiBaseUrl().replace(/\/$/, "");
    if (!base) return;
    void fetch(`${base}/api/nba/draft-capital?team=${encodeURIComponent(teamId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; capital?: NbaTeamDraftCapital } | null) => {
        if (cancelled || !json?.ok || !json.capital?.years?.length) return;
        setDraftCapital(json.capital);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [teamId]);

  const flexColor =
    summary.flexibility === "VERY HIGH" || summary.flexibility === "HIGH"
      ? "#00F5FF"
      : summary.flexibility === "MEDIUM"
      ? "#5CF0B5"
      : "#FF2D78";

  return (
    <View style={styles.payrollWrap}>
      <SectionHeader
        title={ui.draftAssetsTitle}
        accent={accent}
      />

      {/* ① Summary (資産サマリー) */}
      <View style={[styles.draftSummaryCardWrap, { borderColor: frame }]}>
        {/* Header row with Flexibility */}
        <View style={styles.draftSummaryHeaderRow}>
          <Text style={styles.draftSummaryMainLabel}>
            {ui.draftSummaryTitle}
          </Text>
          <View style={styles.draftFlexibilityWrap}>
            <Text style={styles.draftFlexibilityLabel}>{ui.flex}</Text>
            <View
              style={[
                styles.draftFlexibilityBadge,
                {
                  backgroundColor: hexToRgba(flexColor, 0.15),
                  borderColor: hexToRgba(flexColor, 0.6),
                },
              ]}
            >
              <Text style={[styles.draftFlexibilityText, { color: flexColor }]}>
                {draftFlexibilityLabel(ui.lang, summary.flexibility)}
              </Text>
            </View>
          </View>
        </View>

        {/* 4 Cards in 2x2 Grid */}
        <View style={styles.draftSummaryGrid2x2}>
          {/* 1st Round */}
          <View style={styles.draftSummaryBox}>
            <Text style={[styles.draftSummaryBoxLabel, { color: "#00F5FF" }]}>
              {ui.firstRound}
            </Text>
            <View style={styles.draftSummaryBoxValRow}>
              <Text style={styles.draftSummaryBoxVal}>{summary.total1st}</Text>
              <Text style={styles.draftSummaryBoxUnit}>{ui.picksUnit}</Text>
            </View>
            <Text style={styles.draftSummaryBoxSub}>
              {ui.guar}
              <Text style={styles.draftSummaryBoxSubBold}>{summary.guaranteed1st}</Text>
              {ui.cond}
              <Text style={[styles.draftSummaryBoxSubBold, { color: "#FFB800" }]}>
                {summary.conditional1st}
              </Text>
            </Text>
          </View>

          {/* 2nd Round */}
          <View style={styles.draftSummaryBox}>
            <Text style={styles.draftSummaryBoxLabel}>
              {ui.secondRound}
            </Text>
            <View style={styles.draftSummaryBoxValRow}>
              <Text style={styles.draftSummaryBoxVal}>{summary.total2nd}</Text>
              <Text style={styles.draftSummaryBoxUnit}>{ui.picksUnit}</Text>
            </View>
            <Text style={styles.draftSummaryBoxSub}>
              {ui.guar}
              <Text style={styles.draftSummaryBoxSubBold}>{summary.guaranteed2nd}</Text>
              {ui.cond}
              <Text style={[styles.draftSummaryBoxSubBold, { color: "#FFB800" }]}>
                {summary.conditional2nd}
              </Text>
            </Text>
          </View>

          {/* Swap Rights */}
          <View style={styles.draftSummaryBox}>
            <Text style={[styles.draftSummaryBoxLabel, { color: "#FFB800" }]}>
              {ui.swapRights}
            </Text>
            <View style={styles.draftSummaryBoxValRow}>
              <Text style={[styles.draftSummaryBoxVal, { color: "#FFB800" }]}>
                {summary.swapRights}
              </Text>
              <Text style={styles.draftSummaryBoxUnit}>{ui.swapsUnit}</Text>
            </View>
            <Text style={styles.draftSummaryBoxSub}>
              {ui.favorableSwap}
            </Text>
          </View>

          {/* Outgoing */}
          <View style={styles.draftSummaryBox}>
            <Text style={[styles.draftSummaryBoxLabel, { color: "#FF2D78" }]}>
              {ui.outgoing}
            </Text>
            <View style={styles.draftSummaryBoxValRow}>
              <Text style={[styles.draftSummaryBoxVal, { color: "#FF2D78" }]}>
                {summary.outgoingPicks}
              </Text>
              <Text style={styles.draftSummaryBoxUnit}>{ui.picksUnit}</Text>
            </View>
            <Text style={styles.draftSummaryBoxSub}>
              {ui.tradedAway}
            </Text>
          </View>
        </View>
      </View>

      {/* ② Year-by-Year Timeline (年別タイムライン) */}
      <View style={[styles.draftListCard, { borderColor: frame }]}>
        <View style={styles.draftTimelineHeaderRow}>
          <Text style={styles.draftTimelineHeaderTitle}>
            {ui.picksTimeline}
          </Text>
          <View style={styles.draftLegendRow}>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#00F5FF" }]} />
              <Text style={styles.draftLegendText}>{ui.legendOwn}</Text>
            </View>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#5CF0B5" }]} />
              <Text style={styles.draftLegendText}>{ui.legendFrom}</Text>
            </View>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#FFB800" }]} />
              <Text style={styles.draftLegendText}>SWAP</Text>
            </View>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#B388FF" }]} />
              <Text style={styles.draftLegendText}>{ui.legendProt}</Text>
            </View>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#FF2D78" }]} />
              <Text style={styles.draftLegendText}>{ui.legendOut}</Text>
            </View>
            <View style={styles.draftLegendItem}>
              <View style={[styles.draftLegendDot, { backgroundColor: "#FF503C" }]} />
              <Text style={styles.draftLegendText}>{ui.legendForfeit}</Text>
            </View>
          </View>
        </View>

        {draftCapital.years.map((y) => {
          return (
            <View key={y.year} style={styles.draftYearRow}>
              {/* Year Column */}
              <View style={styles.draftYearCol}>
                <Text style={styles.draftYearText}>{y.year}</Text>
              </View>

              {/* Picks Column */}
              <View style={styles.draftPicksCol}>
                {/* 1st Round */}
                <View style={styles.draftRoundGroup}>
                  <Text style={styles.draftRoundLabel}>1ST</Text>
                  <View style={styles.draftChipsWrap}>
                    {y.firstRound.length === 0 ? (
                      <View style={[styles.draftChip, styles.draftChipNone]}>
                        <Text style={styles.draftChipTextNone}>
                          {ui.none}
                        </Text>
                      </View>
                    ) : (
                      y.firstRound.map((p) => {
                        return renderNativePickChip(p, ui, () => setSelectedPick(p));
                      })
                    )}
                  </View>
                </View>

                {/* 2nd Round */}
                <View style={styles.draftRoundGroup}>
                  <Text style={[styles.draftRoundLabel, { color: "rgba(255,255,255,0.4)" }]}>
                    2ND
                  </Text>
                  <View style={styles.draftChipsWrap}>
                    {y.secondRound.length === 0 ? (
                      <View style={[styles.draftChip, styles.draftChipNone]}>
                        <Text style={styles.draftChipTextNone}>
                          {ui.none}
                        </Text>
                      </View>
                    ) : (
                      y.secondRound.map((p) => {
                        return renderNativePickChip(p, ui, () => setSelectedPick(p));
                      })
                    )}
                  </View>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* ③ タップで開く詳細モーダル */}
      <Modal
        visible={!!selectedPick}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPick(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSelectedPick(null)}
        >
          <Pressable
            style={styles.draftModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            {selectedPick && (
              <>
                {/* Modal Header */}
                <View style={styles.draftModalHeader}>
                  <View style={styles.draftModalHeaderTitles}>
                    <Text style={styles.draftModalSubTitle}>
                      {selectedPick.year} NBA DRAFT •{" "}
                      {selectedPick.round === 1 ? "1ST ROUND" : "2ND ROUND"}
                    </Text>
                    <DraftTeamColoredTextNative
                      text={draftPickBodyText(
                        ui.lang,
                        selectedPick.detailsJa,
                        selectedPick.detailsEn
                      )}
                      style={styles.draftModalMainTitle}
                      baseColor="#FFFFFF"
                    />
                  </View>
                  <Pressable
                    hitSlop={8}
                    onPress={() => setSelectedPick(null)}
                    style={styles.draftModalCloseBtn}
                  >
                    <Text style={styles.draftModalCloseText}>✕</Text>
                  </Pressable>
                </View>

                {/* Badge tags */}
                <View style={styles.draftModalTagRow}>
                  {selectedPick.badgeType && (
                    <View style={styles.draftModalTagBadge}>
                      <DraftTeamColoredTextNative
                        text={draftBadgeHeadline(
                          selectedPick.badgeType,
                          ui,
                          selectedPick
                        )}
                        style={styles.draftModalTagBadgeText}
                        baseColor="rgba(255,255,255,0.9)"
                      />
                    </View>
                  )}
                  {selectedPick.protection && (
                    <View style={styles.draftModalTagBadge}>
                      <Text
                        style={[
                          styles.draftModalTagBadgeText,
                          { color: "rgba(255,255,255,0.75)" },
                        ]}
                      >
                        {selectedPick.protection}
                      </Text>
                    </View>
                  )}
                </View>

                {(() => {
                  const origin = resolveDraftPickOrigin(selectedPick);
                  const body = draftPickBodyText(
                    ui.lang,
                    origin.textJa,
                    origin.textEn
                  );
                  return (
                    <View style={styles.draftModalBodyBox}>
                      <Text style={styles.draftModalBodyLabel}>
                        {draftPickBodyText(
                          ui.lang,
                          origin.labelJa,
                          origin.labelEn
                        )}
                      </Text>
                      {body.length > 0 ? (
                        <DraftTeamColoredTextNative
                          text={body}
                          style={styles.draftOriginBodyText}
                        />
                      ) : (
                        <Text style={styles.draftOriginBodyText}>
                          {ui.noOrigin}
                        </Text>
                      )}
                    </View>
                  );
                })()}

                {/* Conditions list */}
                <View style={styles.draftModalBodyBox}>
                  <Text style={styles.draftModalBodyLabel}>
                    {ui.conditionsTitle}
                  </Text>
                  {(() => {
                    const lines = draftPickBodyLines(
                      ui.lang,
                      selectedPick.conditionsJa,
                      selectedPick.conditionsEn
                    );
                    if (lines.length > 0) {
                      return lines.map((c, idx) => (
                        <View key={idx} style={styles.draftConditionItem}>
                          <Text style={styles.draftConditionBullet}>•</Text>
                          <DraftTeamColoredTextNative
                            text={c}
                            style={styles.draftConditionText}
                          />
                        </View>
                      ));
                    }
                    const fallback = draftPickBodyText(
                      ui.lang,
                      selectedPick.detailsJa,
                      selectedPick.detailsEn
                    );
                    return fallback ? (
                      <DraftTeamColoredTextNative
                        text={fallback}
                        style={styles.draftConditionText}
                        baseColor="rgba(255,255,255,0.7)"
                      />
                    ) : (
                      <Text style={styles.draftConditionText}>
                        {ui.noExtraProtection}
                      </Text>
                    );
                  })()}
                </View>

                {/* Close Button */}
                <Pressable
                  style={styles.draftModalActionBtn}
                  onPress={() => setSelectedPick(null)}
                >
                  <Text style={styles.draftModalActionBtnText}>
                    {ui.close}
                  </Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function renderNativePickChip(
  p: NbaDraftPickEntry,
  ui: NbaTeamDetailUiCopy,
  onPress: () => void
) {
  const badgeType = p.badgeType ?? "own";
  const isForfeited =
    p.kind === "forfeited" || badgeType === "forfeited";
  const isOutgoing =
    !isForfeited &&
    (p.kind === "outgoing" || p.isOutgoing || badgeType === "outgoing");
  const isSwap = p.kind.startsWith("swap") || p.isSwap || badgeType === "swap";
  const isProt = badgeType === "prot" || (p.protection && p.protection.toLowerCase() !== "unprotected");
  const isFrom = badgeType === "from" || (!isSwap && !isProt && !isOutgoing && !isForfeited && !!p.fromTeamId);

  let bg = "rgba(0,245,255,0.08)";
  let border = "rgba(0,245,255,0.35)";
  let color = "#00F5FF";
  let tagBg = "rgba(0,245,255,0.2)";
  let tagText = ui.tagOwn;

  if (isForfeited) {
    bg = "rgba(255,80,60,0.08)";
    border = "rgba(255,80,60,0.4)";
    color = "#FF503C";
    tagBg = "rgba(255,80,60,0.22)";
    tagText = ui.tagForfeit;
  } else if (isOutgoing) {
    bg = "rgba(255,45,120,0.06)";
    border = "rgba(255,45,120,0.3)";
    color = "#FF2D78";
    tagBg = "rgba(255,45,120,0.2)";
    tagText = ui.tagOut;
  } else if (isSwap) {
    bg = "rgba(255,184,0,0.08)";
    border = "rgba(255,184,0,0.4)";
    color = "#FFB800";
    tagBg = "rgba(255,184,0,0.2)";
    tagText = "SWAP";
  } else if (isProt) {
    bg = "rgba(179,136,255,0.08)";
    border = "rgba(179,136,255,0.4)";
    color = "#B388FF";
    tagBg = "rgba(179,136,255,0.2)";
    tagText = p.protectionTag ?? ui.tagProt;
  } else if (isFrom) {
    bg = "rgba(92,240,181,0.08)";
    border = "rgba(92,240,181,0.4)";
    color = "#5CF0B5";
    tagBg = "rgba(92,240,181,0.2)";
    tagText = p.fromTeamId ? `FROM ${p.fromTeamId}` : ui.tagFrom;
  }

  const label =
    draftPickBodyText(ui.lang, p.shortLabelJa, p.shortLabelEn) ||
    draftPickBodyText(ui.lang, p.detailsJa, p.detailsEn);

  return (
    <Pressable
      key={p.id}
      onPress={onPress}
      style={[
        styles.draftChip,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: isOutgoing || isForfeited ? 0.65 : 1,
        },
      ]}
    >
      <View style={[styles.draftKindTag, { backgroundColor: tagBg }]}>
        <Text style={[styles.draftKindTagText, { color: color }]}>
          {tagText}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.draftChipText,
          {
            color: color,
            textDecorationLine: isOutgoing || isForfeited ? "line-through" : "none",
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function NbaTeamDetailPanelNative({
  language,
  teamId,
  onSelectPlayer,
  onSelectTeam,
}: Props) {
  const ui = nbaTeamDetailUiCopy(language);
  const lang = ui.lang;
  const isJa = lang === "ja";
  const insets = useSafeAreaInsets();
  const sticky = useDetailStickyTitleNative();
  const [tab, setTab] = useState<TeamDetailTab>("overview");
  const selectTab = (next: TeamDetailTab) => {
    sticky.scrollToTabs();
    setTab(next);
  };
  const { bundle } = useLeagueTeamStatsBundle({
    apiBaseUrl: getUniterzApiBaseUrl(),
  });
  const baseDetail = useMemo(
    () => getNbaTeamDetailPreview(teamId, bundle),
    [teamId, bundle]
  );
  const {
    detail,
    aceOut,
    shapeEdges,
    gameLogDetail,
    positionDefense,
    offseasonMoves,
    discipline,
    hasFetchError,
  } = useNbaTeamDetailLiveOverlay({
      teamId: baseDetail.teamId,
      apiBaseUrl: getUniterzApiBaseUrl(),
      base: baseDetail,
    });
  const teamInsights = useMemo(
    () =>
      buildTeamDetailInsights({
        detail,
        seasonRows: bundle.season,
        seasonRow: bundle.season.find((r) => r.teamId === detail.teamId),
        last10Row: bundle.last10.find((r) => r.teamId === detail.teamId),
        aceOut,
        positionDefense,
      }),
    [detail, bundle.season, bundle.last10, aceOut, positionDefense]
  );
  const jerseyPrimary = getTeamJerseyPrimaryColor("nba", detail.teamId);
  const jerseySecondary = getTeamJerseySecondaryColor("nba", detail.teamId);
  /** 枠・文字用（暗いチーム色も読める） */
  const accent = getTeamUiAccentColor("nba", detail.teamId);
  const bottomPad = Math.max(12, insets.bottom);
  const dividerColor = hexToRgba(accent, 0.22);
  const frameColor = hexToRgba(accent, 0.4);

  const logGames = gameLogDetail?.games.length
    ? gameLogDetail.games
    : detail.recentGames;
  const statsWindows = useMemo(
    () => nbaStatsWindowsForLogs(logGames),
    [logGames]
  );
  const [statsWindow, setStatsWindow] = useState<NbaStatsWindow>({
    kind: "season",
  });
  const [windowRows, setWindowRows] = useState<NbaLeagueTeamStatRow[] | null>(
    null
  );
  const useWindowRows = statsWindow.kind !== "season";
  const windowId = nbaStatsWindowId(statsWindow);

  useEffect(() => {
    if (!useWindowRows) {
      setWindowRows(null);
      return;
    }
    let cancelled = false;
    const abort = new AbortController();
    void fetchLeagueTeamWindow({
      apiBaseUrl: getUniterzApiBaseUrl(),
      season: CURRENT_NBA_SEASON_KEY,
      window: statsWindow,
      signal: abort.signal,
    })
      .then((payload) => {
        if (cancelled) return;
        setWindowRows(
          fillWindowRatingsFromSeasonPace(payload.rows, bundle.season)
        );
      })
      .catch(() => {
        if (!cancelled) setWindowRows([]);
      });
    return () => {
      cancelled = true;
      abort.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useWindowRows, windowId, bundle.season]);

  const seasonMetrics = detail.metrics.season;
  const windowReady = Boolean(
    useWindowRows && windowRows && windowRows.length > 0
  );
  const windowOrtg = windowReady
    ? windowTeamMetric(windowRows ?? [], detail.teamId, "ortg", true)
    : null;
  const windowDrtg = windowReady
    ? windowTeamMetric(windowRows ?? [], detail.teamId, "drtg", false)
    : null;
  const windowNetr = windowReady
    ? windowTeamMetric(windowRows ?? [], detail.teamId, "netrtg", true)
    : null;
  const ortg = windowReady
    ? windowOrtg
    : seasonMetrics.find((m) => m.id === "ortg");
  const drtg = windowReady
    ? windowDrtg
    : seasonMetrics.find((m) => m.id === "drtg");
  const netrtg = windowReady
    ? windowNetr
    : seasonMetrics.find((m) => m.id === "netrtg");
  const leagueRow = bundle.season.find((r) => r.teamId === detail.teamId);
  const cleanNetRank = windowReady
    ? null
    : leagueTeamCleanNetRank(bundle.season, detail.teamId);

  const confLine =
    detail.conference === "east"
      ? "EASTERN CONFERENCE"
      : "WESTERN CONFERENCE";

  const winPctText = detail.season.winPct.toFixed(3).replace(/^0/, "");
  /** プレシーズン（レギュラー 0 試合）は順位を出さない */
  const seasonNotStarted = detail.season.wins + detail.season.losses === 0;
  return (
    <View style={styles.root}>
    <RNAnimated.ScrollView
      ref={sticky.scrollRef}
      style={styles.root}
      contentContainerStyle={[styles.pad, { paddingBottom: bottomPad + 196 }]}
      showsVerticalScrollIndicator={false}
      onScroll={sticky.onScroll}
      scrollEventThrottle={16}
    >
      <View style={styles.panel} onLayout={sticky.onPanelLayout}>
        
        {hasFetchError ? (
          <Text style={{ color: "rgba(255,255,255,0.65)", fontSize: 11, fontWeight: "700", marginBottom: 8 }}>
            {ui.fetchError}
          </Text>
        ) : null}
{/* HEADER */}
        <View
          style={[styles.headerCard, { borderColor: accent }]}
          onLayout={sticky.onHeroLayout}
        >
          <View style={styles.header}>
            <View style={styles.jerseyFrame}>
              <JerseyMarkSvg
                accent={jerseyPrimary}
                accentEnd={jerseySecondary}
                size={56}
              />
            </View>
            <View style={styles.headerText}>
              <Text
                style={[styles.confSeed, { color: "rgba(255,255,255,0.85)" }]}
                numberOfLines={1}
              >
                {confLine}
              </Text>
              <Text style={styles.city} numberOfLines={1}>
                {detail.cityEn.toUpperCase()}
              </Text>
              <Text style={styles.nick} numberOfLines={1}>
                {detail.nickEn.toUpperCase()}
              </Text>
            </View>
            <View style={styles.headerSideCol}>
              <NbaFavoriteStarButtonNative
                kind="team"
                teamId={detail.teamId}
                language={isJa ? "ja" : "en"}
              />
            </View>
          </View>

          <View style={styles.recordRankRow}>
            <View
              style={[styles.recordRankCard, { borderColor: frameColor }]}
            >
              <Text style={styles.recordRankLabel}>RECORD</Text>
              <View style={styles.recordRankValues}>
                <Text style={styles.recordRankPrimary}>
                  {detail.season.wins}-{detail.season.losses}
                </Text>
                <Text style={[styles.recordRankAccent, { color: "#FFFFFF" }]}>
                  {winPctText}
                </Text>
              </View>
            </View>
            <View
              style={[styles.recordRankCard, { borderColor: frameColor }]}
            >
              <Text style={styles.recordRankLabel}>RANK</Text>
              <View style={styles.recordRankValues}>
                <Text style={[styles.recordRankPrimary, { color: "#FFFFFF" }]}>
                  {seasonNotStarted
                    ? "--"
                    : `#${String(detail.conferenceRank).padStart(2, "0")}`}
                </Text>
                {seasonNotStarted ? null : (
                  <Text style={styles.recordRankAccentMuted}>Seed</Text>
                )}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.detailTabs} onLayout={sticky.onTabsLayout}>
          <DetailTabBarNative
            tabs={TEAM_DETAIL_TABS}
            labelOf={teamDetailTabLabel}
            active={tab}
            onChange={selectTab}
            accent={accent}
          />
        </View>

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        {tab === "overview" ? (
          <>
        {teamInsights.summary ? (
          <>
            <DetailInsightSummaryNative
              text={isJa ? teamInsights.summary.linesJa : teamInsights.summary.linesEn}
            />
            <View style={{ height: 10 }} />
            <DetailIdentityChipRowNative
              chips={teamInsights.identity}
              accent={accent}
              title="TEAM IDENTITY"
              language={lang}
            />
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
          </>
        ) : teamInsights.identity.length > 0 ? (
          <>
            <DetailIdentityChipRowNative
              chips={teamInsights.identity}
              accent={accent}
              title="TEAM IDENTITY"
              language={lang}
            />
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
          </>
        ) : null}

        <InjuriesSection
          injuries={detail.injuries}
          accent={accent}
          ui={ui}
          onSelectPlayer={onSelectPlayer}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <SectionHeader title="PERFORMANCE METRICS" accent={accent} />
        <View style={{ marginBottom: 10 }}>
          <NbaStatsWindowChipsNative
            windows={statsWindows}
            value={statsWindow}
            onChange={setStatsWindow}
            accent={accent}
            language={language}
          />
        </View>
        <View style={[styles.perfCard, { borderColor: frameColor }]}>
          {ortg ? (
            <RatingRow
              label="OFFENSIVE RATING"
              value={ortg.display}
              rank={ortg.leagueRank}
              color={METRIC_OFFENSE}
              barAccent={{
                border: METRIC_OFFENSE,
                glow: METRIC_OFFENSE_GLOW,
                bg: METRIC_OFFENSE,
              }}
              replayKey={`${detail.teamId}-ortg`}
            />
          ) : null}
          {drtg ? (
            <RatingRow
              label="DEFENSIVE RATING"
              value={drtg.display}
              rank={drtg.leagueRank}
              color={METRIC_DEFENSE}
              barAccent={{
                border: METRIC_DEFENSE,
                glow: METRIC_DEFENSE_GLOW,
                bg: METRIC_DEFENSE,
              }}
              replayKey={`${detail.teamId}-drtg`}
            />
          ) : null}
          {netrtg && windowReady ? (
            <RatingRow
              label="NET RATING"
              value={netrtg.display}
              rank={netrtg.leagueRank}
              color={POSITIVE_TEAL}
              barAccent={{
                border: POSITIVE_TEAL,
                glow: "rgba(92,240,181,0.34)",
                bg: POSITIVE_TEAL,
              }}
              replayKey={`${detail.teamId}-netrtg-window`}
            />
          ) : netrtg && leagueRow && cleanNetRank != null ? (
            <NetRatingCompare
              cells={[
                { key: ui.netCompareAll, value: netrtg.display, rank: netrtg.leagueRank, strong: false },
                {
                  key: ui.netCompareClean,
                  value: formatMetricValue("cleanNet", leagueRow.cleanNet),
                  rank: cleanNetRank,
                  strong: true,
                },
                ...(
                  [
                    ["cleanAdjNet", ui.netCompareAdj],
                    ["cleanNetL10", ui.netCompareL10],
                  ] as const
                ).flatMap(([metric, key]) => {
                  const rank = leagueTeamCleanNetRank(bundle.season, detail.teamId, metric);
                  return rank != null
                    ? [{ key, value: formatMetricValue(metric, leagueRow[metric]), rank, strong: true }]
                    : [];
                }),
              ]}
              frameColor={frameColor}
              ui={ui}
            />
          ) : null}
        </View>

        {positionDefense ? (
          <>
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
            <NbaTeamPositionDefenseNative
              teamId={detail.teamId}
              defense={positionDefense}
              accent={accent}
              ui={ui}
            />
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <NbaTeamHowTheyPlayNative
          teamId={detail.teamId}
          accent={accent}
          language={language}
          bundle={bundle}
          rows={windowReady ? windowRows ?? [] : undefined}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <SectionHeader title="SPLITS" accent={accent} />
        <View style={styles.splitRow}>
          <SplitCard
            label="HOME"
            wins={detail.homeAwaySplit.home.wins}
            losses={detail.homeAwaySplit.home.losses}
            accent={accent}
          />
          <SplitCard
            label="AWAY"
            wins={detail.homeAwaySplit.away.wins}
            losses={detail.homeAwaySplit.away.losses}
            accent={accent}
          />
        </View>
        <View style={[styles.splitRow, { marginTop: 8 }]}>
          <SplitCard
            label="VS EAST"
            wins={detail.conferenceSplit.vsEast.wins}
            losses={detail.conferenceSplit.vsEast.losses}
            labelColor="#EF3B24"
            accent={accent}
          />
          <SplitCard
            label="VS WEST"
            wins={detail.conferenceSplit.vsWest.wins}
            losses={detail.conferenceSplit.vsWest.losses}
            labelColor="#007AC1"
            accent={accent}
          />
        </View>
        <View style={[styles.splitRow, { marginTop: 8 }]}>
          <SplitCard
            label="VS .500+"
            wins={detail.strengthSplit.vsOver500.wins}
            losses={detail.strengthSplit.vsOver500.losses}
            accent={accent}
          />
          <SplitCard
            label="VS SUB-.500"
            wins={detail.strengthSplit.vsUnder500.wins}
            losses={detail.strengthSplit.vsUnder500.losses}
            accent={accent}
          />
        </View>
        {gameLogDetail ? (
          <>
            <View style={[styles.splitRow, { marginTop: 8 }]}>
              <SplitCard
                label="B2B"
                wins={gameLogDetail.splits.b2b.wins}
                losses={gameLogDetail.splits.b2b.losses}
                accent={accent}
              />
              <SplitCard
                label="3IN4"
                wins={gameLogDetail.splits.threeInFour.wins}
                losses={gameLogDetail.splits.threeInFour.losses}
                accent={accent}
              />
            </View>
            <Text style={[styles.splitStatsHint, { marginTop: 12 }]}>
              {ui.splitStatsHint}
            </Text>
            <NbaTeamStatSplitTableNative
              accent={accent}
              rows={teamSplitTableRows(gameLogDetail)}
            />
          </>
        ) : null}

        {shapeEdges ? (
          <>
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
            <TeamShapeEdgesSectionNative
              shapeEdges={shapeEdges}
              accent={accent}
              lang={lang}
            />
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />
        <NbaTeamOnOffNative teamId={detail.teamId} isJa={isJa} onSelectPlayer={onSelectPlayer} />
          </>
        ) : null}

        {tab === "games" ? (
          <>
        <View style={[styles.sectionCard, { borderColor: frameColor }]}>
          <RecentFormSection
            games={detail.recentGames}
            streak={detail.streak}
            accent={accent}
            ui={ui}
            trends={teamInsights.trends}
            isJa={isJa}
          />
        </View>

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <GameLogsSection
          games={logGames}
          accent={accent}
          ui={ui}
          language={language}
          statsWindow={statsWindow}
          onStatsWindowChange={setStatsWindow}
          onSelectPlayer={onSelectPlayer}
          onSelectTeam={onSelectTeam}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <HeadToHeadSection
          rows={detail.headToHead}
          statRows={gameLogDetail?.headToHead ?? null}
          accent={accent}
          ui={ui}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <DetailScheduleSectionNative
          upcomingGames={detail.upcomingGames}
          scheduleDifficulty={teamInsights.scheduleDifficulty}
          accent={accent}
          language={lang}
          onSelectTeam={onSelectTeam}
        />
          </>
        ) : null}

        {tab === "roster" ? (
          <>
        <SectionHeader title="ROSTER" accent={accent} />
        <View style={[styles.rosterFrame, { borderColor: frameColor }]}>
          <NbaTeamRosterCardNative
            block={detail.rosterBlock}
            onPlayerPress={(player) =>
              onSelectPlayer?.(String(player.id))
            }
          />
        </View>

        {offseasonMoves ? (
          <>
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
            <NbaTeamOffseasonMovesNative
              moves={offseasonMoves}
              accent={accent}
              language={language}
              onSelectPlayer={onSelectPlayer}
            />
          </>
        ) : null}

        {discipline ? (
          <>
            <View style={[styles.divider, { backgroundColor: dividerColor }]} />
            <NbaTeamDisciplineSectionNative
              teamId={detail.teamId}
              initial={discipline}
              accent={accent}
              isJa={isJa}
              lang={lang}
              onPlayerPress={onSelectPlayer}
            />
          </>
        ) : null}
          </>
        ) : null}

        {tab === "lineup" ? (
          <NbaTeamLineupsNative teamId={detail.teamId} isJa={isJa} accent={accent} />
        ) : null}

        {tab === "office" ? (
          <>
        <PayrollSection
          payroll={detail.payroll}
          rosterBlock={detail.rosterBlock}
          accent={accent}
          ui={ui}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <DraftPicksSection
          teamId={detail.teamId}
          accent={accent}
          ui={ui}
        />

        <View style={[styles.divider, { backgroundColor: dividerColor }]} />

        <TeamInformationSectionNative
          teamId={detail.teamId}
          accent={accent}
          language={language}
        />
          </>
        ) : null}

        <Text
          style={[styles.footerAsOf, { color: "rgba(255,255,255,0.4)" }]}
        >
          {detail.asOfLabel}
        </Text>
      </View>
    </RNAnimated.ScrollView>
    <DetailStickyTitleNative
      scrollY={sticky.scrollY}
      threshold={sticky.threshold}
      title={`${detail.cityEn} ${detail.nickEn}`.toUpperCase()}
      accent={getTeamRosterMarkColor("nba", detail.teamId)}
      pinned={sticky.pinned}
    >
      <DetailTabBarNative
        tabs={TEAM_DETAIL_TABS}
        labelOf={teamDetailTabLabel}
        active={tab}
        onChange={selectTab}
        accent={accent}
      />
    </DetailStickyTitleNative>
    <PageBannerDockNative placement="team_detail" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { paddingHorizontal: 12, paddingTop: 4 },
  panel: {
    position: "relative",
    overflow: "hidden",
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 20,
  },
  headerCard: {
    borderWidth: 1,
    backgroundColor: "#050808",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    zIndex: 1,
  },
  jerseyFrame: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerSideCol: {
    alignItems: "flex-end",
    gap: 8,
  },
  confSeed: {
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.05,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  city: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.8,
    textTransform: "uppercase",
    transform: [{ skewX: "-6deg" }],
  },
  nick: {
    ...MATCH_CARD_BRACKET_TEXT,
    color: "#FFFFFF",
    fontSize: 20,
    letterSpacing: MATCH_CARD_BRACKET_LETTER_SPACING_12,
    textTransform: "uppercase",
    marginBottom: 2,
    transform: [{ skewX: "-6deg" }],
  },
  recordRankRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    zIndex: 1,
  },
  recordRankCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 0,
    backgroundColor: "rgba(8,8,12,0.45)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  recordRankLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.38)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  recordRankValues: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recordRankPrimary: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  recordRankAccent: {
    fontFamily: METRIC_FONT,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
    transform: [{ skewX: "-8deg" }],
  },
  recordRankAccentMuted: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
    transform: [{ skewX: "-8deg" }],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  detailTabs: { marginTop: 10 },
  perfCard: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  sectionCard: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rosterFrame: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.35)",
    overflow: "hidden",
  },
  payrollWrap: {
    gap: 10,
  },
  payrollYearTabsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  payrollYearTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(8,8,12,0.4)",
    transform: [{ skewX: "-8deg" }],
  },
  payrollYearTabText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.6)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  payrollCard: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  payrollTop: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  payrollSalaryBlock: { gap: 2, flex: 1 },
  payrollRankBlock: { alignItems: "flex-end", gap: 2 },
  payrollLabelWithBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  apronBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
    borderWidth: 1,
    transform: [{ skewX: "-8deg" }],
  },
  apronBadgeText: {
    fontFamily: METRIC_FONT,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  payrollLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    transform: [{ skewX: "-8deg" }],
  },
  payrollSalary: {
    fontFamily: OXANIUM,
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  payrollActiveDeadMeta: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginTop: 2,
    transform: [{ skewX: "-6deg" }],
  },
  payrollDeadWrap: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    paddingTop: 10,
  },
  payrollDeadNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.35)",
    fontSize: 9,
    fontWeight: "700",
  },
  payrollRank: {
    fontFamily: METRIC_FONT,
    fontSize: 22,
    fontWeight: "800",
    transform: [{ skewX: "-8deg" }],
  },
  payrollMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  payrollMeta: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.62)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  payrollMetaDot: { fontSize: 11 },
  payrollSpacesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  payrollSpace: {
    fontFamily: METRIC_FONT,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
    transform: [{ skewX: "-6deg" }],
  },
  payrollGuaranteed: {
    fontFamily: METRIC_FONT,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    transform: [{ skewX: "-6deg" }],
  },
  payrollBreakdownTitle: {
    marginTop: 8,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    transform: [{ skewX: "-6deg" }],
  },
  payrollStackWrap: {
    paddingHorizontal: 6,
    overflow: "hidden",
  },
  payrollStack: {
    flexDirection: "row",
    height: 14,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.06)",
    gap: 1,
    transform: [{ skewX: "-14deg" }],
  },
  payrollLines: {
    gap: 8,
    marginTop: 4,
  },
  payrollLineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 2,
  },
  payrollSwatch: {
    width: 10,
    height: 10,
    borderRadius: 1,
    transform: [{ skewX: "-12deg" }],
  },
  payrollLineName: {
    flex: 1,
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
    transform: [{ skewX: "-8deg" }],
  },
  payrollContractBadgeSlot: {
    width: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  payrollContractBadge: {
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: "rgba(255,255,255,0.6)",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 2,
    overflow: "hidden",
    letterSpacing: 0.4,
    transform: [{ skewX: "-8deg" }],
  },
  payrollLineSalary: {
    width: 52,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  payrollLineShare: {
    width: 44,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  payrollCapPctBlock: {
    width: 62,
    alignItems: "flex-end",
  },
  payrollCapPct: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  payrollCapPctSub: {
    fontSize: 9,
    color: "rgba(255,255,255,0.45)",
    fontWeight: "700",
  },
  payrollLegendWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 10,
    marginTop: 8,
    gap: 6,
  },
  payrollLegendTitle: {
    fontFamily: METRIC_FONT,
    fontSize: 8,
    fontWeight: "800",
    color: "rgba(255,255,255,0.4)",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    transform: [{ skewX: "-6deg" }],
  },
  payrollLegendList: {
    gap: 5,
  },
  payrollLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  payrollLegendBadge: {
    fontSize: 8,
    fontWeight: "800",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    overflow: "hidden",
  },
  payrollLegendText: {
    fontSize: 10,
    color: "rgba(255,255,255,0.55)",
    fontWeight: "500",
    flex: 1,
  },
  draftSummaryCardWrap: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  draftSummaryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.08)",
  },
  draftSummaryMainLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  draftFlexibilityWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  draftFlexibilityLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 9,
    fontWeight: "600",
  },
  draftFlexibilityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: 2,
    transform: [{ skewX: "-6deg" }],
  },
  draftFlexibilityText: {
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "800",
  },
  draftSummaryGrid2x2: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  draftSummaryBox: {
    width: "48.5%",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 2,
    gap: 3,
  },
  draftSummaryBoxLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.7)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  draftSummaryBoxValRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
  },
  draftSummaryBoxVal: {
    fontFamily: OXANIUM,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  draftSummaryBoxUnit: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.5)",
  },
  draftSummaryBoxSub: {
    fontFamily: METRIC_FONT,
    fontSize: 8.5,
    color: "rgba(255,255,255,0.45)",
  },
  draftSummaryBoxSubBold: {
    fontWeight: "800",
    color: "#FFFFFF",
  },
  draftTimelineHeaderRow: {
    flexDirection: "column",
    gap: 6,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.08)",
  },
  draftTimelineHeaderTitle: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  draftLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  draftLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  draftLegendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  draftLegendText: {
    fontFamily: METRIC_FONT,
    fontSize: 8,
    color: "rgba(255,255,255,0.4)",
    fontWeight: "700",
  },
  draftListCard: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  draftYearRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.06)",
  },
  draftYearCol: {
    width: 44,
    paddingTop: 2,
  },
  draftYearText: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    transform: [{ skewX: "-6deg" }],
  },
  draftPicksCol: {
    flex: 1,
    gap: 6,
  },
  draftRoundGroup: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  draftRoundLabel: {
    fontFamily: METRIC_FONT,
    color: "#00F5FF",
    fontSize: 9,
    fontWeight: "800",
    width: 24,
    paddingTop: 2,
  },
  draftChipsWrap: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  draftChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 2,
    borderWidth: 1,
  },
  draftKindTag: {
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 1,
  },
  draftKindTagText: {
    fontFamily: METRIC_FONT,
    fontSize: 7.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  draftProtectionTag: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.2)",
  },
  draftProtectionTagText: {
    fontFamily: METRIC_FONT,
    fontSize: 7.5,
    fontWeight: "700",
    color: "rgba(255,255,255,0.7)",
  },
  draftChipNone: {
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: "rgba(255,255,255,0.1)",
  },
  draftChipText: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "700",
    maxWidth: 160,
  },
  draftChipTextNone: {
    fontFamily: METRIC_FONT,
    fontSize: 9.5,
    fontWeight: "600",
    color: "rgba(255,255,255,0.3)",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  draftModalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#0C0D14",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    padding: 18,
    borderRadius: 2,
    gap: 14,
  },
  draftModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.1)",
    paddingBottom: 10,
  },
  draftModalHeaderTitles: {
    flex: 1,
    gap: 2,
  },
  draftModalSubTitle: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  draftModalMainTitle: {
    fontFamily: METRIC_FONT,
    fontSize: 16,
    fontWeight: "800",
  },
  draftModalCloseBtn: {
    padding: 4,
  },
  draftModalCloseText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 16,
    fontWeight: "700",
  },
  draftModalTagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  draftModalTagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.2)",
  },
  draftModalTagBadgeText: {
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  draftModalBodyBox: {
    backgroundColor: "rgba(255,255,255,0.02)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 10,
    borderRadius: 2,
    gap: 8,
  },
  draftModalBodyLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  draftOriginBodyText: {
    fontSize: 12,
    lineHeight: 17,
  },
  draftConditionItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  draftConditionBullet: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 12,
    lineHeight: 16,
  },
  draftConditionText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
  draftModalActionBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 2,
  },
  draftModalActionBtnText: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  sectionTitleInline: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    flex: 1,
  },
  formSection: {
    zIndex: 1,
    gap: 10,
  },
  formHeadPress: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  formChevron: {
    fontFamily: METRIC_FONT,
    fontSize: 14,
    fontWeight: "800",
  },
  streakBadge: {
    fontFamily: OXANIUM,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
    minWidth: 28,
    textAlign: "right",
    transform: [{ skewX: "-8deg" }],
  },
  streakWin: {
    color: FORM_WIN,
  },
  streakLoss: {
    color: FORM_LOSS,
  },
  formBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  formChips: {
    flex: 1,
    flexDirection: "row",
    gap: 1,
  },
  formChip: {
    flex: 1,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 1,
    transform: [{ skewX: "-12deg" }],
  },
  formChipLast: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.92)",
  },
  formChipText: {
    fontFamily: OXANIUM,
    fontSize: 8,
    fontWeight: "900",
    color: "#050508",
    transform: [{ skewX: "12deg" }],
  },
  formRecord: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    minWidth: 36,
    textAlign: "right",
    transform: [{ skewX: "-8deg" }],
  },
  formOpp: {
    marginTop: 8,
    color: "rgba(255,255,255,0.72)",
    fontFamily: METRIC_FONT,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  schedSection: {
    zIndex: 1,
  },
  schedTip: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.75)",
    fontSize: 14,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    minWidth: 50,
    textAlign: "right",
    transform: [{ skewX: "-8deg" }],
  },
  gameList: {
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.5)",
    overflow: "hidden",
  },
  gameRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 11,
    gap: 6,
  },
  gameRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,245,255,0.1)",
  },
  gameDate: {
    width: 44,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 13,
  },
  gameVs: {
    flex: 1,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.88)",
    fontSize: 14,
    fontWeight: "700",
  },
  confTag: {
    color: "rgba(0,245,255,0.55)",
    fontSize: 10,
    fontWeight: "700",
  },
  gameScore: {
    width: 62,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  gameResult: {
    width: 20,
    fontFamily: METRIC_FONT,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "right",
    transform: [{ skewX: "-8deg" }],
  },
  win: { color: FORM_WIN },
  loss: { color: FORM_LOSS },
  gameHead: {
    color: "rgba(255,255,255,0.38)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  injuryRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  injuryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  injuryName: {
    flex: 1,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "800",
    transform: [{ skewX: "-6deg" }],
  },
  injuryStatus: {
    fontFamily: METRIC_FONT,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    transform: [{ skewX: "-8deg" }],
  },
  injuryMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  injuryReason: {
    flex: 1,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
  },
  injuryReturn: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  injuryEmpty: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "700",
  },
  oppAllowedHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 4,
    transform: [{ skewX: "-6deg" }],
  },
  oppAllowedCaption: {
    fontFamily: METRIC_FONT,
    color: "rgba(200,200,210,0.48)",
    fontSize: 10,
    lineHeight: 14,
    marginBottom: 8,
  },
  oppAllowedGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 1,
    backgroundColor: "rgba(8,8,12,0.5)",
    overflow: "hidden",
  },
  oppAllowedCell: {
    width: "33.333%",
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 3,
  },
  oppAllowedTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  oppAllowedLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
    transform: [{ skewX: "-6deg" }],
  },
  oppAllowedRank: {
    fontFamily: METRIC_FONT,
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  oppAllowedValue: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  oppAllowedTovBadge: {
    fontFamily: METRIC_FONT,
    color: "rgba(110,231,183,0.85)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
    transform: [{ skewX: "-6deg" }],
  },
  oppAllowedBadgeSpacer: {
    height: 13,
  },
  oppAllowedDetail: {
    fontFamily: METRIC_FONT,
    color: "rgba(200,200,210,0.55)",
    fontSize: 10,
    lineHeight: 14,
    marginTop: 8,
  },
  ratingBlock: {
    marginBottom: 14,
    gap: 8,
  },
  ratingTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  ratingLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  ratingValue: {
    fontFamily: METRIC_FONT,
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  ratingRank: {
    fontWeight: "700",
  },
  netCompare: {
    gap: 8,
  },
  netCompareRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  netCompareCell: {
    flexGrow: 1,
    flexBasis: "45%",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
    backgroundColor: "rgba(8,8,12,0.35)",
  },
  netCompareKey: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.6)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  netCompareNote: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    lineHeight: 14,
  },
  advWrap: {
    zIndex: 1,
    gap: 10,
  },
  advTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  advTitle: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  advTitleLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  advGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 1,
    backgroundColor: "rgba(6,8,12,0.72)",
    overflow: "hidden",
  },
  advCell: {
    width: "33.333%",
    paddingHorizontal: 10,
    paddingVertical: 12,
    gap: 4,
    overflow: "hidden",
    position: "relative",
  },
  advCellTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  advLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(160,200,220,0.55)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  advRank: {
    fontFamily: METRIC_FONT,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-10deg" }],
  },
  advValue: {
    fontFamily: METRIC_FONT,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.3,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  splitRow: { flexDirection: "row", gap: 10 },
  splitStatsHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 6,
  },
  b2bTag: {
    color: "rgba(255,196,0,0.85)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  gameLogsToggle: {
    marginTop: 8,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: "center",
  },
  gameLogsToggleText: {
    fontFamily: METRIC_FONT,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  splitCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 0,
    padding: 12,
    backgroundColor: "rgba(8,8,12,0.4)",
    gap: 4,
  },
  splitLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    transform: [{ skewX: "-8deg" }],
  },
  splitValues: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  splitValue: {
    fontFamily: METRIC_FONT,
    color: "#fff",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  splitPct: {
    fontFamily: METRIC_FONT,
    color: POSITIVE_TEAL,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
    transform: [{ skewX: "-8deg" }],
  },
  edgeSection: {
    gap: 8,
  },
  edgeSeasonBadge: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  edgeSeasonBadgeText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  edgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  edgeCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  edgeLabelRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  edgeKind: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  edgeLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    flexShrink: 1,
  },
  edgeCondition: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  edgeStats: {
    alignItems: "flex-end",
    gap: 2,
  },
  edgeWhen: {
    fontFamily: METRIC_FONT,
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-8deg" }],
  },
  edgeDelta: {
    fontFamily: METRIC_FONT,
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  footerAsOf: {
    marginTop: 18,
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    textAlign: "center",
  },
  franchiseWrap: {
    gap: 12,
  },
  franchiseCard: {
    borderWidth: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  franchiseRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  franchiseLabel: {
    fontFamily: METRIC_FONT,
    flexShrink: 0,
    color: "rgba(255,255,255,0.5)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  franchiseValue: {
    fontFamily: METRIC_FONT,
    flex: 1,
    minWidth: 0,
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
    textAlign: "right",
  },
  franchiseColorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  franchiseColorSwatch: {
    width: 16,
    height: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
});
