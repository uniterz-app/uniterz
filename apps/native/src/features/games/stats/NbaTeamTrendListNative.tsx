/** チーム TREND。選手と同じく左に指標、右に1枚の順位 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { LeagueHubRecord, NbaLeagueHubDoc } from "../../../../../../lib/nba/leagueHub/leagueHubTypes";
import { getNbaTeamNicknameById } from "../../../../../../lib/nba-team-names";
import { getTeamPrimaryColor } from "../../../../../../lib/team-colors";
import { METRIC_FONT, RANK_DISPLAY_FONT } from "../../rankings/rankingsUiTheme";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import { useMyNbaFavoritesNative } from "../../profile/useMyNbaFavoritesNative";
import { NbaFavoriteMarkNative } from "../NbaFavoriteStarButtonNative";
import PageBannerDockNative from "../../ads/PageBannerDockNative";
import {
  LeagueStatsRailFrameNative,
  useLeagueStatsCollapse,
  useLeagueStatsRailMotion,
} from "./LeagueStatsCollapseNative";
import { leagueStatsRailWidth } from "./leagueStatsRailWidth";

type TrendId =
  | "l10"
  | "streak"
  | "home"
  | "away"
  | "over"
  | "east"
  | "west"
  | "b2b"
  | "close"
  | "three";

const GROUPS: readonly { label: string; ids: readonly TrendId[] }[] = [
  { label: "FORM", ids: ["l10", "streak"] },
  { label: "PLACE", ids: ["home", "away"] },
  { label: "OPP", ids: ["over", "east", "west"] },
  { label: "SPOT", ids: ["b2b", "close", "three"] },
];

const LABEL: Record<TrendId, string> = {
  l10: "L10",
  streak: "STRK",
  home: "HOME",
  away: "AWAY",
  over: ".500",
  east: "EAST",
  west: "WEST",
  b2b: "B2B",
  close: "CLOSE",
  three: "3IN4",
};

const HINT: Record<TrendId, { ja: string; en: string }> = {
  l10: { ja: "直近10試合の勝率。", en: "Win percentage over the last 10 games." },
  streak: { ja: "いまの連勝・連敗。連勝が上。", en: "Current streak. Win streaks rank higher." },
  home: { ja: "ホームの勝率。", en: "Home win percentage." },
  away: { ja: "アウェーの勝率。", en: "Road win percentage." },
  over: { ja: "勝率.500以上の相手への勝率。", en: "Win percentage against teams at or above .500." },
  east: { ja: "東カンファレンスの相手への勝率。", en: "Win percentage against the East." },
  west: { ja: "西カンファレンスの相手への勝率。", en: "Win percentage against the West." },
  b2b: { ja: "連戦の2日目の勝率。", en: "Win percentage on the second night of a back-to-back." },
  close: { ja: "5点差以内で終わった試合の勝率。", en: "Win percentage in games decided by 5 points or fewer." },
  three: { ja: "4日間で3試合目の勝率。", en: "Win percentage in the third game in four days." },
};

type Row = {
  teamId: string;
  value: string;
  sort: number;
  games: number | null;
  /** 勝敗。表が広がったときだけ出す。連勝連敗は value 側 */
  record: string | null;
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

function pct(record: LeagueHubRecord | null | undefined): number | null {
  if (!record) return null;
  const n = record.wins + record.losses;
  if (n <= 0) return null;
  return (100 * record.wins) / n;
}

function rowsFor(hub: NbaLeagueHubDoc, id: TrendId): Row[] {
  return hub.teams
    .flatMap<Row>((team) => {
      if (id === "streak") {
        const streak = team.streak;
        if (!streak || streak.count <= 0) return [];
        const signed = streak.kind === "W" ? streak.count : -streak.count;
        return [{
          teamId: team.teamId,
          value: `${streak.kind}${streak.count}`,
          sort: signed,
          games: null,
          record: null,
        }];
      }
      const record =
        id === "l10"
          ? team.last10
          : id === "home"
            ? team.home
            : id === "away"
              ? team.away
              : id === "over"
                ? team.vsOver500
                : id === "east"
                  ? team.vsEast
                  : id === "west"
                    ? team.vsWest
                    : id === "b2b"
                      ? team.b2b
                      : id === "close"
                        ? team.close
                        : team.threeInFour;
      const value = pct(record);
      if (value == null || !record) return [];
      return [
        {
          teamId: team.teamId,
          value: `${value.toFixed(1)}%`,
          sort: value,
          games: record.wins + record.losses,
          record: `${record.wins}-${record.losses}`,
        },
      ];
    })
    .sort((a, b) => b.sort - a.sort);
}

export default function NbaTeamTrendListNative({
  hub,
  language,
  onSelectTeam,
}: {
  hub: NbaLeagueHubDoc;
  language: string;
  onSelectTeam: (teamId: string) => void;
}) {
  const [id, setId] = useState<TrendId>("l10");
  const railW = leagueStatsRailWidth(useWindowDimensions().width);
  const { pinned, wide, railWidth, onRailDragStart, onRailScroll } = useLeagueStatsRailMotion(railW);
  const { onTableScroll } = useLeagueStatsCollapse();
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { favorites } = useMyNbaFavoritesNative();
  const favoriteTeamId = favorites.favoriteNbaTeamId
    ? String(favorites.favoriteNbaTeamId)
    : null;
  const hint = language === "ja" ? HINT[id].ja : HINT[id].en;
  const rows = rowsFor(hub, id);
  const showGames = id !== "streak";
  const showRecord = wide && id !== "streak";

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
              <Text style={[styles.th, styles.nameHead]}>TEAM</Text>
              {showGames ? <Text style={[styles.th, styles.colGames]}>G</Text> : null}
              <Text style={[styles.th, styles.colMetric, showRecord ? styles.colMetricWide : null]}>
                {LABEL[id]}
              </Text>
            </View>
            {rows.map((row, index) => {
              const rank = index + 1;
              const color = getTeamPrimaryColor("nba", row.teamId) ?? "#5cf0b5";
              return (
                <Pressable
                  key={row.teamId}
                  onPress={() => onSelectTeam(row.teamId)}
                  style={({ pressed }) => [styles.row, pressed ? styles.rowPressed : null]}
                >
                  {({ pressed }) => (
                    <>
                      <LinearGradient
                        colors={[hexToRgba(color, 0.18), hexToRgba(color, 0.1), "rgba(0,0,0,0)"]}
                        locations={[0, 0.5, 1]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        pointerEvents="none"
                        style={StyleSheet.absoluteFillObject}
                      />
                      {pressed ? <View pointerEvents="none" style={styles.wash} /> : null}
                      <Text style={[styles.tdRank, { color: rankColor(rank) }]}>{rank}</Text>
                      <View style={styles.name}>
                        <Text style={styles.tdName} numberOfLines={1}>
                          {getNbaTeamNicknameById(row.teamId).toUpperCase()}
                        </Text>
                        {favoriteTeamId === String(row.teamId) ? <NbaFavoriteMarkNative /> : null}
                      </View>
                      {showGames ? (
                        <Text style={styles.tdGames}>{row.games ?? "—"}</Text>
                      ) : null}
                      <Text style={[styles.tdMetric, showRecord ? styles.colMetricWide : null]}>
                        {showRecord && row.record ? `${row.value}  ${row.record}` : row.value}
                      </Text>
                    </>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
      <PageBannerDockNative placement="team_leaders" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  split: { flex: 1, flexDirection: "row", minHeight: 0 },
  railWrap: {
    flex: 1,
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
  },
  railChip: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.26)",
    borderRadius: 2,
    paddingVertical: 9,
    alignItems: "center",
  },
  railChipActive: { borderColor: CYBER_TAB_CYAN, backgroundColor: CYBER_TAB_CYAN },
  railChipLabel: {
    fontFamily: METRIC_FONT,
    color: CYBER_TAB_CYAN,
    fontSize: 9,
    fontWeight: "700",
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
  colGames: { width: 36, textAlign: "right" },
  colMetric: { width: 64, textAlign: "right", color: CYBER_TAB_CYAN },
  colMetricWide: { width: 108 },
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
    transform: [{ skewX: "-10deg" }],
  },
  name: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 4 },
  tdName: {
    flexShrink: 1,
    fontFamily: "Oxanium_600SemiBold",
    color: "rgba(255,255,255,0.92)",
    fontSize: 14,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    transform: [{ skewX: "-6deg" }],
  },
  tdGames: {
    width: 36,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  tdMetric: {
    width: 64,
    textAlign: "right",
    fontFamily: METRIC_FONT,
    fontWeight: "700",
    color: CYBER_TAB_CYAN,
    fontSize: 13,
    transform: [{ skewX: "-6deg" }],
  },
});
