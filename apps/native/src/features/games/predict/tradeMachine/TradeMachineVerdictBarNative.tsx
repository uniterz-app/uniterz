/**
 * トレードマシン — 下端の結論バー + 説明。
 */
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { NbaTradeMachineVerdictMock } from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { tradeMachineGlowStyle } from "./tradeMachineColors";
import { TRADE_JA_BODY_FONT, TRADE_JA_FONT } from "./tradeMachineFonts";

type Props = {
  verdict: NbaTradeMachineVerdictMock;
  bottomInset: number;
  detailOpen: boolean;
  onOpenDetail: () => void;
  onCloseDetail: () => void;
};

function verdictColor(kind: NbaTradeMachineVerdictMock["kind"]): string {
  if (kind === "pass") return "#3DFF9A";
  if (
    kind === "fail_apron" ||
    kind === "fail_stepien" ||
    kind === "fail_match" ||
    kind === "fail_cash" ||
    kind === "fail_sign_and_trade"
  ) {
    return "#FF5C7A";
  }
  if (kind === "need_partner") return "#FFC857";
  return "#00F5FF";
}

export default function TradeMachineVerdictBarNative({
  verdict,
  bottomInset,
  detailOpen,
  onOpenDetail,
  onCloseDetail,
}: Props) {
  const color = verdictColor(verdict.kind);
  return (
    <>
      <Pressable
        onPress={onOpenDetail}
        accessibilityRole="button"
        accessibilityLabel={`${verdict.title}。詳細を開く`}
        style={[
          styles.barWrap,
          { bottom: bottomInset + 6 },
          tradeMachineGlowStyle(color, "mid"),
        ]}
      >
        <View style={[styles.bar, { borderColor: `${color}88` }]}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.title, { color }]} numberOfLines={1}>
            {verdict.title}
          </Text>
          <Text style={styles.hint}>詳細</Text>
        </View>
      </Pressable>

      <TradeMachineExplainSheetNative
        visible={detailOpen}
        title={verdict.title}
        body={verdict.detail}
        accent={color}
        onClose={onCloseDetail}
      />
    </>
  );
}

export function TradeMachineExplainSheetNative({
  visible,
  title,
  body,
  accent,
  onClose,
}: {
  visible: boolean;
  title: string;
  body: string;
  accent: string;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { borderColor: accent }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: accent }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.close}>閉じる</Text>
            </Pressable>
          </View>
          <Text style={styles.body}>{body}</Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    position: "absolute",
    left: 12,
    right: 12,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 2,
    backgroundColor: "rgba(8,10,16,0.92)",
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dot: { width: 7, height: 7 },
  title: {
    flex: 1,
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    letterSpacing: 0.3,
  },
  hint: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
    letterSpacing: 0.5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  sheet: {
    width: "100%",
    maxWidth: 400,
    borderWidth: 1,
    backgroundColor: "#080a10",
    padding: 16,
    borderRadius: 2,
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: TRADE_JA_FONT,
    fontSize: 16,
    letterSpacing: 0.4,
  },
  close: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
  },
  body: {
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.78)",
  },
});
