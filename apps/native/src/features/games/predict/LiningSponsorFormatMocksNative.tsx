/**
 * __DEV__ — Li-Ning 掲載の形。Way of Wade とは別ビジュアル。本番には出さない。
 */
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { JP_400, JP_600, JP_700, OXANIUM_700 } from "../../profile/reports/reportThemeNative";

const HERO_COURT = require("../../../../assets/ads/li-ning-curry-court.jpg");
const HERO_WIDEOPEN = require("../../../../assets/ads/li-ning-curry-wideopen.jpg");
const LINE = "その一歩が、ゲームを変える。";
const SUB = "NBAの興奮を、あなたの足元に。";
const FEED_TITLE = "観るだけじゃない。次は、あなたの番だ。";
const CTA = "シューズをチェック";
const RED = "#E10600";

function Label({ children }: { children: string }) {
  return <Text style={styles.kind}>{children}</Text>;
}

type MockProps = { onPress?: () => void; showKind?: boolean; compact?: boolean };

export function LiningSlimBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>SLIM BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.slim, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Image source={HERO_WIDEOPEN} style={styles.slimImg} resizeMode="cover" />
        <View style={styles.slimScrim} />
        <View style={styles.slimCopy}>
          <Text style={styles.pr}>PR · LI-NING</Text>
          <Text style={styles.slimTitle} numberOfLines={1}>
            {LINE}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

export function LiningLargeBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>LARGE BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.large, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <View style={styles.largeImgClip}>
          <Image source={HERO_COURT} style={styles.largeImg} resizeMode="cover" />
        </View>
        <View style={styles.largeBody}>
          <Text style={styles.prMuted}>PR · LI-NING</Text>
          <Text style={styles.largeTitle}>{LINE}</Text>
          <Text style={styles.largeSub}>{SUB}</Text>
          <Text style={styles.cta}>{CTA}</Text>
        </View>
      </Pressable>
    </View>
  );
}

export function LiningFeedCardNative({ onPress, showKind = true, compact = false }: MockProps) {
  return (
    <View>
      {showKind ? <Label>IN-FEED CARD</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.feed, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={FEED_TITLE}
      >
        <Text style={styles.feedKicker}>PR · LI-NING</Text>
        <Image
          source={HERO_WIDEOPEN}
          style={[styles.feedImg, compact ? styles.feedImgCompact : null]}
          resizeMode="cover"
        />
        <Text style={styles.feedTitle}>{FEED_TITLE}</Text>
        <Text style={styles.feedBody}>{SUB}</Text>
        <View style={styles.feedCta}>
          <Text style={styles.feedCtaLabel}>{CTA}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  kind: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    letterSpacing: 1.4,
    color: "rgba(0,245,255,0.7)",
    marginBottom: 8,
  },
  pr: {
    fontFamily: OXANIUM_700,
    fontSize: 9,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.78)",
  },
  prMuted: {
    fontFamily: OXANIUM_700,
    fontSize: 9,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.42)",
  },
  pressed: { opacity: 0.88 },
  slim: {
    height: 56,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.35)",
    backgroundColor: "#080808",
    justifyContent: "center",
  },
  slimImg: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: 56,
  },
  slimScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.42)",
  },
  slimCopy: { paddingHorizontal: 12, gap: 2, zIndex: 1 },
  slimTitle: {
    fontFamily: JP_700,
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(255,248,240,0.96)",
  },
  large: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(8,8,8,0.94)",
  },
  largeImgClip: { height: 132, overflow: "hidden" },
  largeImg: { width: "100%", height: 210, marginTop: -6 },
  largeBody: { paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  largeTitle: {
    fontFamily: JP_700,
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,248,240,0.94)",
  },
  largeSub: {
    fontFamily: JP_400,
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(255,255,255,0.55)",
  },
  cta: {
    marginTop: 4,
    fontFamily: JP_600,
    fontSize: 12,
    color: RED,
  },
  feed: {
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.4)",
    backgroundColor: "rgba(8,6,6,0.94)",
    padding: 12,
  },
  feedKicker: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "rgba(255,255,255,0.42)",
    marginBottom: 8,
  },
  feedImg: { width: "100%", height: 168, marginBottom: 12 },
  feedImgCompact: { height: 124 },
  feedTitle: {
    fontFamily: JP_700,
    fontSize: 16,
    lineHeight: 22,
    color: "rgba(255,248,240,0.96)",
  },
  feedBody: {
    marginTop: 6,
    fontFamily: JP_400,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.58)",
  },
  feedCta: {
    marginTop: 14,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: RED,
  },
  feedCtaLabel: {
    fontFamily: JP_700,
    fontSize: 14,
    color: "#fff8f6",
  },
});
