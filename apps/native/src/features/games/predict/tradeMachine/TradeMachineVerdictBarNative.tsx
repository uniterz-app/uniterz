/**
 * トレードマシン — 下端の結論バー + 成立時の確定ボタン + 説明。
 */
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { NbaTradeMachineVerdictMock } from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { tradeMachineGlowStyle } from "./tradeMachineColors";
import { TRADE_JA_BODY_FONT, TRADE_JA_FONT } from "./tradeMachineFonts";

/** タブ直上の1行ドック（余白は親が足す） */
export const TRADE_MACHINE_VERDICT_DOCK_H = 52;

type Props = {
  verdict: NbaTradeMachineVerdictMock;
  bottomInset: number;
  detailOpen: boolean;
  onOpenDetail: () => void;
  onCloseDetail: () => void;
  /** 成立でも不可でも。中身と理由を確定シートで見る */
  onConfirmTrade?: () => void;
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
  onConfirmTrade,
}: Props) {
  const color = verdictColor(verdict.kind);
  const canConfirm = !!onConfirmTrade;
  const detailBody =
    verdict.detail.trim() ||
    (verdict.kind === "pass"
      ? "各チームが受け取れる年俸の範囲に収まっています。確定で中身を確認できます。"
      : verdict.title);
  return (
    <>
      <View
        style={[styles.wrap, { bottom: bottomInset }]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.dock,
            { borderColor: `${color}99` },
            tradeMachineGlowStyle(color, "soft"),
          ]}
        >
          <Pressable
            onPress={onOpenDetail}
            accessibilityRole="button"
            accessibilityLabel={`${verdict.title}の説明`}
            hitSlop={8}
            style={[styles.help, { borderRightColor: `${color}55` }]}
          >
            <Text style={[styles.helpMark, { color }]}>?</Text>
          </Pressable>
          {canConfirm ? (
            <Pressable
              onPress={onConfirmTrade}
              accessibilityRole="button"
              accessibilityLabel="トレードを確定"
              style={[styles.confirm, { backgroundColor: `${color}2E` }]}
            >
              <Text style={[styles.confirmText, { color }]}>トレード確定</Text>
            </Pressable>
          ) : (
            <View style={styles.confirm}>
              <Text style={[styles.confirmText, { color }]} numberOfLines={1}>
                {verdict.title}
              </Text>
            </View>
          )}
        </View>
      </View>

      <TradeMachineExplainSheetNative
        visible={detailOpen}
        title={verdict.title}
        body={detailBody}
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
  wrap: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 20,
    elevation: 20,
  },
  dock: {
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(8,10,16,0.96)",
  },
  help: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 1,
  },
  helpMark: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 22,
  },
  confirm: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  confirmText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    letterSpacing: 1.2,
    textAlign: "center",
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
