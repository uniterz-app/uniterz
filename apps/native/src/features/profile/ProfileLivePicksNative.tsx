/**
 * プロフィールの進行中予想。Result Drop と同じ試合日で、開始済み・未確定だけ。
 */
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { L, resolveLocalizedLang } from "../../../../../lib/i18n/localize";
import {
  PROFILE_SETTLED_TODAY_COLLAPSED_MAX,
  profileSettledTodayShowAllLabel,
} from "../../../../../lib/profile/profileSettledTodayShowAll";
import { formatNbaSlateDateLabel } from "../../../../../lib/games/latestNbaSlate";
import type { MainTabParamList } from "../../navigation/types";
import ResultPostCardNative from "../results/ResultPostCardNative";
import ResultDayStripNative from "../results/ResultDayStripNative";
import {
  resolveResultPostGameMarket,
  resolveResultPostGameRoundMeta,
  useResultPostsGameMarkets,
  useResultPostsGameRoundMeta,
} from "../../../../../lib/games/useResultPostsGameMarkets";
import ProfileOverviewChartCardNative from "./ProfileOverviewChartCardNative";
import { profileOverviewChartSubtitleStyle } from "./profileOverviewChartShell";
import { useNativeProfileLivePicks } from "./useNativeProfileLivePicks";

type Props = {
  uid: string | null | undefined;
  language: string;
};

export default function ProfileLivePicksNative({ uid, language }: Props) {
  const lang = resolveLocalizedLang(language);
  const navigation = useNavigation();
  const nowMs = Date.now();
  const { posts, slateDateKey } = useNativeProfileLivePicks(uid, !!uid);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const expandKey = `${uid ?? ""}|${slateDateKey}`;
  const expanded = expandedKey === expandKey;
  const visiblePosts = useMemo(
    () => (expanded ? posts : posts.slice(0, PROFILE_SETTLED_TODAY_COLLAPSED_MAX)),
    [expanded, posts]
  );
  const hiddenCount = expanded ? 0 : Math.max(0, posts.length - PROFILE_SETTLED_TODAY_COLLAPSED_MAX);
  const marketsFromGames = useResultPostsGameMarkets(visiblePosts);
  const roundMetaFromGames = useResultPostsGameRoundMeta(visiblePosts);

  if (posts.length === 0) return null;

  const openPost = (postId: string) => {
    const tabNav = (navigation.getParent?.() ??
      navigation) as BottomTabNavigationProp<MainTabParamList>;
    tabNav.navigate("ResultTab", {
      screen: "ResultDetail",
      params: { postId },
    });
  };

  return (
    <View style={styles.stretch}>
      <ProfileOverviewChartCardNative style={styles.card} topLabel="LIVE">
        <Text style={[profileOverviewChartSubtitleStyle, styles.subtitle]}>
          {L(lang, {
            ja: "この試合日で、始まってまだ確定していない予想",
            en: "Started picks from this slate that are not final yet",
            ko: "이 경기일에서 시작됐지만 아직 확정되지 않은 예측",
            zh: "本比赛日已开始、尚未结算的预测",
            es: "Picks de esta jornada ya empezados y sin cerrar",
            pt: "Palpites desta rodada já começados e sem fechar",
            fr: "Pronos de cette journée déjà commencés, pas encore validés",
          })}
        </Text>
        <View style={styles.list}>
            <ResultDayStripNative
              dateLabel={formatNbaSlateDateLabel(slateDateKey)}
              dayPoints={null}
              showPoints={false}
            />
            {visiblePosts.map((post, index) => (
              <ResultPostCardNative
                key={post.id}
                post={post}
                language={lang}
                nowMs={nowMs}
                viewerUid={null}
                listEnterIndex={index}
                entranceEnabled={false}
                compactSpacing
                compactFace
                gameMarket={resolveResultPostGameMarket(post, marketsFromGames)}
                gameRoundMeta={resolveResultPostGameRoundMeta(post, roundMetaFromGames)}
                onOpenDetail={openPost}
              />
            ))}
            {hiddenCount > 0 ? (
              <Pressable
                onPress={() => setExpandedKey(expandKey)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.showAll, pressed ? { opacity: 0.75 } : null]}
              >
                <Text style={styles.showAllText}>
                  {profileSettledTodayShowAllLabel(language, hiddenCount)}
                </Text>
              </Pressable>
            ) : null}
        </View>
      </ProfileOverviewChartCardNative>
    </View>
  );
}

const styles = StyleSheet.create({
  stretch: {
    alignSelf: "stretch",
    width: "100%",
    marginBottom: 16,
  },
  card: {
    alignSelf: "stretch",
    width: "100%",
    padding: 12,
  },
  subtitle: {
    marginTop: 6,
    maxWidth: 520,
  },
  list: {
    marginTop: 12,
    gap: 8,
  },
  showAll: {
    marginTop: 4,
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(0,245,255,0.06)",
  },
  showAllText: {
    color: "rgba(0,245,255,0.95)",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
});
