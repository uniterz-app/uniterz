/**
 * __DEV__ — Topps 掲載の形。バッシュ系とは別ビジュアル。本番には出さない。
 * 写真はロゴなしの掲載例。公式パッケージではない。
 */
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { JP_400, JP_700, OXANIUM_700 } from "../../profile/reports/reportThemeNative";

const HERO_STACK = require("../../../../assets/ads/topps-chrome-stack.jpg");
const HERO_CARD = require("../../../../assets/ads/topps-foil-card.jpg");
const LINE = "今夜の試合が、1枚になる。";
const SUB = "予想した選手を、カードで手元に。";
const FEED_TITLE = "その一枚を、手元に。";
const CTA = "ラインナップを見る";
const GOLD = "#E4C56A";

function PrismButton({ label }: { label: string }) {
  return (
    <View style={styles.prism}>
      <LinearGradient
        colors={["#f4f7ff", "#9fd4ff", "#e8c4ff", "#ffe7a3", "#f7fbff"]}
        locations={[0, 0.28, 0.52, 0.74, 1]}
        start={{ x: 0, y: 0.15 }}
        end={{ x: 1, y: 0.85 }}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.prismLabel}>{label}</Text>
    </View>
  );
}

function Label({ children }: { children: string }) {
  return <Text style={styles.kind}>{children}</Text>;
}

type MockProps = { onPress?: () => void; showKind?: boolean; compact?: boolean };

export function ToppsSlimBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>SLIM BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.slim, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Image source={HERO_STACK} style={styles.slimImg} resizeMode="cover" />
        <View style={styles.slimScrim} />
        <View style={styles.slimCopy}>
          <Text style={styles.pr}>PR · TOPPS</Text>
          <Text style={styles.slimTitle} numberOfLines={1}>
            {LINE}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

export function ToppsLargeBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>LARGE BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.cardFrame, styles.large, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={SUB}
      >
        <View style={styles.largeImgClip}>
          <Image source={HERO_STACK} style={styles.largeImg} resizeMode="cover" />
        </View>
        <View style={styles.largeBody}>
          <Text style={styles.prMuted}>PR · TOPPS</Text>
          <Text style={styles.largeTitle}>{SUB}</Text>
          <Text style={styles.largeSub}>{LINE}</Text>
          <PrismButton label={CTA} />
        </View>
      </Pressable>
    </View>
  );
}

export function ToppsFeedCardNative({ onPress, showKind = true, compact = false }: MockProps) {
  return (
    <View>
      {showKind ? <Label>IN-FEED CARD</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.cardFrame, styles.feed, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={FEED_TITLE}
      >
        <Text style={styles.feedKicker}>PR · TOPPS</Text>
        <Image
          source={HERO_CARD}
          style={[styles.feedImg, compact ? styles.feedImgCompact : null]}
          resizeMode="cover"
        />
        <Text style={styles.feedTitle}>{FEED_TITLE}</Text>
        <Text style={styles.feedBody}>{SUB}</Text>
        <PrismButton label={CTA} />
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
  cardFrame: {
    borderWidth: 2,
    borderColor: GOLD,
    backgroundColor: "#0c0c12",
  },
  prism: {
    marginTop: 10,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
  },
  prismLabel: {
    fontFamily: JP_700,
    fontSize: 14,
    color: "#14141a",
    zIndex: 1,
  },
  slim: {
    height: 56,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: GOLD,
    backgroundColor: "#08080c",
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
  },
  largeImgClip: { height: 132, overflow: "hidden" },
  largeImg: { width: "100%", height: 210, marginTop: -20 },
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
  feed: {
    padding: 10,
  },
  feedKicker: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "rgba(228,197,106,0.72)",
    marginBottom: 8,
  },
  feedImg: { width: "100%", height: 220, marginBottom: 12 },
  feedImgCompact: { height: 160 },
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
});
