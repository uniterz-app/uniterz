/** 選手 TREND。順位表と同じ行で、リストは1種類だけ出す */
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { NbaLeagueHubDoc } from "../../../../../../lib/nba/leagueHub/leagueHubTypes";
import { formatNbaPlayerListName } from "../../../../../../lib/nba/formatNbaPlayerListName";
import { getTeamPrimaryColor } from "../../../../../../lib/team-colors";
import { METRIC_FONT, RANK_DISPLAY_FONT } from "../../rankings/rankingsUiTheme";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import { useMyNbaFavoritesNative } from "../../profile/useMyNbaFavoritesNative";
import { NbaFavoriteMarkNative } from "../NbaFavoriteStarButtonNative";
import TeamAbbrBadgeNative from "../TeamAbbrBadgeNative";
import { PlayerFormIconNative } from "../leagueHub/PlayerFormIconNative";
import PageBannerDockNative from "../../ads/PageBannerDockNative";
import {
  LeagueStatsRailFrameNative,
  useLeagueStatsCollapse,
  useLeagueStatsRailMotion,
} from "./LeagueStatsCollapseNative";
import { leagueStatsRailWidth } from "./leagueStatsRailWidth";

type TrendId =
  | "hot"
  | "cold"
  | "up"
  | "down"
  | "high"
  | "streak"
  | "on"
  | "off"
  | "onoff"
  | "mvp"
  | "rookies"
  | "dpoy"
  | "sixth"
  | "mip";

const GROUPS: readonly { label: string; ids: readonly TrendId[] }[] = [
  { label: "FORM", ids: ["hot", "cold", "up", "down"] },
  { label: "COURT", ids: ["on", "off", "onoff"] },
  { label: "MARKS", ids: ["high", "streak"] },
  { label: "LADDER", ids: ["mvp", "rookies", "dpoy", "sixth", "mip"] },
];

const HINT: Record<TrendId, { ja: string; en: string }> = {
  hot: {
    ja: "直近5試合の平均得点が、それより前より上がっている選手。数字は直近の平均得点。",
    en: "Scoring up over the last 5 games. The number is recent points per game.",
  },
  cold: {
    ja: "直近5試合の平均得点が、それより前より下がっている選手。数字は直近の平均得点。",
    en: "Scoring down over the last 5 games. The number is recent points per game.",
  },
  up: {
    ja: "前の季より平均得点が上がった選手。数字は1試合あたりの増分。",
    en: "Points per game up from last season. The number is the gain.",
  },
  down: {
    ja: "前の季より平均得点が下がった選手。数字は1試合あたりの減少。",
    en: "Points per game down from last season. The number is the drop.",
  },
  high: {
    ja: "今季の1試合得点の最高。数字はその試合の得点。",
    en: "Highest points in a game this season.",
  },
  streak: {
    ja: "20点以上が続いている試合数。3試合以上。",
    en: "Active streak of 20-point games, at least 3.",
  },
  on: {
    ja: "コートにいるときのチームの得失点差。オン400分・オフ150分以上の上位30人。",
    en: "On-court net rating. At least 400 minutes on and 150 off. Top 30.",
  },
  off: {
    ja: "コートにいないときのチームの得失点差。オン400分・オフ150分以上の上位30人。",
    en: "Off-court net rating. At least 400 minutes on and 150 off. Top 30.",
  },
  onoff: {
    ja: "いるときといないときの得失点差。同じ出場時間で、差の大きい上位20人。",
    en: "On minus off net rating, same minutes. Top 20 gaps.",
  },
  mvp: {
    ja: "MVPの試算。65試合に届く選手を、PIE・効率込み得点・チーム勝率で並べた順。数字は平均得点。",
    en: "MVP estimate. The number is points per game.",
  },
  rookies: {
    ja: "新人賞の試算。前季まで出場がなく、指名が2020年以降かドラフト外。数字は平均得点。",
    en: "Rookie of the year estimate. The number is points per game.",
  },
  dpoy: {
    ja: "最優秀守備選手の試算。数字は平均得点。",
    en: "Defensive player estimate. The number is points per game.",
  },
  sixth: {
    ja: "シックスマンの試算。ベンチのほうが多い選手。数字は平均得点。",
    en: "Sixth man estimate. The number is points per game.",
  },
  mip: {
    ja: "最も成長した選手の試算。前季20試合以上で平均25点未満。数字は平均得点。",
    en: "Most improved estimate. The number is points per game.",
  },
};

const LABEL: Record<TrendId, string> = {
  hot: "HOT",
  cold: "COLD",
  up: "UP",
  down: "DOWN",
  high: "HIGH",
  streak: "STREAK",
  on: "ON",
  off: "OFF",
  onoff: "ON/OFF",
  mvp: "MVP",
  rookies: "ROY",
  dpoy: "DPOY",
  sixth: "6TH",
  mip: "MIP",
};

type Row = {
  key: string;
  playerId: string;
  name: string;
  teamId: string;
  value: string;
  form: "hot" | "cold" | null;
  /** リストが広がったとき、比べた相手の数字 */
  compare: string | null;
  compareKind: "before" | "prior" | null;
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

function formOf(hub: NbaLeagueHubDoc, playerId: string): "hot" | "cold" | null {
  if (hub.hot.some((r) => r.playerId === playerId)) return "hot";
  if (hub.cold.some((r) => r.playerId === playerId)) return "cold";
  return null;
}

function rowsFor(hub: NbaLeagueHubDoc, id: TrendId): Row[] {
  const form = (playerId: string) => formOf(hub, playerId);
  if (id === "hot" || id === "cold") {
    return hub[id].map((r) => ({
      key: r.playerId,
      playerId: r.playerId,
      name: r.name,
      teamId: r.teamId,
      value: r.recent.toFixed(1),
      form: id,
      compare: r.before.toFixed(1),
      compareKind: "before",
    }));
  }
  if (id === "up" || id === "down") {
    const list = id === "up" ? hub.ptsDelta?.up : hub.ptsDelta?.down;
    return (list ?? []).map((r) => ({
      key: r.playerId,
      playerId: r.playerId,
      name: r.name,
      teamId: r.teamId,
      value: `${r.diff > 0 ? "+" : ""}${r.diff.toFixed(1)}`,
      form: form(r.playerId),
      compare: r.prevPts.toFixed(1),
      compareKind: "prior",
    }));
  }
  if (id === "high") {
    return (hub.highs.pts ?? []).map((r) => ({
      key: `${r.playerId}-${r.gameId}`,
      playerId: r.playerId,
      name: r.name,
      teamId: r.teamId,
      value: String(r.value),
      form: form(r.playerId),
      compare: null,
      compareKind: null,
    }));
  }
  if (id === "on" || id === "off" || id === "onoff") {
    const valueOf = (onNet: number, offNet: number) =>
      id === "on" ? onNet : id === "off" ? offNet : onNet - offNet;
    return hub.players
      .flatMap((player) => {
        const row = player.onOff;
        if (!row || row.onMin < 400 || row.offMin < 150) return [];
        const n = valueOf(row.onNet, row.offNet);
        return [
          {
            key: player.playerId,
            playerId: player.playerId,
            name: player.name,
            teamId: player.teamId,
            value: `${n > 0 ? "+" : ""}${n.toFixed(1)}`,
            form: form(player.playerId),
            compare: null,
            compareKind: null,
            sort: n,
          },
        ];
      })
      .sort((a, b) => b.sort - a.sort)
      .slice(0, id === "onoff" ? 20 : 30)
      .map(({ sort: _sort, ...row }) => row);
  }
  if (id === "streak") {
    return hub.streaks.pts20.map((r) => ({
      key: r.playerId,
      playerId: r.playerId,
      name: r.name,
      teamId: r.teamId,
      value: String(r.count),
      form: form(r.playerId),
      compare: null,
      compareKind: null,
    }));
  }
  const ladder =
    id === "mvp"
      ? hub.mvp
      : id === "rookies"
        ? hub.rookies
        : id === "dpoy"
          ? hub.dpoy
          : id === "sixth"
            ? hub.sixth
            : hub.mip;
  return (ladder ?? []).map((r) => ({
    key: r.playerId,
    playerId: r.playerId,
    name: r.name,
    teamId: r.teamId,
    value: r.pts.toFixed(1),
    form: form(r.playerId),
    compare: null,
    compareKind: null,
  }));
}

export default function NbaPlayerTrendListNative({
  hub,
  language,
  onSelectPlayer,
}: {
  hub: NbaLeagueHubDoc;
  language: string;
  onSelectPlayer?: (playerId: string) => void;
}) {
  const [id, setId] = useState<TrendId>("hot");
  const railW = leagueStatsRailWidth(useWindowDimensions().width);
  const { pinned, wide, railWidth, onRailDragStart, onRailScroll } =
    useLeagueStatsRailMotion(railW);
  const { onTableScroll } = useLeagueStatsCollapse();
  const hint = language === "ja" ? HINT[id].ja : HINT[id].en;
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { favorites } = useMyNbaFavoritesNative();
  const favoriteIds = useMemo(
    () => new Set(favorites.favoriteNbaPlayers.map((p) => String(p.playerId))),
    [favorites.favoriteNbaPlayers]
  );
  const rows = rowsFor(hub, id);

  return (
    <View style={styles.root}>
      <View style={styles.split}>
      <LeagueStatsRailFrameNative pinned={pinned} width={railW} animatedWidth={railWidth}>
      <View style={[styles.railWrap, { width: railW }]}>
        <ScrollView
          style={styles.railScroll}
          contentContainerStyle={[styles.railInner, { paddingBottom: bottomContentReserveY }]}
          showsVerticalScrollIndicator={false}
        >
          {GROUPS.map((group) => (
            <View key={group.label} style={styles.railGroup}>
              <Text style={styles.groupLabel}>{group.label}</Text>
              {group.ids.map((metric) => {
                const active = metric === id;
                return (
                  <Pressable
                    key={metric}
                    onPress={() => setId(metric)}
                    style={[styles.railChip, active ? styles.railChipActive : null]}
                  >
                    <Text style={[styles.railChipLabel, active ? styles.railChipLabelActive : null]}>
                      {LABEL[metric]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
      </LeagueStatsRailFrameNative>
      <View style={styles.main}>
      <Text style={styles.metricHint} numberOfLines={2}>
        {hint}
      </Text>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: bottomContentReserveY + 76 }}
        showsVerticalScrollIndicator={false}
        onScroll={(e) => {
          onTableScroll(e);
          onRailScroll(e);
        }}
        onScrollBeginDrag={onRailDragStart}
        scrollEventThrottle={16}
      >
        <View style={styles.head}>
          <Text style={[styles.th, styles.colRank]}>#</Text>
          <Text style={[styles.th, styles.nameHead]}>PLAYER</Text>
          <Text style={[styles.th, styles.colTeam]}>TEAM</Text>
          <Text style={[styles.th, styles.colMetric, wide && (id === "hot" || id === "cold" || id === "up" || id === "down") ? styles.metricColWide : null]}>
            {LABEL[id]}
          </Text>
        </View>
        {rows.length === 0 ? (
          <Text style={styles.empty}>—</Text>
        ) : (
          rows.map((row, index) => {
            const rank = index + 1;
            const teamPrimary = getTeamPrimaryColor("nba", row.teamId) ?? "#5cf0b5";
            return (
              <Pressable
                key={row.key}
                onPress={() => onSelectPlayer?.(row.playerId)}
                style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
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
                    {pressed ? <View pointerEvents="none" style={styles.wash} /> : null}
                    <Text style={[styles.tdRank, { color: rankColor(rank) }]}>{rank}</Text>
                    <View style={styles.name}>
                      <Text style={styles.tdPlayer} numberOfLines={1}>
                        {formatNbaPlayerListName(row.name, row.playerId)}
                      </Text>
                      {favoriteIds.has(String(row.playerId)) ? <NbaFavoriteMarkNative /> : null}
                      <PlayerFormIconNative form={row.form} />
                    </View>
                    <View style={styles.team}>
                      <TeamAbbrBadgeNative teamId={row.teamId} />
                    </View>
                    <View style={[styles.metricCol, wide && row.compare ? styles.metricColWide : null]}>
                      <Text style={styles.tdMetric}>{row.value}</Text>
                      {wide && row.compare ? (
                        <Text style={styles.tdCompare}>
                          {row.compareKind === "prior"
                            ? language === "ja"
                              ? "前季"
                              : "LY"
                            : language === "ja"
                              ? "前"
                              : "WAS"}{" "}
                          {row.compare}
                        </Text>
                      ) : null}
                    </View>
                  </>
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>
      </View>
      </View>
      <PageBannerDockNative placement="player_leaders" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  split: { flex: 1, flexDirection: "row", minHeight: 0 },
  railWrap: {
    flex: 1,
    flexShrink: 0,
    borderRightWidth: 1,
    borderRightColor: "rgba(255,255,255,0.42)",
    backgroundColor: "rgba(4,14,22,0.55)",
  },
  railScroll: { flex: 1 },
  railInner: { paddingHorizontal: 6, paddingTop: 4 },
  railGroup: { marginBottom: 10, gap: 4 },
  groupLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(236,254,255,0.78)",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  railChip: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.26)",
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
    transform: [{ skewX: "-6deg" }],
  },
  railChipLabelActive: { color: "#050508" },
  main: { flex: 1, minWidth: 0, paddingLeft: 10, paddingRight: 12 },
  metricHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.68)",
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 6,
  },
  scroll: { flex: 1 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: "rgba(0,245,255,0.06)",
  },
  th: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.42)",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  colRank: { width: 26 },
  nameHead: { flex: 1 },
  colTeam: { width: 46 },
  colMetric: { width: 52, textAlign: "right", color: CYBER_TAB_CYAN },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    overflow: "hidden",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,245,255,0.08)",
  },
  rowPressed: { transform: [{ scale: 0.985 }] },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,245,255,0.16)" },
  tdRank: {
    width: 26,
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 15,
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-10deg" }],
  },
  name: {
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
    transform: [{ skewX: "-6deg" }],
  },
  team: { width: 46, alignItems: "flex-start" },
  metricCol: { width: 52, alignItems: "flex-end" },
  metricColWide: { width: 64 },
  tdMetric: {
    textAlign: "right",
    fontFamily: METRIC_FONT,
    fontWeight: "700",
    color: CYBER_TAB_CYAN,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdCompare: {
    marginTop: 1,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.48)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.2,
    fontVariant: ["tabular-nums"],
  },
  empty: {
    padding: 24,
    textAlign: "center",
    color: "rgba(255,255,255,0.45)",
    fontFamily: METRIC_FONT,
  },
});
