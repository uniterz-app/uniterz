/**
 * スタッツランキングを開いたとき、期間絞り込みの場所を一度だけ光らせる。
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useFirebaseUser } from "../../../auth/FirebaseUserProvider";
import { measureTutorialTarget } from "../../tutorial/tutorialMeasureNative";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";

const STATS_SEEN_ID = "nba-stats-window-coach";

type Rect = { x: number; y: number; width: number; height: number };

export default function NbaStatsWindowCoachNative({
  targetRef,
  measureTargetId,
  active,
  language,
  seenId = STATS_SEEN_ID,
  title,
  body,
  onDismiss,
  ringColor = "#00F5FF",
  cardBorderColor = "rgba(0,245,255,0.55)",
  centerCard = false,
  allowWithoutUser = false,
  repeat = false,
  anchorRect = null,
}: {
  targetRef?: RefObject<View | null>;
  /** タブバーなど、ref を持てない対象。tutorial 登録 id */
  measureTargetId?: string;
  active: boolean;
  language: string;
  /** アカウントごとに 1 回。uid を付けて保存する */
  seenId?: string;
  title?: string;
  body?: string;
  onDismiss?: () => void;
  /** 光る枠の色。既定はシアン */
  ringColor?: string;
  /** 説明カードの枠。既定はシアン */
  cardBorderColor?: string;
  /** 説明を画面中央に置き、光っている対象を矢印で指す */
  centerCard?: boolean;
  /** ログイン前でも出す。スタッツを開いた案内用 */
  allowWithoutUser?: boolean;
  /** 閉じても次回も出す */
  repeat?: boolean;
  /** 呼び出し側が測った TREND タブの画面座標。これがあるときは自分では測らない */
  anchorRect?: Rect | null;
}) {
  const ja = language === "ja";
  const { fUser, status } = useFirebaseUser();
  const uid = fUser?.uid ?? null;
  const seenKey = allowWithoutUser
    ? `${seenId}:${uid ?? "local"}`
    : status === "ready" && uid
      ? `${seenId}:${uid}`
      : null;
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [rect, setRect] = useState<Rect | null>(null);
  const [open, setOpen] = useState(false);
  const dismissed = useRef(false);
  const glow = useSharedValue(1);

  useEffect(() => {
    if (!active || !repeat || dismissed.current) return;
    setOpen(true);
  }, [active, repeat]);

  useEffect(() => {
    if (!anchorRect) return;
    setRect(anchorRect);
  }, [anchorRect]);

  useEffect(() => {
    if (!active || !seenKey || anchorRect) return;
    if (!allowWithoutUser && status !== "ready") return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(setTimeout(fn, ms));
    };
    later(() => {
      void (async () => {
        if (!repeat) {
          const seen = await AsyncStorage.getItem(seenKey).catch(() => null);
          if (cancelled || seen) return;
        }
        if (measureTargetId) {
          let tries = 0;
          const measureTarget = async () => {
            if (cancelled) return;
            const next = await measureTutorialTarget(measureTargetId);
            if (cancelled) return;
            if (next && next.width >= 8 && next.height >= 8 && next.height < 160) {
              const tab =
                next.width > screenW * 0.5
                  ? {
                      x: next.x + (next.width - 24) / 4 + 8,
                      y: next.y,
                      width: (next.width - 24) / 4,
                      height: next.height,
                    }
                  : next;
              setRect(tab);
              setOpen(true);
              return;
            }
            if (tries++ < 20) later(() => void measureTarget(), 200);
          };
          void measureTarget();
          return;
        }
        const show = (next: Rect) => {
          if (cancelled) return;
          setRect(next);
          setOpen(true);
        };
        let tries = 0;
        const measure = () => {
          if (cancelled) return;
          const node = targetRef?.current;
          if (!node) {
            if (tries++ < 10) later(measure, 200);
            return;
          }
          node.measureInWindow((x, y, width, height) => {
            if (cancelled) return;
            // 検索欄など、タブより広い枠はまだレイアウト前なので捨てる
            if (width < 8 || height < 8 || height > 140 || width > screenW * 0.45) {
              if (tries++ < 10) later(measure, 200);
              return;
            }
            show({ x, y, width, height });
          });
        };
        measure();
        later(measure, 700);
      })();
    }, 450);
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [active, allowWithoutUser, anchorRect, measureTargetId, repeat, screenW, seenKey, status, targetRef]);

  useEffect(() => {
    if (!open) return;
    glow.value = withRepeat(
      withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
  }, [glow, open]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
  }));

  const dismiss = () => {
    dismissed.current = true;
    setOpen(false);
    if (seenKey && !repeat) void AsyncStorage.setItem(seenKey, "1").catch(() => undefined);
    onDismiss?.();
  };

  if (!open) return null;
  if (!rect && !centerCard) return null;

  const cardBody = (
    <>
      <Text style={styles.title}>
        {title ?? (ja ? "ここで期間を絞り込めます" : "Filter by stretch")}
      </Text>
      <Text style={styles.body}>
        {body ??
          (ja
            ? "シーズン全体、月（10月や12月など。複数選べます）、直近 20・10・5・3 試合に切り替えられます。"
            : "Switch the table to the full season, one or more months, or the last 20, 10, 5, or 3 games.")}
      </Text>
      <Pressable onPress={dismiss} style={styles.ok} accessibilityRole="button">
        <Text style={styles.okText}>OK</Text>
      </Pressable>
    </>
  );

  const hole = rect
    ? {
        left: rect.x - 4,
        top: rect.y - 4,
        width: rect.width + 8,
        height: rect.height + 8,
      }
    : null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss}>
        {hole && rect ? (
          <>
            <View pointerEvents="none" style={[styles.dim, { top: 0, left: 0, right: 0, height: hole.top }]} />
            <View pointerEvents="none" style={[styles.dim, { top: hole.top, left: 0, width: hole.left, height: hole.height }]} />
            <View
              pointerEvents="none"
              style={[
                styles.dim,
                {
                  top: hole.top,
                  left: hole.left + hole.width,
                  right: 0,
                  height: hole.height,
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.dim,
                { top: hole.top + hole.height, left: 0, right: 0, height: Math.max(0, screenH - hole.top - hole.height) },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ring,
                ringStyle,
                { borderColor: ringColor, shadowColor: ringColor },
                {
                  left: rect.x - 6,
                  top: rect.y - 6,
                  width: rect.width + 12,
                  height: rect.height + 12,
                },
              ]}
            />
          </>
        ) : (
          <View pointerEvents="none" style={[styles.dim, StyleSheet.absoluteFillObject]} />
        )}
        {centerCard || !rect ? (
          <View pointerEvents="box-none" style={styles.centerHost}>
            <View style={[styles.cardShell, { width: screenW - 56 }]}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.cardFrame,
                  ringStyle,
                  { borderColor: cardBorderColor, shadowColor: cardBorderColor },
                ]}
              />
              <Pressable
                style={[styles.card, styles.cardInCenter, { borderColor: cardBorderColor }]}
                onPress={(e) => e.stopPropagation()}
              >
                {cardBody}
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            style={[
              styles.card,
              { top: rect.y + rect.height + 14, left: 20, width: screenW - 40, borderColor: cardBorderColor },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {cardBody}
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: {
    position: "absolute",
    backgroundColor: "rgba(0,0,0,0.62)",
  },
  centerHost: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  cardShell: {
    position: "relative",
  },
  cardFrame: {
    position: "absolute",
    top: -5,
    left: -5,
    right: -5,
    bottom: -5,
    borderWidth: 2,
    shadowOpacity: 0.95,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  cardInCenter: {
    position: "relative",
    width: "100%",
    borderWidth: 2,
  },
  ring: {
    position: "absolute",
    borderWidth: 2,
    borderColor: "#00F5FF",
    borderRadius: 4,
    shadowColor: "#00F5FF",
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  card: {
    position: "absolute",
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.55)",
    backgroundColor: "#071016",
    gap: 8,
  },
  title: {
    color: "#FFFFFF",
    fontFamily: METRIC_FONT,
    fontSize: 15,
    fontWeight: "700",
  },
  body: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    lineHeight: 19,
  },
  ok: {
    alignSelf: "flex-end",
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  okText: {
    color: "#00F5FF",
    fontFamily: METRIC_FONT,
    fontSize: 13,
    fontWeight: "700",
  },
});
