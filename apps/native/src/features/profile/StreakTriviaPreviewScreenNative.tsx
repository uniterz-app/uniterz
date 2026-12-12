/**
 * __DEV__ — 連続ログインの区切り日に出すカードの見本。
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MobilePageShell from "./mobileScreens/MobilePageShell";
import { OXANIUM_700, OXANIUM_800 } from "./reports/reportThemeNative";

const DAYS = [3, 5, 7, 10] as const;

/** 見本の文面。人数の事実はまだ確定していないので、背番号の例だけ置く。 */
const LINES: Record<(typeof DAYS)[number], readonly string[]> = {
  3: ["背番号 3　クリス・ポール", "背番号 3　ドワイーン・ウェイド", "背番号 3　アレン・アイバーソン"],
  5: ["背番号 5　ジェイソン・キッド", "背番号 5　ケビン・ガーネット", "背番号 5　バロン・デイビス"],
  7: ["背番号 7　ケビン・デュラント", "背番号 7　カーメロ・アンソニー", "背番号 7　ジェイレン・ブラウン"],
  10: ["背番号 10　デマー・デローザン", "背番号 10　デニス・ロッドマン", "背番号 10　エリック・ゴードン"],
};

type Props = {
  onClose: () => void;
};

export default function StreakTriviaPreviewScreenNative({ onClose }: Props) {
  const [day, setDay] = useState<(typeof DAYS)[number]>(5);
  const [line, setLine] = useState(0);
  const [open, setOpen] = useState(true);
  const text = LINES[day][line % LINES[day].length];
  const numSize = day >= 10 ? 40 : 52;
  const ring = numSize + 28;

  return (
    <MobilePageShell title="連続ログイン" onClose={onClose} eyebrow="DEV">
      <View style={styles.stage}>
        <View style={styles.days}>
          {DAYS.map((n) => {
            const on = n === day;
            return (
              <Pressable
                key={n}
                onPress={() => {
                  setDay(n);
                  setLine(0);
                  setOpen(true);
                }}
                style={[styles.day, on && styles.dayOn]}
              >
                <Text style={[styles.dayText, on && styles.dayTextOn]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>

        {open ? (
          <View style={styles.card}>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={8}
              style={styles.close}
              accessibilityLabel="閉じる"
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
            <Text style={styles.kicker}>{day}日連続</Text>
            <View style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2 }]}>
              <Text style={[styles.num, { fontSize: numSize, lineHeight: numSize }]}>{day}</Text>
            </View>
            <Pressable onPress={() => setLine((v) => v + 1)} style={styles.lineHit}>
              <Text style={styles.line}>{text}</Text>
              <Text style={styles.swap}>タップで別の1行</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setOpen(true)} style={styles.again}>
            <Text style={styles.againText}>カードを出す</Text>
          </Pressable>
        )}
      </View>
    </MobilePageShell>
  );
}

const styles = StyleSheet.create({
  stage: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  days: {
    flexDirection: "row",
    gap: 8,
  },
  day: {
    minWidth: 40,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
  },
  dayOn: {
    borderColor: "rgba(253,186,116,0.7)",
    backgroundColor: "rgba(251,146,60,0.18)",
  },
  dayText: {
    color: "rgba(255,255,255,0.72)",
    fontFamily: OXANIUM_700,
    fontSize: 14,
  },
  dayTextOn: {
    color: "rgba(255,237,213,0.98)",
  },
  card: {
    marginTop: 8,
    alignSelf: "center",
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
    borderRadius: 18,
    backgroundColor: "#081116",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
  },
  kicker: {
    color: "rgba(136,201,211,0.95)",
    fontSize: 13,
    letterSpacing: 2.4,
    fontFamily: OXANIUM_700,
    marginBottom: 16,
  },
  ring: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(0,245,255,0.85)",
    backgroundColor: "rgba(0,245,255,0.04)",
  },
  num: {
    color: "#fff7ed",
    fontFamily: OXANIUM_800,
    textAlign: "center",
  },
  close: {
    position: "absolute",
    top: 14,
    right: 16,
    zIndex: 2,
  },
  closeText: {
    color: "rgba(226,232,240,0.8)",
    fontSize: 22,
    lineHeight: 24,
  },
  lineHit: {
    alignSelf: "stretch",
    marginTop: 22,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,245,255,0.28)",
    alignItems: "center",
    gap: 6,
  },
  line: {
    color: "#f8fafc",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  swap: {
    color: "rgba(126,240,255,0.75)",
    fontSize: 11,
    letterSpacing: 0.6,
  },
  again: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  againText: {
    color: "rgba(253,186,116,0.95)",
    fontSize: 13,
  },
});
