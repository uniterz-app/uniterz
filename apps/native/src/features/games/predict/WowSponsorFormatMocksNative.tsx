/**
 * __DEV__ — Way of Wade 掲載の形（モーダル以外）。本番には出さない。
 */
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { JP_400, JP_600, JP_700, OXANIUM_700 } from "../../profile/reports/reportThemeNative";

const HERO_COURT = require("../../../../assets/ads/way-of-wade-court.jpg");
const HERO_XMAS = require("../../../../assets/ads/way-of-wade-xmas.jpg");
const HERO_SAKURA = require("../../../../assets/ads/way-of-wade-sakura.jpg");
const LINE = "次のプレーを、Way of Wadeと。";
const CTA = "公式サイトを見る";

function Label({ children }: { children: string }) {
  return <Text style={styles.kind}>{children}</Text>;
}

type MockProps = { onPress?: () => void; showKind?: boolean; compact?: boolean };

/** 試合一覧・リザルトのあいだ向け。高さ 56。横長素材を全幅。 */
export function WowSlimBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>SLIM BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.slim, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Image source={HERO_XMAS} style={styles.slimImg} resizeMode="cover" />
        <View style={styles.slimScrim} />
        <View style={styles.slimCopy}>
          <Text style={styles.sponsored}>SPONSORED</Text>
          <Text style={styles.slimTitle} numberOfLines={1}>
            {LINE}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

/** 一覧のカード幅。横長写真＋コピー＋CTA。 */
export function WowLargeBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>LARGE BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.large, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Image source={HERO_COURT} style={styles.largeImg} resizeMode="cover" />
        <View style={styles.largeBody}>
          <Text style={styles.sponsored}>SPONSORED</Text>
          <Text style={styles.largeTitle}>{LINE}</Text>
          <Text style={styles.cta}>{CTA}</Text>
        </View>
      </Pressable>
    </View>
  );
}

/** 試合カードと同じ幅のインフィード。 */
export function WowFeedCardNative({ onPress, showKind = true, compact = false }: MockProps) {
  return (
    <View>
      {showKind ? <Label>IN-FEED CARD</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.feed, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Text style={styles.feedKicker}>SPONSORED</Text>
        <Image
          source={HERO_SAKURA}
          style={[styles.feedImg, compact ? styles.feedImgCompact : null]}
          resizeMode="cover"
        />
        <Text style={styles.feedTitle}>コートで、自分だけの道を切り拓け。</Text>
        <Text style={styles.feedBody}>Way of Wade。日本公式オンラインストアへ。</Text>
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
  sponsored: {
    fontFamily: OXANIUM_700,
    fontSize: 9,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.72)",
  },
  pressed: { opacity: 0.88 },
  slim: {
    height: 56,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#111",
    justifyContent: "center",
  },
  slimImg: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: 56,
  },
  slimScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.38)",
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
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  largeImg: { width: "100%", height: 132 },
  largeBody: { paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  largeTitle: {
    fontFamily: JP_700,
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,248,240,0.94)",
  },
  cta: {
    marginTop: 4,
    fontFamily: JP_600,
    fontSize: 12,
    color: "#E24B12",
  },
  feed: {
    borderWidth: 1,
    borderColor: "rgba(232,141,58,0.35)",
    backgroundColor: "rgba(10,8,8,0.92)",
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
    backgroundColor: "#E24B12",
  },
  feedCtaLabel: {
    fontFamily: JP_700,
    fontSize: 14,
    color: "#1a0c04",
  },
});
