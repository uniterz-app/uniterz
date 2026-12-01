/** カンファレンス順位 + NBA Cup（グループ / トーナメント） */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { acquireAppPageAtmosphere } from "../../../../../../lib/ui/appPageAtmosphere";
import GamesNbaSubpageShellNative from "../GamesNbaSubpageShellNative";
import { useFirebaseUser } from "../../../auth/FirebaseUserProvider";
import { useNativeUserLanguage } from "../../../hooks/useNativeUserLanguage";
import type { GamesStackParamList } from "../../../navigation/types";
import NbaLeagueStandingsPanelNative from "../standings/NbaLeagueStandingsPanelNative";
import NbaCupStandingsPanelNative from "../standings/NbaCupStandingsPanelNative";
import NbaCupBracketPanelNative from "../standings/NbaCupBracketPanelNative";
import StandingsCupTabsNative, {
  type StandingsCupTabId,
} from "../standings/StandingsCupTabsNative";
import {
  LeagueStatsCollapseProvider,
  LeagueStatsCollapsibleNative,
  useLeagueStatsCollapseState,
} from "../stats/LeagueStatsCollapseNative";

type StandingsTab = "standings" | "cup";
type CupSubTab = "groups" | "bracket";

export default function StandingsScreenNative() {
  const navigation =
    useNavigation<NativeStackNavigationProp<GamesStackParamList>>();
  const isFocused = useIsFocused();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  const lang = language === "ja" ? "ja" : "en";
  const [tab, setTab] = useState<StandingsTab>("standings");
  const [cupSub, setCupSub] = useState<CupSubTab>("groups");
  const collapse = useLeagueStatsCollapseState(
    tab === "cup" ? `cup:${cupSub}` : tab
  );

  /** CUP タブ中だけ画面全体を金寄りの背景トーンに */
  useEffect(() => {
    if (tab !== "cup" || !isFocused) return;
    return acquireAppPageAtmosphere("nba-cup");
  }, [tab, isFocused]);
  const onSelectTeam = (teamId: string) =>
    navigation.navigate("TeamDetailPreview", { teamId });
  const onSelectGame = (gameId: string) =>
    navigation.navigate("GamesHome", { openPredictGameId: gameId });

  const onSelectTab = (id: StandingsCupTabId) => {
    if (id === "standings") {
      setTab("standings");
      return;
    }
    if (id === "cup") {
      setTab("cup");
      return;
    }
    setTab("cup");
    setCupSub(id);
  };

  return (
    <GamesNbaSubpageShellNative
      eyebrow="GAMES"
      title="STANDINGS"
      onBack={() => navigation.goBack()}
      scroll={false}
      contentStyle={styles.shell}
    >
      <LeagueStatsCollapseProvider value={collapse}>
      <LeagueStatsCollapsibleNative>
      <View style={[styles.tabs, tab === "cup" ? styles.tabsCup : null]}>
        <StandingsCupTabsNative
          tab={tab}
          cupSub={cupSub}
          onSelect={onSelectTab}
        />
      </View>
      </LeagueStatsCollapsibleNative>
      <View style={styles.body}>
        {tab === "standings" ? (
          <View style={styles.standings}>
            <NbaLeagueStandingsPanelNative language={lang} onSelectTeam={onSelectTeam} />
          </View>
        ) : cupSub === "groups" ? (
          <View style={styles.standings}>
            <NbaCupStandingsPanelNative
              language={lang}
              onSelectTeam={onSelectTeam}
              onSelectGame={onSelectGame}
            />
          </View>
        ) : (
          <View style={styles.bracket}>
            <NbaCupBracketPanelNative
              language={lang}
              onSelectTeam={onSelectTeam}
              onSelectGame={onSelectGame}
            />
          </View>
        )}
      </View>
      </LeagueStatsCollapseProvider>
    </GamesNbaSubpageShellNative>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  /** LeagueStatsHubScreenNative の tabs と同じ */
  tabs: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 2,
  },
  /** CUP 下段タブへ線が届くよう、間の余白だけ詰める（LEAGUE と同じ） */
  tabsCup: {
    paddingBottom: 0,
  },
  body: { flex: 1 },
  standings: { flex: 1, paddingHorizontal: 12 },
  /** ブラケットは画面端まで伸ばし、途中で切れないようにする */
  bracket: { flex: 1 },
});
