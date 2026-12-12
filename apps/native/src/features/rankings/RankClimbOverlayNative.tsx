/**
 * PICK UP 週間スコアの順位演出。
 * fromRank → toRank まで通過列をスクロールし、自分の行を強調する。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { L, resolveLocalizedLang } from "../../../../../lib/i18n/localize";
import {
  buildWeeklyScoreClimbDisplayRows,
  type WeeklyScoreClimb,
  type WeeklyScoreClimbDisplayRow,
} from "../../../../../lib/rankings/weeklyScoreClimbTypes";
import { formatMetricDecimals } from "../../../../../lib/format/metricDecimals";
import { RankingsAvatarNative } from "./RankingsAvatarAndTabs";

const ROW_H = 56;

type ClimbPlay = Extract<WeeklyScoreClimb, { play: true }> & {
  preview?: boolean;
};

type Props = {
  climb: ClimbPlay;
  language: string | null | undefined;
  onDismiss: () => void;
};

export default function RankClimbOverlayNative({
  climb,
  language,
  onDismiss,
}: Props) {
  const lang = resolveLocalizedLang(language);
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const listRef = useRef<FlatList<WeeklyScoreClimbDisplayRow>>(null);
  const [phase, setPhase] = useState<"ready" | "scroll" | "done">("ready");
  const rows = useMemo(() => buildWeeklyScoreClimbDisplayRows(climb), [climb]);
  const delta = climb.fromRank - climb.toRank;
  const climbed = delta > 0;
  /** fromRank の行が無い（自分がその順位にいない）ときは近い行 */
  const startIndex = useMemo(() => {
    const exact = rows.findIndex((r) => r.rank === climb.fromRank);
    if (exact >= 0) return exact;
    let best = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    rows.forEach((r, i) => {
      const d = Math.abs(r.rank - climb.fromRank);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  }, [rows, climb.fromRank]);
  const endIndex = useMemo(() => {
    const me = rows.findIndex((r) => r.isMe);
    return me >= 0 ? me : startIndex;
  }, [rows, startIndex]);

  const listPad = Math.max(24, (windowH - ROW_H) / 2 - 80);

  useEffect(() => {
    const t0 = setTimeout(() => {
      listRef.current?.scrollToIndex({
        index: startIndex,
        animated: false,
        viewPosition: 0.45,
      });
      setPhase("scroll");
    }, 420);
    return () => clearTimeout(t0);
  }, [startIndex]);

  useEffect(() => {
    if (phase !== "scroll") return;
    const distance = Math.abs(endIndex - startIndex);
    const duration = Math.min(4200, Math.max(1200, 90 * distance + 800));
    const t1 = setTimeout(() => {
      listRef.current?.scrollToIndex({
        index: endIndex,
        animated: true,
        viewPosition: 0.45,
      });
    }, 280);
    const t2 = setTimeout(() => setPhase("done"), 280 + duration + 200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [phase, endIndex, startIndex]);

  const title = L(lang, {
    ja: "順位が動きました",
    en: "Your rank moved",
    ko: "순위가 변동했습니다",
    zh: "排名变动了",
    es: "Tu puesto cambió",
    pt: "Sua posição mudou",
    fr: "Votre rang a bougé",
  });
  const subtitle = L(lang, {
    ja: "PICK UP · 週間スコア",
    en: "PICK UP · Weekly score",
    ko: "PICK UP · 주간 점수",
    zh: "PICK UP · 周得分",
    es: "PICK UP · Semanal",
    pt: "PICK UP · Semanal",
    fr: "PICK UP · Hebdo",
  });
  const closeLabel = L(lang, {
    ja: "とじる",
    en: "Close",
    ko: "닫기",
    zh: "关闭",
    es: "Cerrar",
    pt: "Fechar",
    fr: "Fermer",
  });
  const deltaLabel =
    delta === 0
      ? "—"
      : climbed
        ? `▲ ${delta}`
        : `▼ ${Math.abs(delta)}`;

  const renderItem = ({
    item,
  }: ListRenderItemInfo<WeeklyScoreClimbDisplayRow>) => {
    return (
      <View style={[styles.row, item.isMe ? styles.rowMe : null]}>
        <Text
          style={[styles.rank, item.isMe ? styles.rankMe : null]}
          maxFontSizeMultiplier={1.1}
        >
          {item.rank}
        </Text>
        <RankingsAvatarNative
          photoURL={item.photo}
          label={item.name}
          size={36}
        />
        <View style={styles.meta}>
          <Text
            style={[styles.name, item.isMe ? styles.nameMe : null]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {item.name}
          </Text>
          {item.isMe ? (
            <Text style={styles.youTag} maxFontSizeMultiplier={1.1}>
              YOU
            </Text>
          ) : null}
        </View>
        <Text style={styles.pts} maxFontSizeMultiplier={1.1}>
          {formatMetricDecimals(item.points, 1)}
        </Text>
      </View>
    );
  };

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <View style={styles.scrim} />
        <View
          style={[
            styles.sheet,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <Text style={styles.kicker} maxFontSizeMultiplier={1.1}>
            {subtitle}
            {climb.preview ? " · DEV" : ""}
          </Text>
          <Text style={styles.title} maxFontSizeMultiplier={1.15}>
            {title}
          </Text>
          <View style={styles.deltaRow}>
            <Text style={styles.rankFrom} maxFontSizeMultiplier={1.1}>
              #{climb.fromRank}
            </Text>
            <Text style={styles.arrow} maxFontSizeMultiplier={1.1}>
              →
            </Text>
            <Text
              style={[styles.rankTo, climbed ? styles.up : styles.down]}
              maxFontSizeMultiplier={1.1}
            >
              #{climb.toRank}
            </Text>
            <Text
              style={[styles.delta, climbed ? styles.up : styles.down]}
              maxFontSizeMultiplier={1.1}
            >
              {deltaLabel}
            </Text>
          </View>

          <FlatList
            ref={listRef}
            style={styles.list}
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderItem}
            getItemLayout={(_, index) => ({
              length: ROW_H,
              offset: ROW_H * index,
              index,
            })}
            contentContainerStyle={{ paddingVertical: listPad }}
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={(info) => {
              listRef.current?.scrollToOffset({
                offset: Math.max(0, info.index * ROW_H - listPad / 2),
                animated: false,
              });
            }}
          />

          <Pressable
            onPress={onDismiss}
            style={[styles.closeBtn, phase !== "done" ? styles.closeGhost : null]}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
          >
            <Text
              style={[
                styles.closeText,
                phase !== "done" ? styles.closeTextGhost : null,
              ]}
              maxFontSizeMultiplier={1.1}
            >
              {phase === "done"
                ? closeLabel
                : L(lang, {
                    ja: "スキップ",
                    en: "Skip",
                    ko: "건너뛰기",
                    zh: "跳过",
                    es: "Saltar",
                    pt: "Pular",
                    fr: "Passer",
                  })}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.78)",
  },
  sheet: {
    flex: 1,
    paddingHorizontal: 18,
  },
  kicker: {
    fontFamily: "Oxanium_600SemiBold",
    fontSize: 11,
    letterSpacing: 1.2,
    color: "rgba(0,245,255,0.7)",
    textAlign: "center",
    textTransform: "uppercase",
  },
  title: {
    marginTop: 8,
    fontFamily: "Oxanium_700Bold",
    fontSize: 22,
    letterSpacing: 0.4,
    color: "rgba(248,250,252,0.96)",
    textAlign: "center",
  },
  deltaRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  rankFrom: {
    fontFamily: "Oxanium_700Bold",
    fontSize: 20,
    color: "rgba(148,163,184,0.9)",
  },
  arrow: {
    fontFamily: "Oxanium_600SemiBold",
    fontSize: 18,
    color: "rgba(148,163,184,0.7)",
  },
  rankTo: {
    fontFamily: "Oxanium_800ExtraBold",
    fontSize: 28,
  },
  delta: {
    marginLeft: 4,
    fontFamily: "Oxanium_700Bold",
    fontSize: 16,
  },
  up: { color: "#34d399" },
  down: { color: "#fb7185" },
  list: {
    flex: 1,
    marginTop: 18,
  },
  row: {
    height: ROW_H,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "transparent",
  },
  rowMe: {
    backgroundColor: "rgba(0,245,255,0.1)",
    borderColor: "rgba(0,245,255,0.45)",
  },
  rank: {
    width: 36,
    fontFamily: "Oxanium_700Bold",
    fontSize: 15,
    color: "rgba(148,163,184,0.9)",
    textAlign: "right",
  },
  rankMe: {
    color: "#00f5ff",
  },
  meta: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: {
    flexShrink: 1,
    fontFamily: "Oxanium_600SemiBold",
    fontSize: 14,
    color: "rgba(226,232,240,0.92)",
  },
  nameMe: {
    color: "#fff",
  },
  youTag: {
    fontFamily: "Oxanium_700Bold",
    fontSize: 10,
    letterSpacing: 0.8,
    color: "#041418",
    backgroundColor: "#00f5ff",
    overflow: "hidden",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pts: {
    fontFamily: "Oxanium_700Bold",
    fontSize: 14,
    color: "rgba(248,250,252,0.9)",
  },
  closeBtn: {
    marginTop: 10,
    alignSelf: "center",
    minWidth: 160,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: "#eab308",
    alignItems: "center",
  },
  closeGhost: {
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.35)",
  },
  closeText: {
    fontFamily: "Oxanium_700Bold",
    fontSize: 14,
    letterSpacing: 0.4,
    color: "#041418",
  },
  closeTextGhost: {
    color: "rgba(226,232,240,0.92)",
  },
});
