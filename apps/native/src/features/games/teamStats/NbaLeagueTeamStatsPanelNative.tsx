/** Web `NbaLeagueTeamStatsPanel` 相当 — 左レール + リーグ 30 チーム表 */
import { useEffect, useMemo, useRef, useState } from "react";
import PageBannerDockNative from "../../ads/PageBannerDockNative";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMyNbaFavoritesNative } from "../../profile/useMyNbaFavoritesNative";
import { NbaFavoriteMarkNative } from "../NbaFavoriteStarButtonNative";
import { getMobileTeamName } from "../../../../../../lib/team-name-split-mobile";
import { getTeamPrimaryColor } from "../../../../../../lib/team-colors";
import {
  formatMetricValue,
  metricValue,
  defaultLeagueTeamStatSortDir,
  leagueMetricDef,
  leagueTeamRailGroupsForFilledRows,
  leagueTeamRailGroupsForMode,
  NBA_LEAGUE_TEAM_BASIC_METRICS,
  sortLeagueTeamRows,
  teamGamesPlayed,
  formatTeamRecord,
  type NbaLeagueTeamStatSortDir,
  type NbaLeagueTeamStatMetric,
  type NbaLeagueTeamStatRow,
} from "../../../../../../lib/predict/nbaLeagueTeamStatsMocks";
import { useLeagueTeamStatsBundle } from "../../../../../../lib/nba/useLeagueTeamStatsBundle";
import { nbaDailyStatsUpdateFootnote } from "../../../../../../lib/nba/nbaStatsUpdateSchedule";
import { isNbaLeagueStatsPreseason } from "../../../../../../lib/nba/leagueStatsPreseason";
import { leagueTeamRowsHaveCleanRatings } from "../../../../../../lib/nba/cleanRatings/leagueTeamCleanRatings";
import {
  leagueStatsTableEmptyCopy,
} from "../../../../../../lib/nba/leagueStatsEmptyState";
import NbaLeagueStatsTableEmptyNative from "../stats/NbaLeagueStatsTableEmptyNative";
import NbaLeagueStatsSeasonNavNative from "../NbaLeagueStatsSeasonNavNative";
import {
  LeagueStatsCollapsedSummaryNative,
  LeagueStatsCollapsibleNative,
  LeagueStatsRailFrameNative,
  useLeagueStatsCollapse,
  useLeagueStatsRailMotion,
} from "../stats/LeagueStatsCollapseNative";
import {
  coerceTeamModeForPhase,
  modeTabLabel,
  modesForTeamPhase,
  NBA_LEAGUE_STATS_PHASES,
  phaseTabLabel,
  resolveLeagueTeamStatRows,
  type NbaLeagueStatsMode,
  type NbaLeagueStatsPhase,
} from "../../../../../../lib/nba/leagueStatsTableTabs";
import {
  nbaLeagueStatsDefaultSeasonKey,
  nbaLeagueStatsSeasonNavState,
} from "../../../../../../lib/nba/nbaLeagueStatsSeasonNav";
import { getUniterzApiBaseUrl } from "../submitPredictionApi";
import { fetchNbaConferenceStandings } from "../../../../../../lib/nba/standings/fetchNbaConferenceStandingsClient";
import { nbaStandingsSnapshotCache } from "../../../../../../lib/nba/standings/nbaStandingsSnapshotCache";
import { nbaSnapshotCacheKey } from "../../../../../../lib/nba/snapshotFetchCache";
import type { NbaTeamStreak } from "../../../../../../lib/predict/nbaTeamDetailPreviewMocks";
import NbaStatsWindowChipsNative from "../stats/NbaStatsWindowChipsNative";
import NbaStatsWindowCoachNative from "../stats/NbaStatsWindowCoachNative";
import {
  nbaStatsLeagueTableWindows,
  nbaStatsWindowId,
  type NbaStatsWindow,
} from "../../../../../../lib/nba/nbaStatsWindow";
import { fetchLeagueTeamWindow } from "../../../../../../lib/nba/leagueTeamStats/fetchLeagueTeamWindowClient";
import { fillWindowRatingsFromSeasonPace } from "../../../../../../lib/nba/leagueTeamStats/buildTeamWindowRowsFromGameLogs";
import {
  nbaLocalizedText,
  nbaLeagueStatsChrome,
} from "../stats/nbaStatsUiCopy";
import NbaLeagueStatsSegmentNative from "../stats/NbaLeagueStatsSegmentNative";
import {
  METRIC_FONT,
  RANK_DISPLAY_FONT,
} from "../../rankings/rankingsUiTheme";
import { CYBER_TAB_CYAN, CYBER_SIDE_MENU_PANEL } from "../../../ui/cyberSideMenuNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";

type Props = {
  language: string;
  onSelectTeam: (teamId: string) => void;
};

/** 選択チップのタグ横線（CyberSlantedTab は触らない） */
function RailChipScan() {
  const lines: number[] = [];
  for (let y = 2; y <= 36; y += 3) lines.push(y);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {lines.map((y) => (
        <View key={y} style={[railChipScanLine, { top: y }]} />
      ))}
    </View>
  );
}

const railChipScanLine = {
  position: "absolute" as const,
  left: 0,
  right: 0,
  height: 1,
  backgroundColor: "rgba(0,0,0,0.2)",
};

function nick(row: NbaLeagueTeamStatRow): string {
  return getMobileTeamName("nba", row.teamName).toUpperCase();
}

function rankColor(rank: number): string {
  if (rank <= 6) return "rgba(110,231,183,0.95)";
  if (rank <= 10) return "rgba(252,211,77,0.92)";
  return "rgba(252,165,165,0.75)";
}

function TeamStreakMarkNative({
  streak,
}: {
  streak: NbaTeamStreak | undefined;
}) {
  if (!streak || streak.count <= 0) return null;
  const win = streak.kind === "W";
  const color = win ? "#FF7A2F" : "#9AE6FF";
  return (
    <View style={styles.streakMark}>
      <MaterialCommunityIcons
        name={win ? "fire" : "snowflake"}
        size={12}
        color={color}
      />
      <Text style={[styles.streakCount, { color }]}>{streak.count}</Text>
    </View>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace("#", "").trim();
  if (raw.length !== 6) return `rgba(92,240,181,${alpha})`;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function NbaLeagueTeamStatsPanelNative({
  language,
  onSelectTeam,
}: Props) {
  const chrome = nbaLeagueStatsChrome(language);
  const { lang } = chrome;
  const { favorites } = useMyNbaFavoritesNative();
  const favoriteTeamId = favorites.favoriteNbaTeamId
    ? String(favorites.favoriteNbaTeamId)
    : null;
  const { width: screenW } = useWindowDimensions();
  const railW = Math.round(screenW * 0.22);
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { onTableScroll } = useLeagueStatsCollapse();
  const { pinned, wide, railWidth, onRailDragStart, onRailScroll } =
    useLeagueStatsRailMotion(railW);
  const [seasonKey, setSeasonKey] = useState(nbaLeagueStatsDefaultSeasonKey);
  const [streakByTeam, setStreakByTeam] = useState<Map<string, NbaTeamStreak>>(
    () => new Map()
  );
  useEffect(() => {
    let alive = true;
    const apiBaseUrl = getUniterzApiBaseUrl();
    const key = nbaSnapshotCacheKey(apiBaseUrl, seasonKey);
    void nbaStandingsSnapshotCache
      .load(key, () =>
        fetchNbaConferenceStandings({ apiBaseUrl, season: seasonKey })
      )
      .then((payload) => {
        if (!alive) return;
        const map = new Map<string, NbaTeamStreak>();
        for (const row of [...payload.board.east, ...payload.board.west]) {
          if (row.streak.count > 0) map.set(row.teamId, row.streak);
        }
        setStreakByTeam(map);
      })
      .catch(() => {
        if (alive) setStreakByTeam(new Map());
      });
    return () => {
      alive = false;
    };
  }, [seasonKey]);

  const { bundle, loading, error } = useLeagueTeamStatsBundle({
    apiBaseUrl: getUniterzApiBaseUrl(),
    season: seasonKey,
  });
  const hasSeasonRows = bundle.season.length > 0;
  const isPreseason = isNbaLeagueStatsPreseason() && !hasSeasonRows;
  const updateFootnote = nbaDailyStatsUpdateFootnote(lang, bundle.asOfLabel, {
    preseason: isPreseason,
  });
  const [phase, setPhase] = useState<NbaLeagueStatsPhase>("season");
  const [mode, setMode] = useState<NbaLeagueStatsMode>("per_game");
  const [statsWindow, setStatsWindow] = useState<NbaStatsWindow>({ kind: "season" });
  const windowCoachRef = useRef<View>(null);
  const [windowRows, setWindowRows] = useState<NbaLeagueTeamStatRow[] | null>(null);
  const [windowLoading, setWindowLoading] = useState(false);
  const [windowError, setWindowError] = useState<string | null>(null);
  const tableWindows = useMemo(() => nbaStatsLeagueTableWindows(), []);
  const windowId = nbaStatsWindowId(statsWindow);
  const useWindowRows = phase === "season" && statsWindow.kind !== "season";
  const hasCleanRatings = leagueTeamRowsHaveCleanRatings(
    phase === "playoffs" ? bundle.playoffs : bundle.season
  );
  const railGroupsFor = (nextMode: NbaLeagueStatsMode) => {
    if (useWindowRows) {
      const filled = leagueTeamRailGroupsForFilledRows(windowRows ?? []);
      if (filled.length > 0) return filled;
      return [
        {
          id: "basic" as const,
          short: "BASIC",
          metrics: NBA_LEAGUE_TEAM_BASIC_METRICS.filter(
            (m) =>
              m.id === "winPct" ||
              m.id === "ppg" ||
              m.id === "papg" ||
              m.id === "diff"
          ),
        },
      ];
    }
    return leagueTeamRailGroupsForMode(nextMode).filter(
      (g) => g.id !== "ratings" || hasCleanRatings
    );
  };
  const groups = useMemo(
    () => railGroupsFor(mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, hasCleanRatings, useWindowRows, windowRows]
  );
  const [metricState, setMetric] = useState<NbaLeagueTeamStatMetric>("winPct");
  const [sortDir, setSortDir] = useState<NbaLeagueTeamStatSortDir>(() =>
    defaultLeagueTeamStatSortDir(leagueMetricDef("winPct").higherIsBetter)
  );
  const metric: NbaLeagueTeamStatMetric = groups.some((g) =>
    g.metrics.some((m) => m.id === metricState)
  )
    ? metricState
    : "winPct";

  const metricMeta = leagueMetricDef(metric);
  const showLast10 =
    wide && metric === "winPct" && phase === "season" && !useWindowRows;
  const showStreak = wide && phase === "season";
  const last10ByTeam = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of bundle.last10) {
      if (row.wins + row.losses <= 0) continue;
      map.set(row.teamId, formatTeamRecord(row));
    }
    return map;
  }, [bundle.last10]);
  const activeGroupId =
    groups.find((g) => g.metrics.some((m) => m.id === metric))?.id ?? "basic";

  function applyMetric(next: NbaLeagueTeamStatMetric) {
    const meta = leagueMetricDef(next);
    setMetric(next);
    setSortDir(defaultLeagueTeamStatSortDir(meta.higherIsBetter));
  }

  function applyMode(next: NbaLeagueStatsMode) {
    setMode(next);
    const nextGroups = railGroupsFor(next);
    const allowed = new Set(
      nextGroups.flatMap((g) => g.metrics.map((m) => m.id))
    );
    if (!allowed.has(metric)) {
      const fallback = nextGroups[0]?.metrics[0]?.id;
      if (fallback) applyMetric(fallback);
    }
  }

  function toggleSortDir() {
    setSortDir((d) => (d === "desc" ? "asc" : "desc"));
  }

  const modeOptions = modesForTeamPhase(phase);

  useEffect(() => {
    if (!useWindowRows) {
      setWindowRows(null);
      setWindowError(null);
      setWindowLoading(false);
      return;
    }
    let cancelled = false;
    const abort = new AbortController();
    setWindowLoading(true);
    setWindowError(null);
    void fetchLeagueTeamWindow({
      apiBaseUrl: getUniterzApiBaseUrl(),
      season: seasonKey,
      window: statsWindow,
      signal: abort.signal,
    })
      .then((payload) => {
        if (cancelled) return;
        setWindowRows(
          fillWindowRatingsFromSeasonPace(payload.rows, bundle.season)
        );
      })
      .catch((e) => {
        if (cancelled || abort.signal.aborted) return;
        setWindowRows([]);
        setWindowError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setWindowLoading(false);
      });
    return () => {
      cancelled = true;
      abort.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useWindowRows, windowId, seasonKey, bundle.last10, bundle.season]);

  const rows = useMemo(() => {
    const base = useWindowRows
      ? resolveLeagueTeamStatRows({
          phase: "season",
          mode,
          season: windowRows ?? [],
        })
      : resolveLeagueTeamStatRows({
          phase,
          mode,
          season: bundle.season,
          playoffs: bundle.playoffs,
        });
    return sortLeagueTeamRows(base, metric, sortDir);
  }, [bundle, phase, mode, metric, sortDir, useWindowRows, windowRows]);

  const emptyCopy = leagueStatsTableEmptyCopy(lang, mode);
  const showEmptyTable = !loading && rows.length === 0;

  return (
    <View style={styles.root}>
      {loading || windowLoading ? (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator color={CYBER_TAB_CYAN} />
        </View>
      ) : null}

      <LeagueStatsCollapsibleNative>
      <View style={styles.top}>
        {error ? (
          <Text style={styles.fetchWarn}>
            {chrome.loadFailed(error)}
          </Text>
        ) : null}
        {windowError ? (
          <Text style={styles.fetchWarn}>
            {chrome.loadFailed(windowError)}
          </Text>
        ) : null}
        <View style={styles.seasonRow}>
          <NbaLeagueStatsSeasonNavNative
            seasonKey={seasonKey}
            onSeasonChange={setSeasonKey}
          />
          {updateFootnote ? (
            <Text style={styles.asOfInline} numberOfLines={1}>
              {updateFootnote}
            </Text>
          ) : null}
        </View>
        <View style={styles.tabBlock}>
          {phase === "season" ? (
            <View ref={windowCoachRef} collapsable={false}>
              <NbaStatsWindowChipsNative
                windows={tableWindows}
                value={statsWindow}
                onChange={setStatsWindow}
                accent={CYBER_TAB_CYAN}
                language={language}
                large
              />
            </View>
          ) : null}
          <NbaLeagueStatsSegmentNative
            options={NBA_LEAGUE_STATS_PHASES}
            value={phase}
            labelFor={phaseTabLabel}
            onChange={(p) => {
              setPhase(p);
              setMode(coerceTeamModeForPhase(p, mode));
              if (p === "playoffs") setStatsWindow({ kind: "season" });
              if (
                !leagueTeamRowsHaveCleanRatings(
                  p === "playoffs" ? bundle.playoffs : bundle.season
                ) &&
                metric.startsWith("clean")
              ) {
                applyMetric("winPct");
              }
            }}
          />
          <NbaLeagueStatsSegmentNative
            options={modeOptions}
            value={mode}
            labelFor={modeTabLabel}
            onChange={applyMode}
          />
        </View>
          {phase === "season" ? (
            <NbaStatsWindowCoachNative
              targetRef={windowCoachRef}
              active
              language={language}
            />
          ) : null}
      </View>
      </LeagueStatsCollapsibleNative>
      <LeagueStatsCollapsedSummaryNative
        text={[
          nbaLeagueStatsSeasonNavState(seasonKey).label,
          phaseTabLabel(phase),
          modeTabLabel(mode),
          statsWindow.kind === "season" ? null : nbaStatsWindowId(statsWindow).toUpperCase(),
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      <View style={styles.split}>
        <LeagueStatsRailFrameNative
          pinned={pinned}
          width={railW}
          animatedWidth={railWidth}
        >
        <View style={[styles.railWrap, { width: railW }]}>
          <ScrollView
            style={styles.railScroll}
            contentContainerStyle={[
              styles.railInner,
              { paddingBottom: bottomContentReserveY },
            ]}
            showsVerticalScrollIndicator={false}
          >
          {groups.map((group, index) => {
            const groupActive = group.id === activeGroupId;
            const showAdvancedLabel =
              group.id !== "basic" &&
              !groups.slice(0, index).some((g) => g.id !== "basic");
            return (
              <View key={group.id} style={styles.railGroup}>
                {showAdvancedLabel ? (
                  <Text style={styles.modeLabel} numberOfLines={1}>
                    ADVANCED
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => {
                    const first = group.metrics[0];
                    if (first) applyMetric(first.id);
                  }}
                  hitSlop={4}
                >
                  <Text
                    style={[
                      styles.groupLabel,
                      groupActive && styles.groupLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {group.short}
                  </Text>
                </Pressable>
                {group.metrics.map((m) => {
                  const active = metric === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => applyMetric(m.id)}
                      style={[styles.railChip, active && styles.railChipActive]}
                    >
                      {active ? <RailChipScan /> : null}
                      <Text
                        style={[
                          styles.railChipLabel,
                          active && styles.railChipLabelActive,
                        ]}
                        numberOfLines={1}
                      >
                        {m.short}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
        </View>
        </LeagueStatsRailFrameNative>

        <View style={styles.main}>
          <Text style={styles.metricHint} numberOfLines={2}>
            {nbaLocalizedText(lang, metricMeta.hint)}
          </Text>

          {showEmptyTable ? (
            <NbaLeagueStatsTableEmptyNative copy={emptyCopy} />
          ) : (
          <ScrollView
            style={styles.tableScroll}
            contentContainerStyle={[
              styles.tablePad,
              { paddingBottom: bottomContentReserveY + 76 },
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={(e) => {
              onTableScroll(e);
              onRailScroll(e);
            }}
            onScrollBeginDrag={onRailDragStart}
            scrollEventThrottle={16}
          >
            <View style={styles.table}>
              <View style={styles.tableHead}>
                <Text style={[styles.th, styles.colRank]}>#</Text>
                <Pressable
                  onPress={toggleSortDir}
                  hitSlop={4}
                  style={styles.thTeamBtn}
                  accessibilityRole="button"
                  accessibilityLabel={
                    sortDir === "desc" ? chrome.sortA11yDesc : chrome.sortA11yAsc
                  }
                >
                  <Text style={styles.th}>Team</Text>
                  <Text style={styles.thSortDir}>
                    {sortDir === "desc" ? chrome.sortDesc : chrome.sortAsc}
                  </Text>
                  <MaterialCommunityIcons
                    name={sortDir === "desc" ? "arrow-down" : "arrow-up"}
                    size={11}
                    color={CYBER_TAB_CYAN}
                  />
                </Pressable>
                {metric === "winPct" ? (
                  <>
                    <Text style={[styles.th, styles.colRecord]}>W-L</Text>
                    {showLast10 ? (
                      <Text style={[styles.th, styles.colRecord]}>L10</Text>
                    ) : null}
                    <Text style={[styles.th, styles.colMetric]}>W%</Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.th, styles.colGp]}>GP</Text>
                    <Text style={[styles.th, styles.colMetric]}>
                      {metricMeta.short}
                    </Text>
                  </>
                )}
              </View>
              {rows.map((row, index) => {
                const rank = index + 1;
                const primary = metricValue(row, metric);
                const rankColorVal = rankColor(rank);
                const teamPrimary =
                  getTeamPrimaryColor("nba", row.teamId) ?? "#5cf0b5";
                return (
                  <Pressable
                    key={row.teamId}
                    onPress={() => onSelectTeam(row.teamId)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.row,
                      pressed ? styles.rowPressed : null,
                    ]}
                  >
                    {({ pressed }) => (
                      <>
                    <LinearGradient
                      colors={[
                        hexToRgba(teamPrimary, 0.18),
                        hexToRgba(teamPrimary, 0.1),
                        "rgba(0,0,0,0)",
                      ]}
                      locations={[0, 0.5, 1]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      pointerEvents="none"
                      style={StyleSheet.absoluteFillObject}
                    />
                    {pressed ? (
                      <View pointerEvents="none" style={styles.rowPressedWash} />
                    ) : null}
                    <Text style={[styles.tdRank, { color: rankColorVal }]}>
                      {rank}
                    </Text>
                    <View style={styles.colTeamInner}>
                      <Text style={styles.tdTeam} numberOfLines={1}>
                        {nick(row)}
                      </Text>
                      {favoriteTeamId != null &&
                      favoriteTeamId === String(row.teamId) ? (
                        <NbaFavoriteMarkNative />
                      ) : null}
                      {showStreak ? (
                        <TeamStreakMarkNative streak={streakByTeam.get(row.teamId)} />
                      ) : null}
                    </View>
                    {metric === "winPct" ? (
                      <>
                        <Text style={styles.tdRecord}>
                          {formatTeamRecord(row)}
                        </Text>
                        {showLast10 ? (
                          <Text style={styles.tdRecord}>
                            {last10ByTeam.get(row.teamId) ?? "—"}
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <Text style={styles.tdGp}>{teamGamesPlayed(row)}</Text>
                    )}
                    <Text style={styles.tdMetric}>
                      {formatMetricValue(metric, primary)}
                    </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          )}
        </View>
      </View>
      <PageBannerDockNative placement="team_leaders" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(4,10,16,0.35)",
  },
  top: {
    paddingHorizontal: 12,
    paddingTop: 2,
    marginBottom: 8,
    gap: 6,
  },
  asOf: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.45)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    textAlign: "right",
  },
  seasonRow: {
    minHeight: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  asOfInline: {
    position: "absolute",
    right: 0,
    top: 0,
    height: 28,
    lineHeight: 28,
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.45)",
    fontSize: 11,
    fontWeight: "800",
  },
  fetchWarn: {
    fontFamily: METRIC_FONT,
    color: "rgba(252,211,77,0.75)",
    fontSize: 10,
    lineHeight: 14,
  },
  tabBlock: {
    marginBottom: 2,
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "center",
    gap: 8,
  },
  subTabBlock: { marginTop: 0 },
  split: {
    flex: 1,
    flexDirection: "row",
    minHeight: 0,
  },
  railWrap: {
    flex: 1,
    flexShrink: 0,
    borderRightWidth: 1,
    borderRightColor: "rgba(255,255,255,0.42)",
    backgroundColor: "rgba(4,14,22,0.55)",
  },
  railScroll: {
    flex: 1,
  },
  railInner: {
    paddingHorizontal: 6,
    paddingTop: 4,
  },
  railGroup: {
    marginBottom: 10,
    gap: 4,
  },
  modeLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.32)",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 4,
    marginTop: 2,
  },
  groupLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(236,254,255,0.78)",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.0,
    textTransform: "uppercase",
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  groupLabelActive: {
    color: "rgba(255,255,255,0.95)",
  },
  railChip: {
    alignSelf: "stretch",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.26)",
    backgroundColor: "transparent",
    borderRadius: 2,
    paddingVertical: 9,
    paddingHorizontal: 2,
    alignItems: "center",
  },
  railChipActive: {
    borderColor: CYBER_TAB_CYAN,
    backgroundColor: CYBER_TAB_CYAN,
  },
  railChipLabel: {
    fontFamily: METRIC_FONT,
    color: CYBER_TAB_CYAN,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    transform: [{ skewX: "-6deg" }],
  },
  railChipLabelActive: {
    color: "#050508",
  },
  main: {
    flex: 1,
    minWidth: 0,
    paddingLeft: 10,
    paddingRight: 12,
  },
  metricHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.68)",
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 6,
  },
  tableScroll: { flex: 1 },
  tablePad: {},
  table: {
    borderWidth: 1,
    borderColor: CYBER_SIDE_MENU_PANEL.innerBorderColor,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(4,16,24,0.35)",
  },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,245,255,0.06)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CYBER_SIDE_MENU_PANEL.innerBorderColor,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  th: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.42)",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  thTeamBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  thSortDir: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.42)",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  colRank: { width: 26 },
  colGp: { width: 28, textAlign: "right" },
  colRecord: { width: 44, textAlign: "right" },
  colMetric: { width: 56, textAlign: "right", color: CYBER_TAB_CYAN },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,245,255,0.08)",
    overflow: "hidden",
  },
  rowPressed: {
    transform: [{ scale: 0.985 }],
  },
  rowPressedWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,245,255,0.16)",
  },
  tdRank: {
    width: 26,
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 15,
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-10deg" }],
  },
  colTeamInner: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  streakMark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
    flexShrink: 0,
  },
  streakCount: {
    fontFamily: METRIC_FONT,
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  tdTeam: {
    flexShrink: 1,
    fontFamily: "Oxanium_600SemiBold",
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
    fontSize: 14,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    includeFontPadding: false,
    transform: [{ skewX: "-6deg" }],
  },
  tdGp: {
    width: 28,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdRecord: {
    width: 44,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdMetric: {
    width: 56,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    fontWeight: "700",
    color: CYBER_TAB_CYAN,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
});
