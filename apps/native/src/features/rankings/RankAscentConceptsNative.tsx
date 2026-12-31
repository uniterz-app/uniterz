/**
 * 順位表の行が動き、確定で縁が光る。光のあと「ランキングをみる」で薄くなってランキングへ入る。
 * 開発プレビューは仮の名前。本番は live に実在の通過列を渡す。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  runOnJS,
  type SharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { formatMetricDecimals } from "../../../../../lib/format/metricDecimals";
import { hasJaScript } from "../../../../../lib/rankings/rankingJaTextSize";
import { JP_600, OXANIUM_600, OXANIUM_800 } from "../profile/reports/reportThemeNative";
import { RankingsAvatarNative } from "./RankingsAvatarAndTabs";
import { RANK_DISPLAY_FONT, RANKING_NAME_FONT_JA } from "./rankingsUiTheme";
import { RankDeltaBadgeNative } from "./RankingsRankDeltaBadge";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import { useNativeUserPlan } from "../../hooks/useNativeUserPlan";
import { useBottomTabBarInsets } from "../../navigation/useBottomTabBarInsets";
import ProfilePlanProBackgroundNative from "../profile/kinetik/ProfilePlanProBackgroundNative";
import type { UniterzLogoScatterMark } from "../../../../../lib/profile/profilePlanProUniterzLogoScatter";

/** この演出だけ。主役は数字の裏、残りは枠の中で見える位置 */
const CLIMB_LOGO_SCATTER: readonly UniterzLogoScatterMark[] = [
  { id: "hero", widthPct: 0.78, cyPct: 0.16, cxPct: 0.78, opacity: 0.5, blurPx: 0, rotateDeg: -16 },
  { id: "nw", widthPct: 0.4, cyPct: 0.06, cxPct: 0.06, opacity: 0.46, blurPx: 6, rotateDeg: 16 },
  { id: "ne", widthPct: 0.34, cyPct: 0.18, cxPct: 0.94, opacity: 0.42, blurPx: 7, rotateDeg: -14 },
  { id: "west", widthPct: 0.46, cyPct: 0.48, cxPct: 0.02, opacity: 0.4, blurPx: 5, rotateDeg: 10 },
  { id: "east", widthPct: 0.5, cyPct: 0.66, cxPct: 0.98, opacity: 0.44, blurPx: 4, rotateDeg: -9 },
  { id: "sw", widthPct: 0.36, cyPct: 0.84, cxPct: 0.12, opacity: 0.38, blurPx: 6, rotateDeg: -12 },
  { id: "se", widthPct: 0.32, cyPct: 0.9, cxPct: 0.78, opacity: 0.36, blurPx: 7, rotateDeg: 8 },
];

const ROW_H = 75;
const SLOTS = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3] as const;

const NAMES = ["KITE", "NOVA", "JUNO", "ARIA", "ECHO", "VELD", "NASH", "LUMI", "ORIN", "MILO", "REI", "SORA"] as const;

const SCENES = [
  { id: "up", from: 1428, to: 856, label: "上昇" },
  { id: "down", from: 640, to: 910, label: "下降" },
  { id: "p50", from: 230, to: 180, label: "+50" },
  { id: "p100", from: 480, to: 360, label: "+100" },
  { id: "t100", from: 160, to: 96, label: "100" },
  { id: "t50", from: 72, to: 41, label: "50" },
  { id: "t10", from: 18, to: 8, label: "10" },
  { id: "t5", from: 11, to: 5, label: "5" },
  { id: "r3", from: 7, to: 3, label: "3" },
  { id: "r2", from: 6, to: 2, label: "2" },
  { id: "r1", from: 4, to: 1, label: "1" },
] as const;

type Scene = (typeof SCENES)[number];

// Reanimated updates the native text property directly, without a React render.
type RankInputProps = import("react-native").TextInputProps & { text?: string };
const AnimatedInput = Animated.createAnimatedComponent<RankInputProps>(TextInput);

function rankColWidth(rank: number) {
  "worklet";
  const n = Math.abs(Math.trunc(rank));
  if (n >= 1000) return 84;
  if (n >= 100) return 68;
  if (n >= 10) return 48;
  return 34;
}

/** 移動 → 光 → 一覧を下へ開く。全部この一本の時計 */
const MOVE = 0.62;
const LIT = 0.84;

function travelOf(clock: number) {
  "worklet";
  return interpolate(clock, [0, MOVE], [0, 1], Extrapolation.CLAMP);
}

function glowOf(clock: number) {
  "worklet";
  return interpolate(clock, [MOVE, LIT], [0, 1], Extrapolation.CLAMP);
}

function openOf(clock: number) {
  "worklet";
  return interpolate(clock, [LIT, 1], [0, 1], Extrapolation.CLAMP);
}

function placeAt(clock: number, slot: number, from: number, to: number) {
  "worklet";
  const progress = travelOf(clock);
  const pos = from + (to - from) * progress;
  const rank = Math.floor(pos) - slot;
  const y = (rank - pos) * ROW_H;
  return { pos, rank, y };
}

function nameAt(rank: number): string {
  const i = ((rank % NAMES.length) + NAMES.length) % NAMES.length;
  return NAMES[i] ?? "";
}

export type RankClimbPerson = {
  rank: number;
  name: string;
  photo: string | null;
  points: number;
};

/** 本番の通過列。開発プレビューは null のまま、仮の名前を使う */
export type RankClimbLive = {
  from: number;
  to: number;
  me: { name: string; photo: string | null; points: number };
  rows: RankClimbPerson[];
};

type ClimbRoster = {
  base: number;
  names: string[];
  scores: string[];
  photos: (string | null)[];
};

function buildRoster(live: RankClimbLive): ClimbRoster {
  let base = Math.min(live.from, live.to);
  let end = Math.max(live.from, live.to);
  for (const row of live.rows) {
    if (row.rank < base) base = row.rank;
    if (row.rank > end) end = row.rank;
  }
  const names: string[] = [];
  const scores: string[] = [];
  const photos: (string | null)[] = [];
  const byRank = new Map(live.rows.map((row) => [row.rank, row]));
  for (let rank = base; rank <= end; rank += 1) {
    const row = byRank.get(rank);
    names.push(row?.name ?? "");
    scores.push(row ? formatMetricDecimals(row.points, 1) : "");
    photos.push(row?.photo ?? null);
  }
  return { base, names, scores, photos };
}

function rosterText(base: number, table: readonly string[] | null, rank: number, fallback: string): string {
  "worklet";
  if (table == null) return fallback;
  const i = rank - base;
  if (i < 0 || i >= table.length) return "";
  return table[i] ?? "";
}

function placeCount(n: number): string {
  return Math.abs(Math.trunc(n)).toLocaleString("en-US");
}

/** 着地順位を、NBAの人数に一度だけ当てる */
function nbaCrestGlyph(to: number): string {
  if (to <= 1) return "1";
  if (to <= 5) return "5";
  if (to <= 15) return "15";
  if (to <= 24) return "24";
  if (to <= 30) return "30";
  if (to <= 150) return "150";
  return "450";
}

function nbaRankNote(to: number): string | null {
  if (to <= 1) return "MVPクラスです";
  if (to <= 5) return "All-NBAのファーストチームクラスです";
  if (to <= 15) return "All-NBAクラスです";
  if (to <= 24) return "オールスタークラスです";
  if (to <= 30) return "各チームのエースと同じくらいです";
  if (to <= 150) return "NBAの先発に入る人数と同じくらいです";
  if (to <= 550) return "NBAのロスターが、ちょうどこのくらいです";
  return null;
}

function summaryTone(from: number, to: number): { color: string; mark: string } {
  const delta = from - to;
  if (delta < 0) return { color: "rgba(232,236,242,0.72)", mark: "DOWN" };
  if (to <= 10) return { color: "#E8C547", mark: "TOP 10" };
  if (delta >= 100) return { color: "#FF2BD6", mark: "+100" };
  if (delta >= 50) return { color: "#00F5FF", mark: "+50" };
  return { color: "rgba(0,245,255,0.82)", mark: "UP" };
}

function ClimbSummary({
  from,
  to,
  points,
  children,
}: {
  from: number;
  to: number;
  points: number | null;
  children: ReactNode;
}) {
  const { fUser } = useFirebaseUser();
  const { isPro } = useNativeUserPlan(fUser?.uid);
  const delta = from - to;
  const tone = summaryTone(from, to);
  const places = delta === 0 ? "0" : delta > 0 ? `+${placeCount(delta)}` : `−${placeCount(delta)}`;
  const [skinSize, setSkinSize] = useState({ w: 0, h: 0 });
  return (
    <View style={styles.summary}>
      <View
        style={styles.summaryFrame}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSkinSize((prev) =>
            prev.w === width && prev.h === height ? prev : { w: width, h: height },
          );
        }}
      >
        <View style={styles.stageSkin} pointerEvents="none">
          <ProfilePlanProBackgroundNative
            width={skinSize.w}
            height={skinSize.h}
            variant="wave-uniterz-logo"
            animate={false}
            logoScatter={CLIMB_LOGO_SCATTER}
          />
        </View>
        <View style={[styles.summaryWash, { backgroundColor: tone.color }]} />
        <View style={styles.summaryCopy}>
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(5,5,8,0.2)", "rgba(5,5,8,0.82)", "rgba(5,5,8,0.82)", "rgba(5,5,8,0.15)"]}
            locations={[0, 0.18, 0.82, 1]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.summaryHead}>
            <Text style={styles.summaryPeriod} allowFontScaling={false}>
              PICK UP
            </Text>
            {isPro ? (
              <Text style={[styles.summaryMark, { color: tone.color }]} allowFontScaling={false}>
                {tone.mark}
              </Text>
            ) : null}
          </View>
          <View style={styles.summarySkew}>
            <Text style={[styles.summaryDelta, { color: tone.color }]} allowFontScaling={false}>
              {places}
            </Text>
          </View>
          <View style={styles.summarySkew}>
            <Text style={styles.summaryRoute} allowFontScaling={false}>
              {placeCount(from)} → {placeCount(to)}
              {isPro && points != null ? `   ${formatMetricDecimals(points, 1)} PTS` : ""}
            </Text>
          </View>
          {nbaRankNote(to) != null ? (
          <View style={styles.summaryNoteRow}>
            <View style={styles.crestWrap}>
              <View style={[styles.crestDiamond, { borderColor: tone.color }]} />
              <Text style={[styles.crestGlyph, { color: tone.color }]} allowFontScaling={false}>
                {nbaCrestGlyph(to)}
              </Text>
            </View>
            <Text style={styles.summaryNote} allowFontScaling={false}>
              {nbaRankNote(to)}
            </Text>
          </View>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

function scoreAt(rank: number): string {
  return `${88 + ((Math.abs(rank) * 17) % 70)}.0`;
}

/** 着地の光。上の順位ほど、残る光と通る回数を一段ずつ足す。 */
function momentOf(from: number, to: number) {
  const delta = from - to;
  if (delta < 0) {
    return { tone: "rgba(255,255,255,0.2)", sweeps: 0, hold: 0, wash: 0, pulses: 0, glowMs: 1200 };
  }
  if (to === 1) return { tone: "#E8B923", sweeps: 3, hold: 0.7, wash: 0.12, pulses: 0, glowMs: 1680 };
  if (to === 2) return { tone: "#C9D1DB", sweeps: 2, hold: 0.6, wash: 0.08, pulses: 0, glowMs: 1460 };
  if (to === 3) return { tone: "#C27A3E", sweeps: 2, hold: 0.54, wash: 0.07, pulses: 0, glowMs: 1360 };
  if (to <= 5) return { tone: "#FF2BD6", sweeps: 2, hold: 0.46, wash: 0.05, pulses: 0, glowMs: 1240 };
  if (to <= 10) return { tone: "rgba(255,43,214,0.9)", sweeps: 1, hold: 0.4, wash: 0.04, pulses: 0, glowMs: 1120 };
  if (to <= 50) return { tone: "#00F5FF", sweeps: 1, hold: 0.34, wash: 0.03, pulses: 0, glowMs: 1020 };
  if (to <= 100) return { tone: "rgba(0,245,255,0.78)", sweeps: 1, hold: 0.28, wash: 0.02, pulses: 0, glowMs: 940 };
  if (delta >= 100) return { tone: "#00F5FF", sweeps: 1, hold: 0.26, wash: 0.02, pulses: 0, glowMs: 940 };
  if (delta >= 50) return { tone: "rgba(0,245,255,0.66)", sweeps: 1, hold: 0.2, wash: 0, pulses: 0, glowMs: 860 };
  return { tone: "rgba(0,245,255,0.5)", sweeps: 0, hold: 0.16, wash: 0, pulses: 0, glowMs: 760 };
}

function PassingRow({
  slot,
  progress,
  stageHeight,
  openHeight,
  from,
  to,
  roster,
  anchor,
  anchorY,
}: {
  slot: number;
  progress: SharedValue<number>;
  stageHeight: number;
  openHeight: number;
  from: number;
  to: number;
  roster: ClimbRoster | null;
  anchor: number;
  anchorY: number;
}) {
  const restRank = from - slot;
  const style = useAnimatedStyle(() => {
    const { y, rank } = placeAt(progress.value, slot, from, to);
    if (rank < 1) {
      return { opacity: 0, transform: [{ translateY: y }] };
    }
    const center = anchorY + y;
    const windowH = stageHeight + openOf(progress.value) * (openHeight - stageHeight);
    const passing = interpolate(Math.abs(y), [36, 72], [0, 0.92], Extrapolation.CLAMP);
    const atEdge = Math.min(
      interpolate(center, [28, 96], [0, 1], Extrapolation.CLAMP),
      interpolate(windowH - center, [20, 88], [0, 1], Extrapolation.CLAMP),
    );
    return {
      opacity: passing * atEdge,
      transform: [{ translateY: y }],
    };
  });
  const colStyle = useAnimatedStyle(() => ({
    width: rankColWidth(placeAt(progress.value, slot, from, to).rank),
  }));
  const rankProps = useAnimatedProps(() => {
    const { rank } = placeAt(progress.value, slot, from, to);
    return { text: rank < 1 ? "" : String(rank) };
  });
  const nameProps = useAnimatedProps(() => {
    const { rank } = placeAt(progress.value, slot, from, to);
    const i = ((rank % NAMES.length) + NAMES.length) % NAMES.length;
    return {
      text: rosterText(roster?.base ?? 0, roster?.names ?? null, rank, NAMES[i] ?? ""),
    };
  });
  const scoreProps = useAnimatedProps(() => {
    const { rank } = placeAt(progress.value, slot, from, to);
    const n = 88 + ((Math.abs(rank) * 17) % 70);
    return {
      text: rosterText(roster?.base ?? 0, roster?.scores ?? null, rank, `${n}.0`),
    };
  });
  const photoRank = anchor - slot;
  const photoIndex = roster ? photoRank - roster.base : -1;
  const photo =
    roster && photoIndex >= 0 && photoIndex < roster.photos.length
      ? roster.photos[photoIndex]
      : null;
  const photoName =
    roster && photoIndex >= 0 && photoIndex < roster.names.length
      ? roster.names[photoIndex] ?? ""
      : "";

  return (
    <Animated.View style={[styles.row, styles.passRow, { top: anchorY }, style]} pointerEvents="none">
      <Animated.View style={[styles.rankCol, colStyle]}>
        <View style={styles.rankSkew}>
          <AnimatedInput
            editable={false}
            caretHidden
            underlineColorAndroid="transparent"
            defaultValue={String(restRank)}
            animatedProps={rankProps}
            allowFontScaling={false}
            style={styles.rankNum}
          />
        </View>
      </Animated.View>
      {roster ? (
        <View style={styles.avatar}>
          <RankingsAvatarNative photoURL={photo} label={photoName || " "} size={44} square />
        </View>
      ) : (
        <View style={styles.avatar} />
      )}
      <View style={styles.nameCol}>
        <View style={styles.nameSkew}>
          <AnimatedInput
            editable={false}
            caretHidden
            underlineColorAndroid="transparent"
            defaultValue={roster ? photoName : nameAt(restRank)}
            animatedProps={nameProps}
            allowFontScaling={false}
            style={[styles.name, roster ? styles.liveName : null]}
          />
        </View>
      </View>
      <View style={styles.scoreCol}>
        <AnimatedInput
          editable={false}
          caretHidden
          underlineColorAndroid="transparent"
          defaultValue={scoreAt(restRank)}
          animatedProps={scoreProps}
          allowFontScaling={false}
          style={styles.score}
        />
        <Text style={styles.tag} allowFontScaling={false}>
          PTS
        </Text>
      </View>
      <View style={styles.hairline} />
    </Animated.View>
  );
}

function YouRow({
  progress,
  reduce,
  from,
  to,
  tone,
  sweeps,
  hold,
  wash,
  rowWidth,
  me,
  anchorY,
}: {
  progress: SharedValue<number>;
  reduce: boolean;
  from: number;
  to: number;
  tone: string;
  sweeps: number;
  hold: number;
  wash: number;
  rowWidth: number;
  me: RankClimbLive["me"] | null;
  anchorY: number;
}) {
  const up = from > to;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const colStyle = useAnimatedStyle(() => {
    const { pos } = placeAt(progress.value, 0, from, to);
    const rank = Math.max(lo, Math.min(hi, Math.round(pos)));
    return { width: rankColWidth(rank) };
  });
  const rankProps = useAnimatedProps(() => {
    const { pos } = placeAt(progress.value, 0, from, to);
    const rank = Math.max(lo, Math.min(hi, Math.round(pos)));
    return { text: String(rank) };
  });
  const numStyle = useAnimatedStyle(() => {
    const t = glowOf(progress.value);
    if (to === 1) {
      return { color: interpolateColor(t, [0, 1], ["rgba(255,255,255,0.96)", "#FFF6D8"]) };
    }
    if (to === 2) {
      return { color: interpolateColor(t, [0, 1], ["rgba(255,255,255,0.96)", "#F3F6FA"]) };
    }
    return { color: "rgba(255,255,255,0.96)" };
  });
  const plateStyle = useAnimatedStyle(() => {
    const t = travelOf(progress.value);
    const glow = glowOf(progress.value);
    const sink = up ? 0 : interpolate(glow, [0, 0.55, 1], [0, 16, 0], Extrapolation.CLAMP);
    return {
      transform: [
        {
          translateY:
            (up ? interpolate(t, [0.1, 0.28, 0.8, 1], [0, -4, -4, 0], Extrapolation.CLAMP) : 0) + sink,
        },
        {
          scale: up
            ? interpolate(t, [0.1, 0.28, 0.8, 1], [1, 1.015, 1.015, 1], Extrapolation.CLAMP)
            : interpolate(glow, [0, 0.55, 1], [1, 0.985, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: reduce ? 1 : interpolate(glowOf(progress.value), [0.08, 0.4], [0, 1], Extrapolation.CLAMP),
  }));
  const edgeStyle = useAnimatedStyle(() => {
    if (!up) return { opacity: 0, shadowOpacity: 0 };
    const glow = reduce ? 1 : glowOf(progress.value);
    const breath = interpolate(glow, [0, 0.46, 1], [0, 1, hold], Extrapolation.CLAMP);
    return { opacity: breath, shadowOpacity: breath * 0.55 };
  });
  const washStyle = useAnimatedStyle(() => {
    if (!up || wash <= 0) return { opacity: 0 };
    const glow = reduce ? 1 : glowOf(progress.value);
    const breath = interpolate(glow, [0, 0.46, 1], [0, 1, hold], Extrapolation.CLAMP);
    return { opacity: breath * wash };
  });
  const sinkStyle = useAnimatedStyle(() => {
    if (reduce || up) return { opacity: 0, transform: [{ translateY: -80 }] };
    const glow = glowOf(progress.value);
    const eased = glow * glow * (3 - 2 * glow);
    return {
      opacity: interpolate(glow, [0, 0.18, 0.62, 1], [0, 0.9, 0.45, 0], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(eased, [0, 1], [-64, 88]) }],
    };
  });
  const sweepStyle = useAnimatedStyle(() => {
    const glow = reduce ? 1 : glowOf(progress.value);
    if (sweeps <= 0 || !up || glow <= 0) return { opacity: 0, transform: [{ translateX: -rowWidth }] };
    const travel = glow * sweeps;
    const local = travel - Math.floor(travel);
    const visible = travel > 0.04 && travel < sweeps - 0.04;
    const x = local < 0 ? 0 : local > 1 ? 1 : local;
    const eased = x * x * (3 - 2 * x);
    const fade = Math.sin(x * Math.PI);
    return {
      opacity: visible ? fade : 0,
      transform: [{ translateX: interpolate(eased, [0, 1], [-rowWidth * 0.45, rowWidth]) }],
    };
  });

  return (
    <Animated.View style={[styles.row, styles.youRow, { top: anchorY }, plateStyle]} pointerEvents="none">
      <Animated.View pointerEvents="none" style={[styles.wash, { backgroundColor: tone }, washStyle]} />
      <Animated.View style={[styles.rankCol, colStyle]}>
        <View style={styles.rankSkew}>
          <AnimatedInput
            editable={false}
            caretHidden
            underlineColorAndroid="transparent"
            defaultValue={String(from)}
            animatedProps={rankProps}
            allowFontScaling={false}
            style={[styles.rankNum, styles.youRank, numStyle]}
          />
        </View>
        <Animated.View style={[styles.badge, badgeStyle]}>
          <RankDeltaBadgeNative delta={from - to} size="md" />
        </Animated.View>
      </Animated.View>
      <View style={[styles.avatar, styles.youAvatar]}>
        {me ? (
          <RankingsAvatarNative photoURL={me.photo} label={me.name} size={44} square />
        ) : null}
      </View>
      <View style={styles.nameCol}>
        <View style={styles.nameSkew}>
          <Text
            style={[styles.name, styles.youName, me && hasJaScript(me.name) ? styles.liveName : null]}
            allowFontScaling={false}
            numberOfLines={1}
          >
            {me ? me.name : "YOU"}
          </Text>
        </View>
      </View>
      <View style={styles.scoreCol}>
        <Text style={styles.score} allowFontScaling={false}>
          {me ? formatMetricDecimals(me.points, 1) : "128.0"}
        </Text>
        <Text style={styles.tag} allowFontScaling={false}>
          PTS
        </Text>
      </View>
      <Animated.View
        pointerEvents="none"
        style={[styles.edge, { borderColor: tone, shadowColor: tone }, edgeStyle]}
      />
      <Animated.View pointerEvents="none" style={[styles.sweep, styles.sweepTop, sweepStyle]}>
        <LinearGradient
          colors={["transparent", tone, "transparent"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.sweep, styles.sweepBottom, sweepStyle]}>
        <LinearGradient
          colors={["transparent", tone, "transparent"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.sink, sinkStyle]}>
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.72)", "transparent"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
}

function Climb({
  from,
  to,
  reduce,
  stageHeight,
  openHeight,
  rowWidth,
  onReady,
  roster,
  me,
}: {
  from: number;
  to: number;
  reduce: boolean;
  stageHeight: number;
  openHeight: number;
  rowWidth: number;
  onReady: () => void;
  roster: ClimbRoster | null;
  me: RankClimbLive["me"] | null;
}) {
  const progress = useSharedValue(reduce ? 1 : 0);
  const [anchor, setAnchor] = useState(from);
  const lastAnchorAt = useRef(0);
  const setAnchorThrottled = useCallback((rank: number) => {
    const now = Date.now();
    if (rank !== to && now - lastAnchorAt.current < 48) return;
    lastAnchorAt.current = now;
    setAnchor(rank);
  }, [to]);
  const moment = momentOf(from, to);
  const up = from > to;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    let alive = true;
    const finish = () => {
      if (!alive) return;
      alive = false;
      onReadyRef.current();
    };
    if (reduce) {
      progress.value = 1;
      const t = setTimeout(finish, 400);
      return () => {
        alive = false;
        clearTimeout(t);
      };
    }
    const span = Math.abs(to - from);
    const ms = Math.round(Math.min(2200, Math.max(880, 620 + span * 2.45)));
    const move = up ? Easing.bezier(0.62, 0, 0.14, 1) : Easing.bezier(0.22, 0.08, 0.18, 1);
    const id = requestAnimationFrame(() => {
      progress.value = withSequence(
        withTiming(0.001, { duration: 480, easing: Easing.linear }),
        withTiming(MOVE, { duration: ms, easing: move }),
        withTiming(LIT, { duration: moment.glowMs, easing: Easing.out(Easing.cubic) }),
        withTiming(LIT + 0.002, { duration: 280, easing: Easing.linear }, (finished) => {
          if (finished) runOnJS(finish)();
        }),
      );
    });
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [progress, reduce, from, to, up, moment.glowMs]);

  useAnimatedReaction(
    () => (roster ? Math.round(from + (to - from) * travelOf(progress.value)) : -1),
    (next, prev) => {
      if (next < 0 || next === prev) return;
      runOnJS(setAnchorThrottled)(next);
    },
  );

  const anchorY = stageHeight / 2;
  const stageStyle = useAnimatedStyle(() => ({
    height: stageHeight + openOf(progress.value) * (openHeight - stageHeight),
  }));

  return (
    <View style={styles.stageWrap}>
      <Animated.View style={[styles.stage, stageStyle]}>
        {SLOTS.map((slot) => (
          <PassingRow
            key={slot}
            slot={slot}
            progress={progress}
            stageHeight={stageHeight}
            openHeight={openHeight}
            from={from}
            to={to}
            roster={roster}
            anchor={anchor}
            anchorY={anchorY}
          />
        ))}
        <YouRow
          progress={progress}
          reduce={reduce}
          from={from}
          to={to}
          tone={moment.tone}
          sweeps={moment.sweeps}
          hold={moment.hold}
          wash={moment.wash}
          rowWidth={rowWidth}
          me={me}
          anchorY={anchorY}
        />
      </Animated.View>
    </View>
  );
}

export default function RankAscentConceptsNative({
  onClose,
  onLand,
  live = null,
  bottomInset,
}: {
  onClose?: () => void;
  onLand: () => void;
  /** 本番。入っているあいだは、とじる・もう一度・場面チップを出さない */
  live?: RankClimbLive | null;
  bottomInset?: number;
}) {
  const { width: rowWidth } = useWindowDimensions();
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const stageHeight = Math.round(ROW_H * 3.6);
  const openHeight = stageHeight;
  const foot = Math.max(bottomInset ?? 0, bottomContentReserveY);
  const [playId, setPlayId] = useState(0);
  const [sceneId, setSceneId] = useState<Scene["id"]>("up");
  const [reduce, setReduce] = useState(false);
  const [armed, setArmed] = useState(false);
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const sawFocus = useRef(false);
  const leaving = useRef(false);
  const landed = useRef(false);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const fade = useSharedValue(1);
  const ctaIn = useSharedValue(0);
  const land = useCallback(() => {
    if (landed.current) return;
    landed.current = true;
    onLandRef.current();
  }, []);
  const roster = useMemo(() => (live ? buildRoster(live) : null), [live]);
  const scene = live
    ? { id: "up" as const, from: live.from, to: live.to, label: "" }
    : (SCENES.find((item) => item.id === sceneId) ?? SCENES[0]);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (!live) return;
      setReduce(on);
      setArmed(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    ctaIn.value = withTiming(ready ? 1 : 0, {
      duration: ready ? 380 : 90,
      easing: Easing.out(Easing.cubic),
    });
  }, [ctaIn, ready]);

  const replay = useCallback(() => {
    leaving.current = false;
    landed.current = false;
    fade.value = 1;
    ctaIn.value = 0;
    setGone(false);
    setReady(false);
    setPlayId((n) => n + 1);
  }, [ctaIn, fade]);

  const play = useCallback((id: Scene["id"]) => {
    leaving.current = false;
    landed.current = false;
    fade.value = 1;
    ctaIn.value = 0;
    setGone(false);
    setReady(false);
    setSceneId(id);
    setPlayId((n) => n + 1);
  }, [ctaIn, fade]);

  const leave = useCallback(() => {
    if (!ready || leaving.current) return;
    leaving.current = true;
    setGone(true);
    const ms = reduce ? 140 : 280;
    fade.value = withTiming(0, { duration: ms, easing: Easing.out(Easing.cubic) });
    // 消えきる前にランキングを出す。黒のまま繋がる。
    setTimeout(() => land(), live ? ms : reduce ? 40 : 120);
  }, [fade, land, live, ready, reduce]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const ctaStyle = useAnimatedStyle(() => ({ opacity: ctaIn.value * fade.value }));

  useFocusEffect(
    useCallback(() => {
      if (live) return;
      if (!sawFocus.current) {
        sawFocus.current = true;
        return;
      }
      replay();
    }, [live, replay]),
  );

  return (
    <View
      style={[
        styles.root,
        live ? styles.rootLive : null,
        { paddingBottom: foot },
      ]}
    >
      <Animated.View
        style={[styles.play, live ? styles.playLive : null, fadeStyle]}
        pointerEvents={gone ? "none" : "auto"}
      >
      {live ? null : (
      <>
      <View style={styles.top}>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="閉じる">
          <Text style={styles.nav}>とじる</Text>
        </Pressable>
        <Pressable onPress={replay} hitSlop={12} accessibilityRole="button" accessibilityLabel="もう一度">
          <Text style={styles.nav}>もう一度</Text>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scenesScroll}
        contentContainerStyle={styles.scenes}
      >
        {SCENES.map((item) => {
          const on = item.id === scene.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => play(item.id)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.scene, on && styles.sceneOn]} allowFontScaling={false}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      </>
      )}
      <ClimbSummary from={scene.from} to={scene.to} points={live?.me.points ?? null}>
      {armed ? (
        <Climb
          key={live ? `live-${live.from}-${live.to}` : playId}
          from={scene.from}
          to={scene.to}
          reduce={reduce}
          stageHeight={stageHeight}
          openHeight={openHeight}
          rowWidth={rowWidth}
          onReady={() => setReady(true)}
          roster={roster}
          me={live ? live.me : null}
        />
      ) : (
        <View style={styles.stageWrap}>
          <View style={[styles.stage, { height: stageHeight }]} />
        </View>
      )}
      </ClimbSummary>
      <Animated.View style={ctaStyle} pointerEvents={ready && !gone ? "auto" : "none"}>
        <Pressable
          onPress={leave}
          style={styles.cta}
          accessibilityRole="button"
          accessibilityLabel="ランキングをみる"
        >
          <Text style={styles.ctaText} allowFontScaling={false}>
            ランキングをみる
          </Text>
        </Pressable>
      </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050508" },
  rootLive: { backgroundColor: "transparent" },
  play: { flex: 1 },
  playLive: { backgroundColor: "#050508" },
  cta: {
    marginHorizontal: 18,
    marginTop: 14,
    marginBottom: 4,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
  },
  ctaText: {
    fontFamily: JP_600,
    fontSize: 14,
    lineHeight: 18,
    color: "#00F5FF",
  },
  top: {
    paddingTop: 4,
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 4,
  },
  nav: {
    fontFamily: JP_600,
    fontSize: 13,
    color: "rgba(244,247,248,0.72)",
  },
  scenesScroll: { flexGrow: 0, height: 28 },
  scenes: {
    paddingHorizontal: 14,
    gap: 14,
    alignItems: "center",
  },
  scene: {
    fontFamily: OXANIUM_600,
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(244,247,248,0.38)",
  },
  sceneOn: { color: "#00F5FF" },
  summary: {
    marginTop: 10,
    marginHorizontal: 20,
  },
  summaryFrame: {
    paddingTop: 14,
    paddingBottom: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(244,247,248,0.22)",
    overflow: "hidden",
  },
  summaryWash: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.05,
  },
  summaryCopy: {
    zIndex: 2,
    paddingTop: 6,
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  summaryHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
    zIndex: 2,
  },
  summaryPeriod: {
    fontFamily: OXANIUM_600,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.6,
    color: "rgba(244,247,248,0.55)",
  },
  summaryMark: {
    fontFamily: OXANIUM_600,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
  },
  summarySkew: {
    alignSelf: "flex-start",
    transform: [{ skewX: "-8deg" }],
    zIndex: 2,
  },
  summaryDelta: {
    marginTop: 2,
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 52,
    lineHeight: 54,
    letterSpacing: 0.4,
  },
  summaryNoteRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    zIndex: 2,
  },
  crestWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  crestDiamond: {
    position: "absolute",
    width: 18,
    height: 18,
    borderWidth: 1,
    transform: [{ rotate: "45deg" }],
  },
  crestGlyph: {
    fontFamily: OXANIUM_600,
    fontSize: 8,
    lineHeight: 10,
    letterSpacing: 0,
  },
  summaryNote: {
    flex: 1,
    fontFamily: JP_600,
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(244,247,248,0.86)",
  },
  summaryRoute: {
    marginTop: 0,
    fontFamily: OXANIUM_600,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: "rgba(244,247,248,0.72)",
  },
  stageWrap: { alignSelf: "stretch", marginTop: 4 },
  stage: { overflow: "hidden" },
  stageSkin: { ...StyleSheet.absoluteFillObject, zIndex: 0 },
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    marginTop: -36,
    height: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  passRow: { zIndex: 1 },
  youRow: {
    zIndex: 3,
    backgroundColor: "rgba(5,8,12,0.28)",
  },
  rankCol: {
    height: 72,
    alignItems: "flex-start",
    justifyContent: "center",
    marginLeft: 6,
  },
  rankSkew: { transform: [{ skewX: "-6deg" }], alignSelf: "stretch" },
  rankNum: {
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 36,
    lineHeight: 38,
    color: "rgba(255,255,255,0.62)",
    letterSpacing: 0.8,
    textAlign: "left",
    padding: 0,
    margin: 0,
    width: "100%",
    backgroundColor: "transparent",
  },
  youRank: { color: "rgba(255,255,255,0.96)" },
  badge: { position: "absolute", bottom: 4 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#10141a",
    overflow: "hidden",
  },
  youAvatar: { borderColor: "rgba(0,245,255,0.55)" },
  nameCol: { flex: 1, minWidth: 0 },
  nameSkew: { transform: [{ skewX: "-6deg" }], alignSelf: "flex-start" },
  name: {
    fontFamily: OXANIUM_600,
    fontSize: 15,
    lineHeight: 18,
    color: "#00F5FF",
    letterSpacing: 0.4,
    padding: 0,
    margin: 0,
    width: 120,
    backgroundColor: "transparent",
  },
  youName: { color: "#00F5FF" },
  liveName: {
    fontFamily: RANKING_NAME_FONT_JA,
    letterSpacing: 0,
    width: 168,
  },
  scoreCol: { alignItems: "flex-end", minWidth: 64 },
  score: {
    fontFamily: OXANIUM_800,
    fontSize: 18,
    lineHeight: 22,
    color: "rgba(255,255,255,0.96)",
    textAlign: "right",
    padding: 0,
    margin: 0,
    minWidth: 52,
    backgroundColor: "transparent",
  },
  tag: {
    marginTop: 2,
    fontFamily: OXANIUM_600,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 1.4,
    color: "#FF2BD6",
  },
  hairline: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  wash: {
    ...StyleSheet.absoluteFillObject,
  },
  edge: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 16,
  },
  sweep: {
    position: "absolute",
    width: 200,
    height: 2,
    zIndex: 4,
  },
  sweepTop: { top: 0 },
  sweepBottom: { bottom: 0 },
  sink: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 48,
    zIndex: 5,
  },
});
