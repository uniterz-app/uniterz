/** STATS ハブ / TODAY'S LEADERS: 下へスクロールで上部コントロールを畳む。展開はサマリーバーのタップか先頭での引っ張り */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { notifyBackEdgeScroll } from "../../profile/backEdgeScrollNative";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";

type CollapseContextValue = {
  collapsed: boolean;
  /** 下スクロールで左レールを隠し、上へ戻すと出す */
  railHidden: boolean;
  onTableScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  expand: () => void;
};

const noop = () => {};

const LeagueStatsCollapseContext = createContext<CollapseContextValue>({
  collapsed: false,
  railHidden: false,
  onTableScroll: noop,
  expand: noop,
});

/** 方向が揃った移動量がこれを超えたら切り替える */
const TOGGLE_DISTANCE = 24;
/** 先頭付近では畳まない */
const TOP_ZONE = 8;
/** iOS のオーバースクロールでこれより上に引っ張ったら展開 */
const PULL_TO_EXPAND = -48;
/** 切替直後は表の高さ変化でオフセットが動くので無視する */
const TOGGLE_LOCK_MS = 320;

export function useLeagueStatsCollapseState(resetKey?: unknown) {
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(false);
  const [railHidden, setRailHidden] = useState(false);
  const railRef = useRef(false);
  const lastY = useRef(0);
  const acc = useRef(0);
  const lockUntil = useRef(0);
  const primed = useRef(false);

  const apply = useCallback((next: boolean) => {
    if (collapsedRef.current === next) return;
    collapsedRef.current = next;
    acc.current = 0;
    lockUntil.current = Date.now() + TOGGLE_LOCK_MS;
    setCollapsed(next);
  }, []);

  const setRail = useCallback((next: boolean) => {
    if (railRef.current === next) return;
    railRef.current = next;
    setRailHidden(next);
  }, []);

  useEffect(() => {
    lastY.current = 0;
    primed.current = false;
    apply(false);
    setRail(false);
  }, [resetKey, apply, setRail]);

  const onTableScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      notifyBackEdgeScroll();
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const y = contentOffset.y;
      const dy = y - lastY.current;
      if (!primed.current) {
        primed.current = true;
        lastY.current = y;
        return;
      }
      lastY.current = y;
      if (y <= TOP_ZONE) {
        acc.current = 0;
        if (y <= PULL_TO_EXPAND) apply(false);
        return;
      }
      if (Date.now() < lockUntil.current) return;
      if (Math.abs(dy) > 80) {
        acc.current = 0;
        return;
      }
      const maxY = contentSize.height - layoutMeasurement.height;
      if (y >= maxY - 1) return;
      acc.current =
        Math.sign(dy) === Math.sign(acc.current) ? acc.current + dy : dy;
      if (acc.current > TOGGLE_DISTANCE && y > 64) apply(true);
    },
    [apply]
  );

  const expand = useCallback(() => {
    apply(false);
    setRail(false);
  }, [apply, setRail]);

  return useMemo(
    () => ({ collapsed, railHidden, onTableScroll, expand }),
    [collapsed, railHidden, onTableScroll, expand]
  );
}

export function LeagueStatsCollapseProvider({
  value,
  children,
}: {
  value: CollapseContextValue;
  children: ReactNode;
}) {
  return (
    <LeagueStatsCollapseContext.Provider value={value}>
      {children}
    </LeagueStatsCollapseContext.Provider>
  );
}

export function useLeagueStatsCollapse() {
  return useContext(LeagueStatsCollapseContext);
}

/** 畳んでいる間だけ出す現在条件の 1 行。タップで展開 */
export function LeagueStatsCollapsedSummaryNative({ text }: { text: string }) {
  const { collapsed, expand } = useLeagueStatsCollapse();
  if (!collapsed) return null;
  return (
    <Pressable
      onPress={expand}
      hitSlop={6}
      accessibilityRole="button"
      style={({ pressed }) => [
        summaryStyles.bar,
        pressed ? summaryStyles.pressed : null,
      ]}
    >
      <Text style={summaryStyles.text} numberOfLines={1}>
        {text}
      </Text>
      <Text style={summaryStyles.chevron}>▼</Text>
    </Pressable>
  );
}

const summaryStyles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(0,245,255,0.06)",
  },
  pressed: {
    backgroundColor: "rgba(0,245,255,0.16)",
  },
  text: {
    flexShrink: 1,
    fontFamily: METRIC_FONT,
    color: "#00F5FF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  chevron: {
    color: "#00F5FF",
    fontSize: 10,
  },
});

/** 自然な高さを測り、collapsed で高さ 0 へ畳む */
/**
 * 指標タブの幅。開いたときは `width` のまま。
 * 指で下へドラッグしたときだけ 0 にする。先頭まで戻しても出したまま。
 * 戻すのは、先頭でさらに下へ引っ張ったときだけ。
 */
export function useLeagueStatsRailMotion(width: number) {
  const widthAnim = useRef(new Animated.Value(width)).current;
  const dragging = useRef(false);
  const hidden = useRef(false);
  const lastY = useRef(0);
  /** true のあいだは Animated を使わず、数値の幅で出す */
  const [pinned, setPinned] = useState(true);
  /** 指標タブをしまったあと。リストが横に広がっている */
  const [wide, setWide] = useState(false);

  const onRailDragStart = useCallback(() => {
    dragging.current = true;
  }, []);

  const onRailScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const dy = y - lastY.current;
      lastY.current = y;
      if (hidden.current && dragging.current && y < -40) {
        hidden.current = false;
        setWide(false);
        Animated.timing(widthAnim, {
          toValue: width,
          duration: 280,
          useNativeDriver: false,
        }).start();
        return;
      }
      if (!dragging.current) return;
      if (!hidden.current && dy > 8 && y > 80) {
        hidden.current = true;
        widthAnim.setValue(width);
        setPinned(false);
        setWide(true);
        Animated.timing(widthAnim, {
          toValue: 0,
          duration: 280,
          useNativeDriver: false,
        }).start();
      }
    },
    [width, widthAnim]
  );

  return { pinned, wide, railWidth: widthAnim, onRailDragStart, onRailScroll };
}

export function LeagueStatsRailFrameNative({
  pinned,
  width,
  animatedWidth,
  children,
}: {
  pinned: boolean;
  width: number;
  animatedWidth: Animated.Value;
  children: ReactNode;
}) {
  const body = <View style={{ flex: 1, width }}>{children}</View>;
  if (pinned) {
    return <View style={{ width, alignSelf: "stretch" }}>{body}</View>;
  }
  return (
    <Animated.View
      style={{ width: animatedWidth, alignSelf: "stretch", overflow: "hidden" }}
    >
      {body}
    </Animated.View>
  );
}

/** 左レール。下スクロールで幅 0、上へ戻すと元の幅へ */
export function LeagueStatsRailSlotNative({
  width,
  children,
}: {
  width: number;
  children: ReactNode;
}) {
  const { railHidden } = useLeagueStatsCollapse();
  const [moved, setMoved] = useState(false);
  const widthAnim = useRef(new Animated.Value(width)).current;

  useEffect(() => {
    if (!railHidden) return;
    setMoved(true);
    Animated.timing(widthAnim, {
      toValue: 0,
      duration: 280,
      useNativeDriver: false,
    }).start();
  }, [railHidden, widthAnim]);

  useEffect(() => {
    if (!moved || railHidden) return;
    Animated.timing(widthAnim, {
      toValue: width,
      duration: 280,
      useNativeDriver: false,
    }).start();
  }, [moved, railHidden, width, widthAnim]);

  if (!moved) {
    return (
      <View style={{ width, alignSelf: "stretch" }}>
        <View style={{ width, flex: 1 }}>{children}</View>
      </View>
    );
  }

  return (
    <Animated.View
      pointerEvents={railHidden ? "none" : "auto"}
      style={{ width: widthAnim, alignSelf: "stretch", overflow: "hidden" }}
    >
      <View style={{ width, flex: 1 }}>{children}</View>
    </Animated.View>
  );
}

export function LeagueStatsCollapsibleNative({
  children,
  zIndex,
}: {
  children: ReactNode;
  /** 検索候補を下の表より前に出すとき */
  zIndex?: number;
}) {
  const { collapsed } = useLeagueStatsCollapse();
  const [height, setHeight] = useState(0);
  const progress = useRef(new Animated.Value(collapsed ? 1 : 0)).current;
  /**
   * 展開しきったら高さ指定を外して自然な高さに戻す（アニメの最終値が残ると下の行が潜り込む）。
   * 検索候補のドロップダウンを切らないよう、この間だけはみ出しも許す
   */
  const [settled, setSettled] = useState(!collapsed);
  const settledRef = useRef(settled);
  settledRef.current = settled;
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setSettled(false);
    Animated.timing(progress, {
      toValue: collapsed ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && !collapsed) setSettled(true);
    });
  }, [collapsed, progress]);

  return (
    <Animated.View
      style={[
        zIndex != null ? { zIndex } : null,
        !settled && height > 0
          ? {
              height: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [height, 0],
              }),
              opacity: progress.interpolate({
                inputRange: [0, 0.6],
                outputRange: [1, 0],
                extrapolate: "clamp",
              }),
              overflow: "hidden",
            }
          : null,
      ]}
      pointerEvents={collapsed ? "none" : "auto"}
    >
      <View
        onLayout={(e) => {
          /** 畳み中・アニメ中の値は信用しない（未計測なら初回だけ拾う） */
          if (!settledRef.current && height > 0) return;
          const h = e.nativeEvent.layout.height;
          if (h > 0 && Math.abs(h - height) > 0.5) setHeight(h);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}
