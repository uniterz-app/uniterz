/** Web `NbaLeaguePlayerStatLeadersPanel` 相当 — 左レール + リーダ表 */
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
import { getTeamPrimaryColor } from "../../../../../../lib/team-colors";
import {
  formatPlayerLeaderValue,
  leaguePlayerRailGroupsForFilledBoard,
  leaguePlayerRailGroupsForMode,
  playerLeaderMetricDef,
  type NbaPlayerLeaderMetricId,
  type NbaPlayerStatLeaderMetric,
  type NbaPlayerStatLeaderRow,
} from "@/lib/predict/nbaPlayerStatLeadersMocks";
import { fetchLeaguePlayerWindow } from "@/lib/nba/playerStatLeaders/fetchLeaguePlayerWindowClient";
import NbaStatsWindowChipsNative from "../stats/NbaStatsWindowChipsNative";
import NbaStatsWindowCoachNative from "../stats/NbaStatsWindowCoachNative";
import {
  nbaStatsLeagueTableWindows,
  nbaStatsWindowId,
  type NbaStatsWindow,
} from "@/lib/nba/nbaStatsWindow";
import { formatNbaPlayerListName } from "@/lib/nba/formatNbaPlayerListName";
import {
  formatShotPerGame,
  nbaShotPctParts,
} from "@/lib/nba/playerStatLeaders/shotPctParts";
import { PlayerFormIconNative } from "../leagueHub/PlayerFormIconNative";
import { useNbaLeagueHubNative } from "../leagueHub/useNbaLeagueHubNative";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import { usePlayerStatLeadersBundle } from "../../../../../../lib/nba/usePlayerStatLeadersBundle";
import { nbaDailyStatsUpdateFootnote } from "../../../../../../lib/nba/nbaStatsUpdateSchedule";
import { isNbaLeagueStatsPreseason } from "../../../../../../lib/nba/leagueStatsPreseason";
import { leagueStatsTableEmptyCopy } from "../../../../../../lib/nba/leagueStatsEmptyState";
import NbaLeagueStatsTableEmptyNative from "../stats/NbaLeagueStatsTableEmptyNative";
import NbaLeagueStatsSeasonNavNative from "../NbaLeagueStatsSeasonNavNative";
import {
  LeagueStatsCollapsedSummaryNative,
  LeagueStatsCollapsibleNative,
  LeagueStatsRailFrameNative,
  useLeagueStatsCollapse,
  useLeagueStatsRailMotion,
} from "../stats/LeagueStatsCollapseNative";
import { leagueStatsRailWidth } from "../stats/leagueStatsRailWidth";
import {
  coercePlayerModeForPhase,
  modeTabLabel,
  modesForPlayerPhase,
  NBA_LEAGUE_STATS_PHASES,
  phaseTabLabel,
  resolvePlayerStatLeaderRows,
  type NbaLeagueStatsMode,
  type NbaLeagueStatsPhase,
} from "../../../../../../lib/nba/leagueStatsTableTabs";
import {
  nbaLeagueStatsDefaultSeasonKey,
  nbaLeagueStatsSeasonNavState,
} from "../../../../../../lib/nba/nbaLeagueStatsSeasonNav";

import { getUniterzApiBaseUrl } from "../submitPredictionApi";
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
import TeamAbbrBadgeNative from "../TeamAbbrBadgeNative";

type SortDir = "desc" | "asc";

/** 基本の1試合平均。リストが広がったとき GP の横に MIN を足す */
const BASIC_BOX_WITH_MIN = new Set<NbaPlayerLeaderMetricId>([
  "pts",
  "reb",
  "oreb",
  "dreb",
  "ast",
  "stl",
  "blk",
  "tov",
  "pf",
  "fg3m",
]);

type Props = {
  language: string;
  onSelectPlayer?: (playerId: string) => void;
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

function rankColor(rank: number): string {
  if (rank <= 6) return "rgba(110,231,183,0.95)";
  if (rank <= 10) return "rgba(252,211,77,0.92)";
  return "rgba(252,165,165,0.75)";
}

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace("#", "").trim();
  if (raw.length !== 6) return `rgba(92,240,181,${alpha})`;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function defaultSortDir(higherIsBetter: boolean): SortDir {
  return higherIsBetter ? "desc" : "asc";
}

export default function NbaLeaguePlayerStatLeadersPanelNative({
  language,
  onSelectPlayer,
}: Props) {
  const chrome = nbaLeagueStatsChrome(language);
  const { hub } = useNbaLeagueHubNative();
  const formMap = useMemo(() => {
    const map = new Map<string, "hot" | "cold">();
    for (const row of hub?.hot ?? []) map.set(String(row.playerId), "hot");
    for (const row of hub?.cold ?? []) {
      const id = String(row.playerId);
      if (!map.has(id)) map.set(id, "cold");
    }
    return map;
  }, [hub]);
  const { favorites } = useMyNbaFavoritesNative();
  const favoritePlayerIds = useMemo(
    () => new Set(favorites.favoriteNbaPlayers.map((p) => String(p.playerId))),
    [favorites.favoriteNbaPlayers]
  );
  const { lang } = chrome;
  const { width: screenW } = useWindowDimensions();
  const railW = leagueStatsRailWidth(screenW);
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { onTableScroll } = useLeagueStatsCollapse();
  const { pinned, wide, railWidth, onRailDragStart, onRailScroll } =
    useLeagueStatsRailMotion(railW);
  const [seasonKey, setSeasonKey] = useState(nbaLeagueStatsDefaultSeasonKey);
  const hubMinutesByPlayer = useMemo(() => {
    const map = new Map<string, number>();
    if (seasonKey !== CURRENT_NBA_SEASON_KEY) return map;
    for (const player of hub?.players ?? []) {
      if (typeof player.min === "number" && Number.isFinite(player.min)) {
        map.set(String(player.playerId), player.min);
      }
    }
    return map;
  }, [hub, seasonKey]);
  const { bundle, loading, error } = usePlayerStatLeadersBundle({
    apiBaseUrl: getUniterzApiBaseUrl(),
    season: seasonKey,
  });
  const hasSeasonRows = (bundle.season.pts?.length ?? 0) > 0;
  const isPreseason = isNbaLeagueStatsPreseason() && !hasSeasonRows;
  const updateFootnote = nbaDailyStatsUpdateFootnote(lang, bundle.asOfLabel, {
    preseason: isPreseason,
  });
  const [phase, setPhase] = useState<NbaLeagueStatsPhase>("season");
  const [mode, setMode] = useState<NbaLeagueStatsMode>("per_game");
  const [statsWindow, setStatsWindow] = useState<NbaStatsWindow>({
    kind: "season",
  });
  const windowCoachRef = useRef<View>(null);
  const [windowBoard, setWindowBoard] = useState<Record<
    NbaPlayerLeaderMetricId,
    NbaPlayerStatLeaderRow[]
  > | null>(null);
  const [windowLoading, setWindowLoading] = useState(false);
  const tableWindows = useMemo(() => nbaStatsLeagueTableWindows(), []);
  const windowId = nbaStatsWindowId(statsWindow);
  const useWindowBoard = phase === "season" && statsWindow.kind !== "season";

  useEffect(() => {
    if (!useWindowBoard) {
      setWindowBoard(null);
      setWindowLoading(false);
      return;
    }
    let cancelled = false;
    const abort = new AbortController();
    setWindowLoading(true);
    void fetchLeaguePlayerWindow({
      apiBaseUrl: getUniterzApiBaseUrl(),
      season: seasonKey,
      window: statsWindow,
      signal: abort.signal,
    })
      .then((payload) => {
        if (!cancelled) setWindowBoard(payload.board);
      })
      .catch(() => {
        if (cancelled) return;
        if (
          statsWindow.kind === "last" &&
          statsWindow.n === 10 &&
          (bundle.last10.pts?.length ?? 0) > 0
        ) {
          setWindowBoard(bundle.last10);
          return;
        }
        setWindowBoard(
          {} as Record<NbaPlayerLeaderMetricId, NbaPlayerStatLeaderRow[]>
        );
      })
      .finally(() => {
        if (!cancelled) setWindowLoading(false);
      });
    return () => {
      cancelled = true;
      abort.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useWindowBoard, windowId, seasonKey, bundle.last10]);

  const railGroupsFor = (nextMode: NbaLeagueStatsMode) => {
    if (useWindowBoard) {
      const filled = leaguePlayerRailGroupsForFilledBoard(windowBoard ?? {});
      if (filled.length > 0) return filled;
      const last10Filled = leaguePlayerRailGroupsForFilledBoard(bundle.last10);
      if (last10Filled.length > 0) return last10Filled;
      return leaguePlayerRailGroupsForMode("last10");
    }
    return leaguePlayerRailGroupsForMode(nextMode);
  };
  const groups = useMemo(
    () => railGroupsFor(mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, useWindowBoard, windowBoard, bundle.last10]
  );
  const [metric, setMetric] = useState<NbaPlayerStatLeaderMetric>("pts");
  const [sortDir, setSortDir] = useState<SortDir>(() =>
    defaultSortDir(playerLeaderMetricDef("pts").higherIsBetter)
  );

  const metricMeta = playerLeaderMetricDef(metric);
  const activeGroupId =
    groups.find((g) => g.metrics.some((m) => m.id === metric))?.id ?? "basic";

  function applyMetric(next: NbaPlayerStatLeaderMetric) {
    const meta = playerLeaderMetricDef(next);
    setMetric(next);
    setSortDir(defaultSortDir(meta.higherIsBetter));
  }

  function applyMode(next: NbaLeagueStatsMode) {
    setMode(next);
    const nextGroups = leaguePlayerRailGroupsForMode(next);
    const allowed = new Set(
      nextGroups.flatMap((g) => g.metrics.map((m) => m.id))
    );
    if (!allowed.has(metric)) {
      const fallback = nextGroups[0]?.metrics[0]?.id;
      if (fallback) applyMetric(fallback);
    }
  }

  const modeOptions = modesForPlayerPhase(phase);
  const leaders = useMemo(() => {
    const list = resolvePlayerStatLeaderRows({
      phase,
      mode,
      metric,
      season: bundle.season[metric] ?? [],
      playoffs: bundle.playoffs?.[metric] ?? [],
    });
    // 低いほど良い指標（守備% など）は ingest 時点で昇順なので、反転ではなく値で並べる
    return [...list].sort((a, b) =>
      sortDir === "asc" ? a.value - b.value : b.value - a.value
    );
  }, [bundle, phase, mode, metric, sortDir]);

  const minutesByPlayer = useMemo(() => {
    const source = useWindowBoard ? windowBoard?.min ?? [] : undefined;
    const list = resolvePlayerStatLeaderRows({
      phase: useWindowBoard ? "season" : phase,
      mode,
      metric: "min",
      season: source ?? bundle.season.min ?? [],
      playoffs: bundle.playoffs?.min ?? [],
    });
    const map = new Map<string, number>();
    for (const row of list) map.set(String(row.playerId), row.value);
    return map;
  }, [bundle, phase, mode, useWindowBoard, windowBoard]);

  const shotParts = nbaShotPctParts(metric);
  const showAttempts = wide && shotParts != null;
  const showMinutes =
    wide &&
    metric !== "min" &&
    BASIC_BOX_WITH_MIN.has(metric) &&
    activeGroupId === "basic";

  const emptyCopy = leagueStatsTableEmptyCopy(lang, mode);
  const showEmptyTable = !loading && leaders.length === 0;

  return (
    <View style={styles.root}>
      {loading ? (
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
              setMode(coercePlayerModeForPhase(p, mode));
            }}
          />
          <NbaLeagueStatsSegmentNative
            options={modeOptions}
            value={mode}
            labelFor={modeTabLabel}
            onChange={applyMode}
          />
          <View style={styles.sideNote}>
            <Text style={styles.sideNoteLine} numberOfLines={1}>
              <PlayerFormIconNative form="hot" size={11} />
              {lang === "ja" ? " は最近好調" : " recently hot"}
            </Text>
            <Text style={styles.sideNoteLine} numberOfLines={1}>
              <PlayerFormIconNative form="cold" size={11} />
              {lang === "ja" ? " は最近不調" : " recently cold"}
            </Text>
          </View>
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
        ].join(" · ")}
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
              const showAdvancedLabel = index === 1;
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
                        style={[
                          styles.railChip,
                          active && styles.railChipActive,
                        ]}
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
          <Text
            style={styles.metricHint}
            numberOfLines={2}
          >
            {nbaLocalizedText(lang, metricMeta.hint)}
          </Text>

          {showEmptyTable ? (
            <NbaLeagueStatsTableEmptyNative copy={emptyCopy} />
          ) : (
          <ScrollView
            style={styles.tableScroll}
            contentContainerStyle={{ paddingBottom: bottomContentReserveY + 76 }}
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
                  onPress={() =>
                    setSortDir((d) => (d === "desc" ? "asc" : "desc"))
                  }
                  hitSlop={4}
                  style={styles.thPlayerBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.th}>{chrome.playerCol}</Text>
                  <Text style={styles.thSortDir}>
                    {sortDir === "desc" ? chrome.sortDesc : chrome.sortAsc}
                  </Text>
                  <MaterialCommunityIcons
                    name={sortDir === "desc" ? "arrow-down" : "arrow-up"}
                    size={11}
                    color={CYBER_TAB_CYAN}
                  />
                </Pressable>
                <Text style={[styles.th, styles.colTeamHead]}>
                  {chrome.teamCol}
                </Text>
                <Text style={[styles.th, styles.colGp]}>GP</Text>
                {showMinutes ? (
                  <Text style={[styles.th, styles.colMin]}>MIN</Text>
                ) : null}
                {showAttempts ? (
                  <Text style={[styles.th, styles.colAtt]}>
                    {shotParts.attShort}
                  </Text>
                ) : null}
                <Text style={[styles.th, styles.colMetric]}>
                  {metricMeta.short}
                </Text>
              </View>
              {leaders.map((row, index) => {
                const rank = index + 1;
                const teamPrimary =
                  getTeamPrimaryColor("nba", row.teamId) ?? "#5cf0b5";
                return (
                  <Pressable
                    key={row.playerId}
                    onPress={() => onSelectPlayer?.(row.playerId)}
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
                    <Text style={[styles.tdRank, { color: rankColor(rank) }]}>
                      {rank}
                    </Text>
                    <View style={styles.playerName}>
                      <Text style={styles.tdPlayer} numberOfLines={1}>
                        {formatNbaPlayerListName(row.playerName, row.playerId)}
                      </Text>
                      {favoritePlayerIds.has(String(row.playerId)) ? (
                        <NbaFavoriteMarkNative />
                      ) : null}
                      <PlayerFormIconNative form={formMap.get(String(row.playerId))} />
                    </View>
                    <View style={styles.colTeam}>
                      <TeamAbbrBadgeNative teamId={row.teamId} />
                    </View>
                    <Text style={styles.tdGp}>{row.gamesPlayed}</Text>
                    {showMinutes ? (
                      <Text style={styles.tdMin}>
                        {formatShotPerGame(
                          row.mpg ??
                            minutesByPlayer.get(String(row.playerId)) ??
                            (phase === "season" && !useWindowBoard
                              ? hubMinutesByPlayer.get(String(row.playerId))
                              : undefined)
                        )}
                      </Text>
                    ) : null}
                    {showAttempts ? (
                      <Text style={styles.tdAtt}>
                        {formatShotPerGame(row.att)}
                      </Text>
                    ) : null}
                    <Text style={styles.tdMetric}>
                      {formatPlayerLeaderValue(metric, row.value)}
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
      <PageBannerDockNative placement="player_leaders" />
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
  sideNote: {
    flexShrink: 1,
    justifyContent: "center",
    gap: 1,
    marginLeft: 2,
  },
  sideNoteLine: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.55)",
    fontSize: 9,
    fontWeight: "600",
    lineHeight: 12,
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
  railScroll: { flex: 1 },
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
  thPlayerBtn: {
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
  colTeamHead: { width: 46 },
  colGp: { width: 28, textAlign: "right" },
  colMin: { width: 36, textAlign: "right" },
  colAtt: { width: 40, textAlign: "right" },
  colMetric: { width: 52, textAlign: "right", color: CYBER_TAB_CYAN },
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
  playerName: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tdPlayer: {
    flexShrink: 1,
    minWidth: 0,
    fontFamily: "Oxanium_600SemiBold",
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
    fontSize: 13,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    includeFontPadding: false,
    transform: [{ skewX: "-6deg" }],
  },
  colTeam: {
    width: 46,
    alignItems: "flex-start",
    justifyContent: "center",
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
  tdMin: {
    width: 36,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdAtt: {
    width: 40,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdMetric: {
    width: 52,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    fontWeight: "700",
    color: CYBER_TAB_CYAN,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
});
