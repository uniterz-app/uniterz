/**
 * __DEV__ — ランキング順位変動のあとスポンサー案内。本番には出さない。
 */
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { BlurView } from "expo-blur";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Svg, { Polygon } from "react-native-svg";
import { nativeBlurViewExtraProps } from "../../ui/nativeBlurProps";
import { UNITERZ_LOGO_FLAT_ASSET } from "../../../../../lib/units/uniterzLogoFlat";
import { JP_400, JP_600, JP_700, OXANIUM_700 } from "../profile/reports/reportThemeNative";
import { RANK_DISPLAY_FONT } from "./rankingsUiTheme";

const LOGO_FLAT = require("../../../assets/brand/uniterz-logo-flat.png");
const LOGO_W = 108;
const LOGO_H = (LOGO_W * UNITERZ_LOGO_FLAT_ASSET.height) / UNITERZ_LOGO_FLAT_ASSET.width;
const LOGO_GAP_PAD = 10;
const FRAME_BORDER = "rgba(232, 141, 58, 0.45)";
const FANATICS_RED = "#E31837";

export type RankingDeltaKind = "climb" | "break" | "recap";

export type RankingDeltaDemo = {
  kind?: RankingDeltaKind;
  fromRank: number;
  toRank: number;
  points: number;
  /** 自己最高など、着地のあとに短い特別表示 */
  best?: boolean;
  band?: string;
  fromBand?: string;
  hits?: number;
  games?: number;
};

function formatRank(n: number): string {
  return `#${n.toLocaleString("en-US")}`;
}

const FLY_COUNT = 6;

function flyRanks(fromRank: number, toRank: number): number[] {
  return Array.from({ length: FLY_COUNT }, (_, i) =>
    Math.round(fromRank + ((toRank - fromRank) * i) / (FLY_COUNT - 1))
  );
}

function RankShield({ rank, hot }: { rank: number; hot?: boolean }) {
  return (
    <View style={styles.shield}>
      <Svg width={156} height={174} viewBox="0 0 108 120">
        <Polygon
          points="54,4 100,28 100,68 54,116 8,68 8,28"
          fill={hot ? "rgba(0,245,255,0.22)" : "rgba(6,12,16,0.94)"}
          stroke={hot ? "#7dffe0" : "rgba(210,214,218,0.9)"}
          strokeWidth={hot ? 3 : 2}
        />
      </Svg>
      <Text style={styles.rankNum}>{formatRank(rank)}</Text>
    </View>
  );
}

function FlyShield({
  index,
  rank,
  progress,
}: {
  index: number;
  rank: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const head = progress.value * (FLY_COUNT - 1);
    const local = head - index;
    return {
      opacity: interpolate(local, [-1.15, -0.55, 0, 0.62], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(local, [-1.15, 0, 0.7], [48, 0, -190], Extrapolation.CLAMP) },
        { scale: interpolate(local, [-1.15, 0, 0.7], [0.14, 1.18, 0.22], Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.fly, style]}>
      <RankShield rank={rank} hot={index === FLY_COUNT - 1} />
    </Animated.View>
  );
}

function RankClimb({
  fromRank,
  toRank,
  reduced,
  skipped,
  onDone,
}: {
  fromRank: number;
  toRank: number;
  reduced: boolean;
  skipped: boolean;
  onDone: () => void;
}) {
  const ranks = useRef(flyRanks(fromRank, toRank)).current;
  const progress = useSharedValue(reduced ? 1 : 0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      onDoneRef.current();
      return;
    }
    progress.value = 0;
    const finish = () => onDoneRef.current();
    progress.value = withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) }, (finished) => {
      if (finished) runOnJS(finish)();
    });
  }, [fromRank, progress, reduced, toRank]);

  useEffect(() => {
    if (!skipped) return;
    progress.value = 1;
    onDoneRef.current();
  }, [progress, skipped]);

  return (
    <View style={styles.flyStage} accessibilityLabel={`順位 ${toRank}`}>
      {ranks.map((rank, index) => (
        <FlyShield key={`${rank}-${index}`} index={index} rank={rank} progress={progress} />
      ))}
    </View>
  );
}

export default function RankingDeltaSponsorModalNative({
  visible,
  demo,
  onCta,
  onClose,
}: {
  visible: boolean;
  demo: RankingDeltaDemo;
  onCta: () => void;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [landed, setLanded] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const places = Math.abs(demo.toRank - demo.fromRank);
  const up = demo.toRank < demo.fromRank;
  const even = demo.toRank === demo.fromRank;

  useEffect(() => {
    if (!visible) return;
    setLanded(false);
    setSkipped(false);
  }, [visible, demo.fromRank, demo.toRank]);

  const deltaLabel = even ? "UNCHANGED" : up ? `▲${places}  RANK UP` : `▼${places}  RANK DOWN`;
  const passedLabel = even
    ? "順位はそのまま"
    : up
      ? `${places.toLocaleString("en-US")} PLAYERS PASSED`
      : `${places.toLocaleString("en-US")} PLAYERS AHEAD`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.root}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="閉じる"
      >
        {(Platform.OS === "ios" || Platform.OS === "android") && (
          <BlurView
            pointerEvents="none"
            style={StyleSheet.absoluteFillObject}
            tint="dark"
            intensity={Platform.OS === "ios" ? 28 : 22}
            {...nativeBlurViewExtraProps()}
          />
        )}
        <View style={styles.scrim} pointerEvents="none" />

        <Pressable
          style={styles.cardWrap}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.glass}>
            {(Platform.OS === "ios" || Platform.OS === "android") && (
              <BlurView
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
                tint="dark"
                intensity={Platform.OS === "ios" ? 46 : 32}
                {...nativeBlurViewExtraProps()}
              />
            )}
            <View pointerEvents="none" style={styles.glassTint} />

            <View style={styles.content}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="閉じる"
                onPress={onClose}
                hitSlop={10}
                style={styles.closeBtn}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color="rgba(255,255,255,0.72)"
                />
              </Pressable>

              <Text style={styles.kicker}>DAILY RANK UPDATE</Text>
              {!landed ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="スキップ"
                  onPress={() => setSkipped(true)}
                  style={styles.skipBtn}
                >
                  <Text style={styles.skipText}>SKIP</Text>
                </Pressable>
              ) : null}

              <RankClimb
                fromRank={demo.fromRank}
                toRank={demo.toRank}
                reduced={!!reduced}
                skipped={skipped}
                onDone={() => setLanded(true)}
              />

              {landed ? (
                <View style={styles.result}>
                  <Text style={[styles.delta, up ? styles.deltaUp : even ? null : styles.deltaDown]}>
                    {deltaLabel}
                  </Text>
                  <Text style={styles.passed}>{passedLabel}</Text>
                </View>
              ) : (
                <View style={styles.resultHold} />
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="とじる"
                onPress={onClose}
                style={styles.laterBtn}
              >
                <Text style={styles.laterText}>とじる</Text>
              </Pressable>
            </View>
          </View>

          <View pointerEvents="none" style={styles.frameSidesBottom} />
          <View pointerEvents="none" style={styles.frameTopRow}>
            <View style={styles.frameTopLine} />
            <View style={{ width: LOGO_W + LOGO_GAP_PAD * 2 }} />
            <View style={styles.frameTopLine} />
          </View>
          <View pointerEvents="none" style={styles.logoOnLine}>
            <Image
              source={LOGO_FLAT}
              style={{ width: LOGO_W, height: LOGO_H, tintColor: "#ffffff" }}
              resizeMode="contain"
              accessibilityLabel="UNITERZ"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  cardWrap: {
    position: "relative",
    width: "100%",
    maxWidth: 420,
    overflow: "visible",
  },
  glass: {
    width: "100%",
    overflow: "hidden",
  },
  glassTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10, 8, 8, 0.86)",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: LOGO_H / 2 + 14,
    paddingBottom: 8,
  },
  closeBtn: {
    position: "absolute",
    top: LOGO_H / 2 + 6,
    right: 10,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  kicker: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 2.2,
    color: "#E24B12",
    textAlign: "center",
    marginBottom: 8,
  },
  skipBtn: {
    position: "absolute",
    top: LOGO_H / 2 + 10,
    left: 12,
    zIndex: 2,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.55)",
  },
  stage: {
    alignItems: "center",
    minHeight: 132,
  },
  when: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 2.4,
    color: "rgba(255,255,255,0.46)",
  },
  sealWrap: {
    marginTop: 8,
    width: 120,
    height: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  sealHalf: {
    position: "absolute",
    width: 36,
    height: 36,
    left: 24,
    backgroundColor: "#00f5ff",
  },
  sealHalfRight: {
    left: 60,
  },
  sealNext: {
    width: 44,
    height: 44,
    backgroundColor: "#fff8f0",
  },
  breakBand: {
    marginTop: 8,
    minHeight: 22,
    fontFamily: OXANIUM_700,
    fontSize: 18,
    letterSpacing: 1.4,
    color: "#fff8f0",
  },
  recapList: {
    marginTop: 12,
    minHeight: 108,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  recapLine: {
    fontFamily: JP_700,
    fontSize: 22,
    lineHeight: 30,
  },
  recapOn: { color: "#fff8f0" },
  recapOff: { color: "transparent" },
  chart: {
    marginTop: 4,
    width: 320,
    height: 210,
    alignSelf: "center",
    overflow: "hidden",
  },
  world: {
    width: 320,
    height: 200,
  },
  hero: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  mark: {
    position: "absolute",
  },
  chartShield: {
    position: "absolute",
  },
  ascent: {
    marginTop: 4,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
  },
  flyStage: {
    height: 250,
    alignItems: "center",
    justifyContent: "center",
  },
  fly: {
    position: "absolute",
  },
  shield: {
    width: 156,
    height: 174,
    alignItems: "center",
    justifyContent: "center",
  },
  ghostShield: {
    position: "absolute",
  },
  reelFadeTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 16,
  },
  reelFadeBot: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 16,
  },
  rankNum: {
    position: "absolute",
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 34,
    lineHeight: 38,
    color: "#fff8f0",
    letterSpacing: 0.4,
    marginTop: -8,
  },
  result: {
    alignItems: "center",
    marginTop: 4,
    marginBottom: 14,
    minHeight: 52,
  },
  resultHold: {
    height: 66,
  },
  delta: {
    fontFamily: OXANIUM_700,
    fontSize: 22,
    letterSpacing: 1,
    color: "rgba(255,255,255,0.8)",
  },
  deltaUp: { color: "#7dffe0" },
  deltaDown: { color: "#ffb089" },
  passed: {
    marginTop: 4,
    fontFamily: OXANIUM_700,
    fontSize: 12,
    letterSpacing: 1.2,
    color: "rgba(255,255,255,0.62)",
  },
  best: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  emblem: {
    width: 12,
    height: 12,
    backgroundColor: "#00f5ff",
    transform: [{ rotate: "45deg" }],
  },
  bestLabel: {
    fontFamily: OXANIUM_700,
    fontSize: 12,
    letterSpacing: 1.1,
    color: "#00f5ff",
  },
  sponsor: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 14,
  },
  sponsored: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 1.6,
    color: "rgba(255,255,255,0.45)",
    marginBottom: 8,
  },
  hero: {
    width: "100%",
    height: 112,
  },
  adTitle: {
    marginTop: 10,
    fontFamily: JP_700,
    fontSize: 16,
    lineHeight: 22,
    color: "rgba(255,248,240,0.96)",
  },
  adBody: {
    marginTop: 4,
    fontFamily: JP_400,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.62)",
  },
  cta: {
    marginTop: 12,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FANATICS_RED,
  },
  ctaLabel: {
    fontFamily: JP_700,
    fontSize: 14,
    color: "#fff8f6",
  },
  pressed: { opacity: 0.88 },
  laterBtn: {
    marginTop: 4,
    paddingVertical: 12,
    alignItems: "center",
  },
  laterText: {
    fontFamily: JP_600,
    fontSize: 13,
    color: "rgba(255,255,255,0.5)",
  },
  frameSidesBottom: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: FRAME_BORDER,
  },
  frameTopRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    flexDirection: "row",
  },
  frameTopLine: {
    flex: 1,
    height: 1,
    backgroundColor: FRAME_BORDER,
  },
  logoOnLine: {
    position: "absolute",
    top: -LOGO_H / 2,
    left: 0,
    right: 0,
    alignItems: "center",
  },
});
