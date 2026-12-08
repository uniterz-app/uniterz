/**
 * 選択チームのセグメントから一枚板が出る UI。
 * 境だけ斜めに切り、上はチームカラーを濃く塗って下へ落とす。
 * 並びと幅は固定。切替は 180ms。
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, {
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { getTradeMachineTeamMock } from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { useBottomTabBarInsets } from "../../../../navigation/useBottomTabBarInsets";
import { tradeMachineJersey } from "./tradeMachineColors";
import { TRADE_METRIC_FONT, TRADE_TAB_FONT } from "./tradeMachineFonts";

const STROKE = 1.25;
const INSET = STROKE / 2;
const TAB_H = 44;
const RADIUS = 3;
const HUD = "#00F5FF";
/** 境の斜め。上側が右へ出る */
const SLANT = 20;
/** 選択タブが隣にかぶさる幅 */
const OVERLAP = 26;
/** 選択タブが非選択より手前に出る量 */
const LIFT = 5;
/** 斜め境の側面の厚み */
const SIDE = 5;
/** 側面の外へ落とす影 */
const SHADOW = 16;
const SWITCH_MS = 180;
const PLATE_GRAD = "tm-plate";
const BODY_INK = "#07080c";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Rgb = { r: number; g: number; b: number };

function parseHex(hex: string): Rgb | null {
  const raw = hex.replace("#", "").trim();
  if (raw.length !== 6) return null;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  if (![r, g, b].every((n) => Number.isFinite(n))) return null;
  return { r, g, b };
}

function hexLum(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0.2;
  return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
}

function mixHex(hex: string, toward: string, amount: number): string {
  const a = parseHex(hex);
  const b = parseHex(toward);
  if (!a || !b) return hex;
  const m = (c: number, d: number) => Math.round(c + (d - c) * amount);
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(m(a.r, b.r))}${h(m(a.g, b.g))}${h(m(a.b, b.b))}`;
}

type TeamPaint = {
  /** 選択タブの天辺。ユニそのものに近い濃さ */
  lit: string;
  top: string;
  /** タブ下端で一度落とす */
  mid: string;
  /** リスト中盤 */
  low: string;
  /** 一番下。チーム色は残し、黒へ一番寄せる */
  deep: string;
  /** タブより下。アプリの暗い地に、チーム色をわずかに混ぜる */
  body: string;
  /** 非選択の面。奥に沈む暗さ */
  cap: string;
  capMid: string;
  /** 非選択の周囲。面よりさらに暗い溝 */
  well: string;
  ink: string;
  line: string;
};

function labelInk(hex: string): string {
  return hexLum(hex) > 0.62 ? "#14120C" : "#F3F5F8";
}

function teamPaint(teamId: string): TeamPaint {
  const jersey = tradeMachineJersey(teamId);
  const lum = hexLum(jersey);
  const base = lum < 0.07 ? "#12151A" : jersey;
  const lit =
    lum < 0.07
      ? "#1A1E26"
      : mixHex(base, "#000000", lum > 0.82 ? 0.48 : 0.36);
  const top = lum < 0.07 ? "#12151A" : mixHex(base, "#000000", 0.5);
  const mid = mixHex(base, "#000000", lum < 0.07 ? 0.18 : 0.34);
  const low = mixHex(base, "#000000", lum < 0.07 ? 0.5 : 0.76);
  const deep = mixHex(base, "#000000", lum < 0.07 ? 0.66 : 0.9);
  const body = mixHex(base, BODY_INK, lum < 0.07 ? 0.72 : 0.94);
  const cap = mixHex(base, "#000000", lum < 0.07 ? 0.62 : 0.86);
  const capMid = mixHex(base, "#000000", lum < 0.07 ? 0.74 : 0.94);
  const well = mixHex(base, "#000000", lum < 0.07 ? 0.82 : 0.96);
  const line =
    lum < 0.07 ? "#F3F5F8" : mixHex(jersey, "#FFFFFF", lum > 0.7 ? 0.08 : 0.42);
  return {
    lit,
    top,
    mid,
    low,
    deep,
    body,
    cap,
    capMid,
    well,
    ink: labelInk(mixHex(top, mid, 0.45)),
    line,
  };
}

function gradId(teamId: string): string {
  return `tm-cap-${teamId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

type Props = {
  teamIds: readonly string[];
  selectedTeamId: string;
  onSelectTeam: (teamId: string) => void;
  selectedCount?: number;
  children: ReactNode;
};

type TabGeom = {
  id: string;
  abbr: string;
  topL: number;
  topR: number;
  botL: number;
  botR: number;
  hitL: number;
  hitW: number;
  shade: string | null;
  /** 沈んだタブの溝。天辺は選択タブと同じ高さ */
  well: string | null;
};

function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  const right = x + w;
  const bottom = y + h;
  return [
    `M ${x + rr} ${y}`,
    `H ${right - rr}`,
    `A ${rr} ${rr} 0 0 1 ${right} ${y + rr}`,
    `V ${bottom - rr}`,
    `A ${rr} ${rr} 0 0 1 ${right - rr} ${bottom}`,
    `H ${x + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x} ${bottom - rr}`,
    `V ${y + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + rr} ${y}`,
    `Z`,
  ].join(" ");
}

function shadePath(
  tab: TabGeom,
  index: number,
  n: number,
  radius: number,
  tabTop: number,
  tabBot: number,
): string {
  const { topL, topR, botL, botR } = tab;
  if (index === 0) {
    const r = Math.min(radius, (topR - topL) * 0.45);
    return [
      `M ${topL + r} ${tabTop}`,
      `L ${topR} ${tabTop}`,
      `L ${botR} ${tabBot}`,
      `L ${botL} ${tabBot}`,
      `L ${topL} ${tabTop + r}`,
      `A ${r} ${r} 0 0 1 ${topL + r} ${tabTop}`,
      `Z`,
    ].join(" ");
  }
  if (index === n - 1) {
    const r = Math.min(radius, (topR - topL) * 0.45);
    return [
      `M ${topL} ${tabTop}`,
      `L ${topR - r} ${tabTop}`,
      `A ${r} ${r} 0 0 1 ${topR} ${tabTop + r}`,
      `L ${botR} ${tabBot}`,
      `L ${botL} ${tabBot}`,
      `Z`,
    ].join(" ");
  }
  return [
    `M ${topL} ${tabTop}`,
    `L ${topR} ${tabTop}`,
    `L ${botR} ${tabBot}`,
    `L ${botL} ${tabBot}`,
    `Z`,
  ].join(" ");
}

/** 斜め縁から dir 方向へ width だけ出した帯（側面・落ち影） */
function slantBand(
  xTop: number,
  yTop: number,
  xBot: number,
  yBot: number,
  dir: 1 | -1,
  width: number,
): string {
  const s = width * dir;
  return `M ${xTop} ${yTop} L ${xBot} ${yBot} L ${xBot + s} ${yBot} L ${xTop + s} ${yTop} Z`;
}

/** 上辺の反射。外の角丸と、斜めの切り口で止める */
function topSheenPath(
  index: number,
  n: number,
  tab: TabGeom,
  left: number,
  right: number,
  radius: number,
  y: number,
  extend: boolean,
): string {
  const r = Math.max(2, radius - 1.5);
  const xL = extend && index > 0 ? tab.topL - OVERLAP : tab.topL;
  const xR = extend && index < n - 1 ? tab.topR + OVERLAP : tab.topR;
  if (index === 0) {
    const x = left + 1.6;
    return `M ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${xR} ${y}`;
  }
  if (index === n - 1) {
    return `M ${xL} ${y} L ${right - r - 1.6} ${y} A ${r} ${r} 0 0 1 ${right - 1.6} ${y + r}`;
  }
  return `M ${xL} ${y} L ${xR} ${y}`;
}

function selectedFillPath(
  tab: TabGeom,
  index: number,
  n: number,
  left: number,
  right: number,
  bottom: number,
  radius: number,
  tabTop: number,
  tabBot: number,
): string {
  if (n === 1) {
    return roundRect(left, tabTop, right - left, bottom - tabTop, radius);
  }
  const over = OVERLAP;
  const topL = index > 0 ? tab.topL - over : tab.topL;
  const topR = index < n - 1 ? tab.topR + over : tab.topR;
  const botL = index > 0 ? tab.botL - over : tab.botL;
  const botR = index < n - 1 ? tab.botR + over : tab.botR;
  const front = { ...tab, topL, topR, botL, botR };
  tab = front;
  const r = Math.min(radius, (tab.topR - tab.topL) * 0.45, (bottom - tabBot) / 3);
  const parts: string[] = [];
  if (index === 0) {
    parts.push(`M ${tab.topL + r} ${tabTop}`);
    parts.push(`L ${tab.topR} ${tabTop}`);
    parts.push(`L ${tab.botR} ${tabBot}`);
  } else if (index === n - 1) {
    parts.push(`M ${tab.topL} ${tabTop}`);
    parts.push(`L ${tab.topR - r} ${tabTop}`);
    parts.push(`A ${r} ${r} 0 0 1 ${tab.topR} ${tabTop + r}`);
  } else {
    parts.push(`M ${tab.topL} ${tabTop}`);
    parts.push(`L ${tab.topR} ${tabTop}`);
    parts.push(`L ${tab.botR} ${tabBot}`);
  }
  if (index !== n - 1) {
    parts.push(`L ${right} ${tabBot}`);
  }
  parts.push(`L ${right} ${bottom - r}`);
  parts.push(`A ${r} ${r} 0 0 1 ${right - r} ${bottom}`);
  parts.push(`L ${left + r} ${bottom}`);
  parts.push(`A ${r} ${r} 0 0 1 ${left} ${bottom - r}`);
  parts.push(`L ${left} ${tabBot}`);
  if (index === 0) {
    parts.push(`L ${left} ${tabTop + r}`);
    parts.push(`A ${r} ${r} 0 0 1 ${tab.topL + r} ${tabTop}`);
  } else {
    parts.push(`L ${tab.botL} ${tabBot}`);
    parts.push(`L ${tab.topL} ${tabTop}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

function buildTabs(
  teamIds: readonly string[],
  width: number,
  height: number,
): {
  tabs: TabGeom[];
  plate: string;
  tabFrac: number;
  frame: {
    left: number;
    right: number;
    bottom: number;
    radius: number;
    tabTop: number;
    tabBot: number;
  };
} | null {
  if (width < 8 || height < TAB_H + 24) return null;
  const n = teamIds.length;
  if (n < 1) return null;

  const left = INSET;
  const right = width - INSET;
  const top = INSET;
  const bottom = height - INSET;
  const innerW = right - left;
  const radius = Math.min(RADIUS, innerW / (n * 2), (bottom - top) / 4);
  const tabTop = top;
  const tabBot = top + TAB_H;
  const topW = innerW / n;
  const slant = Math.min(SLANT, topW * 0.38, TAB_H * 0.5);

  const tabs: TabGeom[] = teamIds.map((id, i) => {
    const topL = left + i * topW;
    const topR = i === n - 1 ? right : topL + topW;
    const botL = i === 0 ? topL : topL - slant;
    const botR = i === n - 1 ? topR : topR - slant;
    const hitL = i === 0 ? topL : (topL + botL) / 2;
    const hitR = i === n - 1 ? topR : (topR + botR) / 2;
    return {
      id,
      abbr: getTradeMachineTeamMock(id)?.abbr ?? id,
      topL,
      topR,
      botL,
      botR,
      hitL,
      hitW: Math.max(0, hitR - hitL),
      shade: null,
      well: null,
    };
  });

  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    if (!tab) continue;
    const faceTop = n > 1 ? tabTop + LIFT : tabTop;
    tab.well = shadePath(tab, i, n, radius, tabTop, tabBot);
    tab.shade = shadePath(tab, i, n, radius, faceTop, tabBot);
  }

  return {
    tabs,
    plate: roundRect(left, top, innerW, bottom - top, radius),
    tabFrac: TAB_H / Math.max(1, bottom - tabTop),
    frame: { left, right, bottom, radius, tabTop, tabBot },
  };
}

function TabShade({
  d,
  index,
  selected,
  grad,
}: {
  d: string;
  index: number;
  selected: SharedValue<number>;
  grad: string;
}) {
  const animatedProps = useAnimatedProps(() => {
    const dist = Math.abs(selected.value - index);
    return { fillOpacity: Math.min(1, dist) };
  });
  return (
    <AnimatedPath d={d} fill={`url(#${grad})`} animatedProps={animatedProps} />
  );
}

export default function TradeMachineTeamPlateNative({
  teamIds,
  selectedTeamId,
  onSelectTeam,
  selectedCount = 0,
  children,
}: Props) {
  const paintKey = teamIds.join("|");
  const paints = useMemo(() => {
    const map = new Map<string, TeamPaint>();
    for (const id of paintKey.split("|")) {
      if (!id) continue;
      map.set(id, teamPaint(id));
    }
    return map;
  }, [paintKey]);
  const selectedPaint = paints.get(selectedTeamId) ?? teamPaint(selectedTeamId);
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const reduceMotion = useReducedMotion() === true;
  const motionMs = reduceMotion ? 0 : SWITCH_MS;
  const selectedIndex = Math.max(0, teamIds.indexOf(selectedTeamId));
  const selectedSv = useSharedValue(selectedIndex);

  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    selectedSv.value = withTiming(selectedIndex, {
      duration: motionMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [motionMs, selectedIndex, selectedSv]);

  const geom = useMemo(
    () => buildTabs(teamIds, size.w, size.h),
    [teamIds, size.w, size.h],
  );
  const selectedTab = geom?.tabs[selectedIndex] ?? null;
  const selectedPath =
    geom && selectedTab
      ? selectedFillPath(
          selectedTab,
          selectedIndex,
          geom.tabs.length,
          geom.frame.left,
          geom.frame.right,
          geom.frame.bottom,
          geom.frame.radius,
          geom.frame.tabTop,
          geom.frame.tabBot,
        )
      : null;

  return (
    <View style={[styles.root, { paddingBottom: bottomContentReserveY }]}>
      <View
        style={styles.plateWrap}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width <= 0 || height <= 0) return;
          setSize((prev) =>
            prev.w === width && prev.h === height
              ? prev
              : { w: width, h: height },
          );
        }}
      >
        {geom ? (
          <Svg
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            width={size.w}
            height={size.h}
          >
            <Defs>
              <LinearGradient id="tm-shade-right" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#000000" stopOpacity="0.55" />
                <Stop offset="1" stopColor="#000000" stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="tm-shade-left" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                <Stop offset="1" stopColor="#000000" stopOpacity="0.5" />
              </LinearGradient>
              <LinearGradient id="tm-side-shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={mixHex(selectedPaint.top, "#000000", 0.42)} />
                <Stop offset="1" stopColor={mixHex(selectedPaint.top, "#000000", 0.86)} />
              </LinearGradient>
              <LinearGradient id="tm-side-lit" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={mixHex(selectedPaint.lit, "#FFFFFF", 0.12)} />
                <Stop offset="1" stopColor={mixHex(selectedPaint.mid, "#000000", 0.4)} />
              </LinearGradient>
              <LinearGradient id="tm-seam-lite" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={HUD} stopOpacity="0.95" />
                <Stop offset="1" stopColor={HUD} stopOpacity="0.2" />
              </LinearGradient>
              <LinearGradient id={PLATE_GRAD} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={selectedPaint.lit} />
                <Stop
                  offset={Math.min(geom.tabFrac * 0.8, 0.08)}
                  stopColor={selectedPaint.top}
                />
                <Stop
                  offset="0.28"
                  stopColor={mixHex(selectedPaint.top, selectedPaint.body, 0.28)}
                />
                <Stop
                  offset="0.62"
                  stopColor={mixHex(selectedPaint.top, selectedPaint.body, 0.7)}
                />
                <Stop offset="1" stopColor={selectedPaint.body} />
              </LinearGradient>
              {geom.tabs.map((tab) => {
                const paint = paints.get(tab.id);
                if (!paint) return null;
                return (
                  <LinearGradient
                    key={tab.id}
                    id={gradId(tab.id)}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop offset="0" stopColor={paint.cap} />
                    <Stop offset="0.42" stopColor={paint.cap} />
                    <Stop offset="1" stopColor={paint.capMid} />
                  </LinearGradient>
                );
              })}
            </Defs>
            <Path d={geom.plate} fill={BODY_INK} />
            {geom.tabs.map((tab) =>
              tab.well ? (
                <Path
                  key={`well-${tab.id}`}
                  d={tab.well}
                  fill={paints.get(tab.id)?.well ?? BODY_INK}
                />
              ) : null,
            )}
            {geom.tabs.map((tab, i) =>
              tab.shade ? (
                <TabShade
                  key={tab.id}
                  d={tab.shade}
                  index={i}
                  selected={selectedSv}
                  grad={gradId(tab.id)}
                />
              ) : null,
            )}
            {geom.tabs.map((tab, i) =>
              i === selectedIndex ? null : (
                <Path
                  key={`sheen-${tab.id}`}
                  d={topSheenPath(
                    i,
                    geom.tabs.length,
                    tab,
                    geom.frame.left,
                    geom.frame.right,
                    geom.frame.radius,
                    geom.frame.tabTop + LIFT + 1.4,
                    false,
                  )}
                  fill="none"
                  stroke="rgba(0,245,255,0.28)"
                  strokeWidth={1}
                />
              ),
            )}
            {selectedPath ? (
              <Path d={selectedPath} fill={`url(#${PLATE_GRAD})`} />
            ) : null}
            {selectedTab && geom.tabs.length > 1 && selectedIndex < geom.tabs.length - 1 ? (
              <>
                <Path
                  d={slantBand(
                    selectedTab.topR + OVERLAP,
                    geom.frame.tabTop,
                    selectedTab.botR + OVERLAP,
                    geom.frame.tabBot,
                    1,
                    SIDE,
                  )}
                  fill="url(#tm-side-shade)"
                />
                <Path
                  d={slantBand(
                    selectedTab.topR + OVERLAP + SIDE,
                    geom.frame.tabTop,
                    selectedTab.botR + OVERLAP + SIDE,
                    geom.frame.tabBot,
                    1,
                    SHADOW,
                  )}
                  fill="url(#tm-shade-right)"
                />
                <Line
                  x1={selectedTab.topR + OVERLAP}
                  y1={geom.frame.tabTop}
                  x2={selectedTab.botR + OVERLAP}
                  y2={geom.frame.tabBot}
                  stroke="url(#tm-seam-lite)"
                  strokeWidth={1.25}
                />
              </>
            ) : null}
            {selectedTab && geom.tabs.length > 1 && selectedIndex > 0 ? (
              <>
                <Path
                  d={slantBand(
                    selectedTab.topL - OVERLAP,
                    geom.frame.tabTop,
                    selectedTab.botL - OVERLAP,
                    geom.frame.tabBot,
                    -1,
                    SIDE,
                  )}
                  fill="url(#tm-side-lit)"
                />
                <Path
                  d={slantBand(
                    selectedTab.topL - OVERLAP - SIDE,
                    geom.frame.tabTop,
                    selectedTab.botL - OVERLAP - SIDE,
                    geom.frame.tabBot,
                    -1,
                    SHADOW,
                  )}
                  fill="url(#tm-shade-left)"
                />
                <Line
                  x1={selectedTab.topL - OVERLAP}
                  y1={geom.frame.tabTop}
                  x2={selectedTab.botL - OVERLAP}
                  y2={geom.frame.tabBot}
                  stroke="url(#tm-seam-lite)"
                  strokeWidth={1.25}
                />
              </>
            ) : null}
            <Path
              d={geom.plate}
              fill="none"
              stroke="rgba(0,245,255,0.16)"
              strokeWidth={STROKE}
            />
            {selectedTab ? (
              <Path
                d={topSheenPath(
                  selectedIndex,
                  geom.tabs.length,
                  selectedTab,
                  geom.frame.left,
                  geom.frame.right,
                  geom.frame.radius,
                  geom.frame.tabTop + 1.7,
                  true,
                )}
                fill="none"
                stroke={HUD}
                strokeWidth={1.25}
              />
            ) : null}
          </Svg>
        ) : null}

        {geom
          ? geom.tabs.map((tab, i) => {
              const on = tab.id === selectedTeamId;
              const ink = paints.get(tab.id)?.ink ?? selectedPaint.ink;
              const growL = on && i > 0 ? OVERLAP : 0;
              const growR = on && i < geom.tabs.length - 1 ? OVERLAP : 0;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tab.abbr}
                  onPress={() => {
                    if (!on) onSelectTeam(tab.id);
                  }}
                  style={({ pressed }) => [
                    styles.hit,
                    {
                      left: tab.hitL - growL,
                      width: tab.hitW + growL + growR,
                      top: on ? INSET : INSET + LIFT,
                      height: on ? TAB_H : TAB_H - LIFT,
                      zIndex: on ? 4 : 2,
                    },
                    pressed && !on ? styles.hitPressed : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.label,
                      { color: on ? ink : HUD, opacity: on ? 1 : 0.55 },
                    ]}
                  >
                    {tab.abbr}
                  </Text>
                </Pressable>
              );
            })
          : null}

        {selectedCount > 0 ? (
          <Text
            style={[styles.count, { color: selectedPaint.line }]}
            pointerEvents="none"
          >
            {selectedCount}
          </Text>
        ) : null}

        <View style={styles.plateBody} pointerEvents="box-none">
          {children}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    paddingTop: 4,
  },
  plateWrap: {
    flex: 1,
    minHeight: 0,
    position: "relative",
  },
  hit: {
    position: "absolute",
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  hitPressed: {
    opacity: 0.72,
  },
  label: {
    fontFamily: TRADE_TAB_FONT,
    fontSize: 22,
    letterSpacing: 1.6,
  },
  count: {
    position: "absolute",
    zIndex: 3,
    right: 14,
    top: 8,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  plateBody: {
    flex: 1,
    minHeight: 0,
    zIndex: 1,
    paddingTop: INSET + TAB_H + 8,
    paddingHorizontal: 8,
  },
});
