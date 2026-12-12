/**
 * __DEV__ — NBA Ballers（ZURU）掲載の形。カードとは別。本番には出さない。
 * 写真は ZURU 公式の商品画像。背景は枠いっぱいに広げる。
 */
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { JP_400, JP_700, OXANIUM_700 } from "../../profile/reports/reportThemeNative";

const HERO_COURT = require("../../../../assets/ads/nba-ballers-mystery-bg-wide.jpg");
const CAPSULE = require("../../../../assets/ads/nba-ballers-capsule.png");
const ORANGE = require("../../../../assets/ads/nba-ballers-orange.png");

const MARKS: { top: `${number}%`; left?: `${number}%`; right?: `${number}%`; size: number; opacity: number }[] = [
  { top: "8%", left: "5%", size: 22, opacity: 0.22 },
  { top: "12%", right: "7%", size: 16, opacity: 0.16 },
  { top: "58%", left: "8%", size: 18, opacity: 0.14 },
  { top: "62%", right: "6%", size: 26, opacity: 0.18 },
  { top: "78%", left: "22%", size: 14, opacity: 0.12 },
  { top: "34%", right: "4%", size: 13, opacity: 0.14 },
];

const DOTS: { top: `${number}%`; left: `${number}%`; size: number; opacity: number }[] = [
  { top: "16%", left: "18%", size: 3, opacity: 0.55 },
  { top: "22%", left: "74%", size: 4, opacity: 0.4 },
  { top: "40%", left: "10%", size: 2, opacity: 0.5 },
  { top: "46%", left: "86%", size: 5, opacity: 0.28 },
  { top: "70%", left: "16%", size: 3, opacity: 0.45 },
  { top: "74%", left: "80%", size: 3, opacity: 0.35 },
  { top: "28%", left: "42%", size: 2, opacity: 0.4 },
  { top: "84%", left: "48%", size: 4, opacity: 0.3 },
];

function MysteryStage({
  style,
  source,
  ballStyle,
}: {
  style?: StyleProp<ViewStyle>;
  source: ImageSourcePropType;
  ballStyle: StyleProp<ImageStyle>;
}) {
  return (
    <View style={[styles.stage, style]}>
      {MARKS.map((mark, index) => (
        <Text
          key={`q-${index}`}
          style={[
            styles.mark,
            {
              top: mark.top,
              left: mark.left,
              right: mark.right,
              fontSize: mark.size,
              opacity: mark.opacity,
            },
          ]}
        >
          ?
        </Text>
      ))}
      {DOTS.map((dot, index) => (
        <View
          key={`d-${index}`}
          style={[
            styles.dot,
            {
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              borderRadius: dot.size / 2,
              opacity: dot.opacity,
            },
          ]}
        />
      ))}
      <View style={styles.productSlot}>
        <Image source={source} style={ballStyle} resizeMode="contain" />
      </View>
    </View>
  );
}
const LINE = "次に引き当てるスターは誰だ？";
const TITLE = "憧れのNBAスターを、手のひらに。";
const SUB = "自分だけのドリームチームを作ろう。";
const FEED_TITLE = "勝者を予想した。次は、誰を引き当てる？";
const CTA = "NBA Ballersをチェック";
const GOLD = "#F0B429";

function Label({ children }: { children: string }) {
  return <Text style={styles.kind}>{children}</Text>;
}

function BlueButton({ label }: { label: string }) {
  return (
    <View style={styles.cta}>
      <Text style={styles.ctaLabel}>{label}</Text>
    </View>
  );
}

type MockProps = { onPress?: () => void; showKind?: boolean; compact?: boolean };

export function BallersSlimBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>SLIM BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.slim, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={LINE}
      >
        <Image source={HERO_COURT} style={styles.slimImg} resizeMode="cover" />
        <View style={styles.slimScrim} />
        <View style={styles.slimCopy}>
          <Text style={styles.pr}>PR · NBA BALLERS</Text>
          <Text style={styles.slimTitle} numberOfLines={1}>
            {LINE}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

export function BallersLargeBannerNative({ onPress, showKind = true }: MockProps) {
  return (
    <View>
      {showKind ? <Label>LARGE BANNER</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.large, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={TITLE}
      >
        <MysteryStage style={styles.largeImg} source={CAPSULE} ballStyle={styles.largeProduct} />
        <View style={styles.largeBody}>
          <Text style={styles.prMuted}>PR · NBA BALLERS</Text>
          <Text style={styles.largeTitle}>{TITLE}</Text>
          <Text style={styles.largeSub}>{SUB}</Text>
          <BlueButton label={CTA} />
        </View>
      </Pressable>
    </View>
  );
}

export function BallersFeedCardNative({ onPress, showKind = true, compact = false }: MockProps) {
  return (
    <View>
      {showKind ? <Label>IN-FEED CARD</Label> : null}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.feed, pressed && styles.pressed]}
        accessibilityRole="link"
        accessibilityLabel={FEED_TITLE}
      >
        <Text style={styles.feedKicker}>PR · NBA BALLERS</Text>
        <MysteryStage
          style={compact ? styles.feedFrameCompact : styles.feedFrame}
          source={ORANGE}
          ballStyle={styles.feedProduct}
        />
        <Text style={styles.feedTitle}>{FEED_TITLE}</Text>
        <Text style={styles.feedBody}>{SUB}</Text>
        <BlueButton label={CTA} />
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
    color: "rgba(255,255,255,0.86)",
  },
  prMuted: {
    fontFamily: OXANIUM_700,
    fontSize: 9,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.42)",
    marginBottom: 6,
  },
  pressed: { opacity: 0.88 },
  slim: {
    height: 56,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,122,26,0.55)",
    backgroundColor: "#1a1008",
    justifyContent: "center",
  },
  slimImg: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: 56,
  },
  slimScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(20,8,0,0.46)",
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
    borderColor: "rgba(255,122,26,0.45)",
    backgroundColor: "#0c0a08",
  },
  stage: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: "#2a1c12",
  },
  mark: {
    position: "absolute",
    color: "#e7c27a",
    fontFamily: JP_700,
  },
  dot: {
    position: "absolute",
    backgroundColor: "#f0c56a",
  },
  productSlot: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  largeImg: {
    height: 168,
  },
  largeProduct: { height: "84%", aspectRatio: 1 },
  largeBody: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  largeTitle: {
    fontFamily: JP_700,
    fontSize: 16,
    lineHeight: 23,
    color: "rgba(255,248,240,0.96)",
  },
  largeSub: {
    marginTop: 6,
    fontFamily: JP_400,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.58)",
  },
  cta: {
    marginTop: 12,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GOLD,
  },
  ctaLabel: {
    fontFamily: JP_700,
    fontSize: 14,
    color: "#1a1204",
  },
  feed: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,122,26,0.45)",
    backgroundColor: "#0c0a08",
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  feedKicker: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "rgba(255,255,255,0.42)",
    marginTop: 10,
    marginBottom: 8,
  },
  feedFrame: {
    height: 280,
    marginBottom: 12,
  },
  feedFrameCompact: { height: 180, marginBottom: 12 },
  feedProduct: { height: "88%", aspectRatio: 1 },
  feedTitle: {
    fontFamily: JP_700,
    fontSize: 16,
    lineHeight: 23,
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
