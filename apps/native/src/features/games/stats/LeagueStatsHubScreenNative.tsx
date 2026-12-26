/** STATS ハブ — TEAM は RANK / TREND / DEFENSE / STYLE、PLAYER は RANK / TREND / ZONE / STYLE */
import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import GamesNbaSubpageShellNative from "../GamesNbaSubpageShellNative";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "../../rankings/CyberSlantedTabNative";
import NbaLeagueTeamStatsPanelNative from "../teamStats/NbaLeagueTeamStatsPanelNative";
import NbaLeaguePlayerStatLeadersPanelNative from "../playerStats/NbaLeaguePlayerStatLeadersPanelNative";
import LeagueHubPlayerPanelNative from "../leagueHub/LeagueHubPlayerPanelNative";
import LeagueHubTeamPanelNative from "../leagueHub/LeagueHubTeamPanelNative";
import { useNbaLeagueHubNative } from "../leagueHub/useNbaLeagueHubNative";
import NbaStatsSearchBarNative from "./NbaStatsSearchBarNative";
import NbaPlayerTrendListNative from "./NbaPlayerTrendListNative";
import NbaTeamTrendListNative from "./NbaTeamTrendListNative";
import NbaStatsWindowCoachNative from "./NbaStatsWindowCoachNative";
import {
  LeagueStatsCollapseProvider,
  LeagueStatsCollapsibleNative,
  useLeagueStatsCollapseState,
} from "./LeagueStatsCollapseNative";
import { useTrackViewNative } from "../../../analytics/useTrackViewNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";

type TabId = "team" | "player";
type LensId = "rank" | "trend" | "zone" | "defense" | "style";

const PLAYER_LENSES: readonly { id: LensId; label: string; accent: string }[] = [
  { id: "rank", label: "RANK", accent: "#00F5FF" },
  { id: "trend", label: "TREND", accent: "#F6C344" },
  { id: "zone", label: "ZONE", accent: "#6EE7B7" },
  { id: "style", label: "STYLE", accent: "#C084FC" },
];

const TEAM_LENSES: readonly { id: LensId; label: string; accent: string }[] = [
  { id: "rank", label: "RANK", accent: "#00F5FF" },
  { id: "trend", label: "TREND", accent: "#F6C344" },
  { id: "defense", label: "DEFENSE", accent: "#6EE7B7" },
  { id: "style", label: "STYLE", accent: "#C084FC" },
];

type Props = {
  language: "ja" | "en";
  onClose: () => void;
  onSelectTeam: (teamId: string) => void;
  onSelectPlayer?: (playerId: string) => void;
  /** 初期タブ（既定 player）。league は TEAM の STYLE へ */
  initialTab?: TabId | "league";
  /** タブの入口では戻るを出さない */
  showBack?: boolean;
};

export default function LeagueStatsHubScreenNative({
  language,
  onClose,
  onSelectTeam,
  onSelectPlayer,
  initialTab = "player",
  showBack = true,
}: Props) {
  const [tab, setTab] = useState<TabId>(
    initialTab === "team" || initialTab === "league" ? "team" : "player"
  );
  const [lens, setLens] = useState<LensId>(initialTab === "league" ? "style" : "rank");
  const leagueSelected = tab === "team" && lens === "style";
  const lenses = tab === "team" ? TEAM_LENSES : PLAYER_LENSES;
  const lensOnTab = lenses.some((item) => item.id === lens) ? lens : "rank";
  const trendTabRef = useRef<View>(null);
  const lensBarRef = useRef<View>(null);
  const [coachStep, setCoachStep] = useState(0);
  const [tourSeen, setTourSeen] = useState<boolean | null>(null);
  useEffect(() => {
    void AsyncStorage.getItem("nba-stats-lens-tour").then((value) => {
      setTourSeen(value === "1");
    });
  }, []);
  useEffect(() => {
    if (tourSeen !== false) return;
    void AsyncStorage.setItem("nba-stats-lens-tour", "1");
  }, [tourSeen]);
  const [lensRect, setLensRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const coachSteps =
    tab === "player"
      ? [
          {
            id: "trend" as const,
            title: "TREND",
            color: "#F6C344",
            body:
              language === "ja"
                ? "ここで、調子のいい選手と調子が落ちている選手をみることができます。"
                : "See who's heating up and who's cooling off.",
          },
          {
            id: "zone" as const,
            title: "ZONE",
            color: "#6EE7B7",
            body:
              language === "ja"
                ? "エリアごとのシュート成功率がここで見られます。"
                : "See field-goal percentage by shot zone.",
          },
          {
            id: "style" as const,
            title: "STYLE",
            color: "#C084FC",
            body:
              language === "ja"
                ? "選手のスタイルの図がここで見られます。"
                : "See how each player is styled.",
          },
        ]
      : [
          {
            id: "trend" as const,
            title: "TREND",
            color: "#F6C344",
            body:
              language === "ja"
                ? "ここで、直近の成績や連勝・連敗をみることができます。"
                : "See recent form and streaks.",
          },
          {
            id: "defense" as const,
            title: "DEFENSE",
            color: "#6EE7B7",
            body:
              language === "ja"
                ? "ポジション別の失点がここで見られます。"
                : "See points allowed by position.",
          },
          {
            id: "style" as const,
            title: "STYLE",
            color: "#C084FC",
            body:
              language === "ja"
                ? "攻め方、得点の内訳、ラインナップがここで見られます。"
                : "See play style, scoring mix, and lineups.",
          },
        ];
  const coach = tourSeen === false ? coachSteps[coachStep] : undefined;
  const readLensTab = () => {
    const index = lenses.findIndex((item) => item.id === coach?.id);
    lensBarRef.current?.measureInWindow((x, y, width, height) => {
      if (width < 8 || height < 8 || index < 0) return;
      const gap = 8;
      const tabW = (width - gap * (lenses.length - 1)) / lenses.length;
      setLensRect({
        x: x + index * (tabW + gap),
        y: y + 14,
        width: tabW,
        height: 28,
      });
    });
  };
  useEffect(() => {
    readLensTab();
    const timer = setTimeout(readLensTab, 300);
    return () => clearTimeout(timer);
  }, [tab, coachStep]);
  const title = tab === "team" ? "TEAM STATS" : "PLAYER STATS";
  const collapse = useLeagueStatsCollapseState(tab);
  useTrackViewNative(
    tab === "team" ? "Stats: Team" : "Stats: Player",
    tab === "team" ? "games/stats/team" : "games/stats/player"
  );

  return (
    <GamesNbaSubpageShellNative
      title={title}
      eyebrow="STATS"
      onBack={onClose}
      edgeBack={showBack}
      hideBack={showBack ? undefined : false}
      scroll={false}
      contentStyle={styles.shell}
    >
      <LeagueStatsCollapseProvider value={collapse}>
      <View style={styles.tabs}>
        <CyberSlantedTabBarNative fill>
          <CyberSlantedTabNative
            label="TEAM"
            active={tab === "team" && !leagueSelected}
            onPress={() => {
              setTab("team");
              if (leagueSelected) setLens("rank");
              else setLens((cur) => (cur === "zone" ? "defense" : cur));
            }}
            compact
          />
          <CyberSlantedTabNative
            label="PLAYER"
            active={tab === "player"}
            onPress={() => {
              setTab("player");
              setLens((cur) => (cur === "defense" ? "zone" : cur));
            }}
            compact
          />
          <CyberSlantedTabNative
            label="LEAGUE"
            active={leagueSelected}
            onPress={() => {
              setTab("team");
              setLens("style");
            }}
            compact
          />
        </CyberSlantedTabBarNative>
      </View>
      <LeagueStatsCollapsibleNative zIndex={20}>
      <View style={styles.search}>
        <NbaStatsSearchBarNative
          key={tab}
          kind={tab}
          language={language}
          onSelect={(hit) => {
            if (hit.kind === "team") {
              onSelectTeam(hit.id);
              return;
            }
            onSelectPlayer?.(hit.id);
          }}
        />
      </View>
      </LeagueStatsCollapsibleNative>
      <View style={styles.lensRow}>
        <View
          ref={lensBarRef}
          collapsable={false}
          onLayout={() => {
            readLensTab();
            setTimeout(readLensTab, 300);
          }}
        >
        <CyberSlantedTabBarNative fill>
          {lenses.map((item) => (
            <View key={item.id} style={styles.lensTab}>
              <CyberSlantedTabNative
                label={item.label}
                active={lensOnTab === item.id}
                onPress={() => setLens(item.id)}
                compact
                glow="tight"
                theme={{ accent: item.accent }}
              />
            </View>
          ))}
        </CyberSlantedTabBarNative>
        </View>
      </View>
      <View style={styles.body}>
        {lensOnTab === "rank" && tab === "team" ? (
          <NbaLeagueTeamStatsPanelNative
            language={language}
            onSelectTeam={onSelectTeam}
          />
        ) : null}
        {lensOnTab === "rank" && tab === "player" ? (
          <NbaLeaguePlayerStatLeadersPanelNative
            language={language}
            onSelectPlayer={onSelectPlayer}
          />
        ) : null}
        {lensOnTab !== "rank" ? (
          <StatsLensBodyNative
            tab={tab}
            lens={lensOnTab}
            language={language}
            onSelectTeam={onSelectTeam}
            onSelectPlayer={onSelectPlayer}
          />
        ) : null}
      </View>
      {coach ? (
        <NbaStatsWindowCoachNative
          key={`${tab}-${coach.id}`}
          targetRef={trendTabRef}
          anchorRect={lensRect}
          active
          language={language}
          seenId="nba-stats-lens-tour"
          allowWithoutUser
          repeat
          centerCard
          ringColor={coach.color}
          cardBorderColor={coach.color}
          title={coach.title}
          body={coach.body}
          onDismiss={() => {
            const last = coachStep + 1 >= coachSteps.length;
            if (last) {
              setTourSeen(true);
              void AsyncStorage.setItem("nba-stats-lens-tour", "1");
              return;
            }
            setLensRect(null);
            setCoachStep((step) => step + 1);
          }}
        />
      ) : null}
      </LeagueStatsCollapseProvider>
    </GamesNbaSubpageShellNative>
  );
}

function StatsLensBodyNative({
  tab,
  lens,
  language,
  onSelectTeam,
  onSelectPlayer,
}: {
  tab: TabId;
  lens: Exclude<LensId, "rank">;
  language: "ja" | "en";
  onSelectTeam: (teamId: string) => void;
  onSelectPlayer?: (playerId: string) => void;
}) {
  const { hub, loading } = useNbaLeagueHubNative();
  const { bottomContentReserveY } = useBottomTabBarInsets();
  if (lens === "trend" && hub) {
    return tab === "team" ? (
      <NbaTeamTrendListNative
        hub={hub}
        language={language}
        onSelectTeam={onSelectTeam}
      />
    ) : (
      <NbaPlayerTrendListNative
        hub={hub}
        language={language}
        onSelectPlayer={onSelectPlayer}
      />
    );
  }
  if (lens === "trend") {
    return <ActivityIndicator color={CYBER_TAB_CYAN} style={styles.spinner} />;
  }

  return (
    <ScrollView
      style={styles.lensScroll}
      contentContainerStyle={[styles.lensContent, { paddingBottom: bottomContentReserveY + 88 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {loading && !hub ? (
        <ActivityIndicator color={CYBER_TAB_CYAN} style={styles.spinner} />
      ) : tab === "team" ? (
        <LeagueHubTeamPanelNative
          hub={hub}
          lang={language}
          section={lens === "defense" ? "defense" : "style"}
          sections={lens === "defense" ? ["defense"] : ["style", "scoring", "lineup"]}
          onSelectTeam={onSelectTeam}
        />
      ) : hub ? (
        <LeagueHubPlayerPanelNative
          hub={hub}
          lang={language}
          section={lens === "zone" ? "zone" : "style"}
          sections={lens === "zone" ? ["zone"] : ["style"]}
          onSelectPlayer={(id) => onSelectPlayer?.(id)}
        />
      ) : (
        <Text style={styles.empty}>
          {language === "ja" ? "まだデータがありません" : "No data yet"}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  tabs: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 2,
  },
  /** LEAGUE 下段タブへ線が届くよう、間の余白だけ詰める */
  tabsLeague: {
    paddingBottom: 0,
  },
  search: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  lensRow: {
    zIndex: 5,
    paddingHorizontal: 12,
    paddingBottom: 28,
  },
  lensTab: { flex: 1, minWidth: 0 },
  body: {
    flex: 1,
  },
  lensScroll: { flex: 1 },
  lensContent: {
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  spinner: { marginTop: 32 },
  empty: {
    marginTop: 24,
    textAlign: "center",
    color: "rgba(255,255,255,0.55)",
    fontFamily: METRIC_FONT,
    fontSize: 12,
  },
});
