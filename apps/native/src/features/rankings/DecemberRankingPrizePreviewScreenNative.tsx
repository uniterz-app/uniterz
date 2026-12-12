/**
 * __DEV__ — 12月月間ランキングの 1 / 2 / 3 / 100 位に載せる景品アイコン。
 */
import { ScrollView, StyleSheet, Text, View } from "react-native";
import MobilePageShell from "../profile/mobileScreens/MobilePageShell";
import { CyberRankingListRowNative } from "./CyberRankingListRowNative";
import { december2026MonthlyPrizeKindForRank } from "../../../../../lib/campaigns/december2026RankingPrizes";
import type { RankingsLanguage } from "./rankingsTexts";
import { JP_600, JP_700 } from "../profile/reports/reportThemeNative";

const ROWS: { rank: number; name: string; score: number; caption: string }[] = [
  { rank: 1, name: "CHIKI", score: 412.6, caption: "Mega Mystery Box" },
  { rank: 2, name: "KAITO", score: 398.2, caption: "Ballers ×2" },
  { rank: 3, name: "RIKU", score: 381.4, caption: "パック ×5" },
  { rank: 100, name: "YUKI", score: 210.8, caption: "パック ×2（ぴったり）" },
];

export default function DecemberRankingPrizePreviewScreenNative({
  language,
  onClose,
}: {
  language: RankingsLanguage;
  onClose: () => void;
}) {
  return (
    <MobilePageShell
      title="12月 景品アイコン"
      eyebrow="DEV"
      subtitle="月間ランキングの 1・2・3・100位。名前とスコアのあいだ"
      onClose={onClose}
      appBackground
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.hint}>
          本番は 12月の月間タブだけ。DEV では月間タブでも出る。
        </Text>
        {ROWS.map((row) => (
          <View key={row.rank} style={styles.block}>
            <Text style={styles.caption}>{row.caption}</Text>
            <CyberRankingListRowNative
              rank={row.rank}
              displayName={row.name}
              metric="totalScore"
              counted={row.score}
              posts={38}
              countryCode="JP"
              avgRow={{ avgTotalScore: 10.9 }}
              language={language}
              isPro={row.rank <= 2}
              prizeKind={december2026MonthlyPrizeKindForRank(row.rank)}
            />
          </View>
        ))}
      </ScrollView>
    </MobilePageShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 14,
  },
  hint: {
    color: "rgba(255,255,255,0.45)",
    fontFamily: JP_600,
    fontSize: 12,
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  block: {
    gap: 6,
  },
  caption: {
    color: "#67e8f9",
    fontFamily: JP_700,
    fontSize: 11,
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
});
