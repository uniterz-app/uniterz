/**
 * FRONT OFFICE の下書き — 選手の下ではなく画面に重ねる。
 */
import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { nativeBlurViewExtraProps } from "../../../../ui/nativeBlurProps";
import {
  tradeMachinePlayerBoardName,
  yearsRemainingLabel,
  type NbaTradeMachinePlayerMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import {
  tradeMachineFrontOfficeDeadSchedule,
  tradeMachineFrontOfficeModeLabel,
  tradeMachineRemainingGuaranteed,
  tradeMachineStretchSeasonCount,
  type NbaTradeMachineFrontOfficeAction,
  type NbaTradeMachineFrontOfficeMode,
} from "../../../../../../../lib/predict/nbaTradeMachineFrontOffice";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";

const MODES: NbaTradeMachineFrontOfficeMode[] = [
  "waive",
  "stretch",
  "buyout",
];

type Props = {
  visible: boolean;
  player: NbaTradeMachinePlayerMock | null;
  seasonKey: string;
  onApply: (action: NbaTradeMachineFrontOfficeAction) => void;
  onClose: () => void;
};

export default function TradeMachineFrontOfficeDraftModalNative({
  visible,
  player,
  seasonKey,
  onApply,
  onClose,
}: Props) {
  const [draftMode, setDraftMode] =
    useState<NbaTradeMachineFrontOfficeMode>("waive");
  const [buyoutAmount, setBuyoutAmount] = useState(0);

  useEffect(() => {
    if (!visible || !player) return;
    setDraftMode("waive");
    setBuyoutAmount(Math.round(tradeMachineRemainingGuaranteed(player) * 0.5));
  }, [visible, player]);

  const schedule = useMemo(() => {
    if (!player) return [];
    return tradeMachineFrontOfficeDeadSchedule({
      player,
      mode: draftMode,
      buyoutAmount:
        draftMode === "buyout"
          ? buyoutAmount ||
            Math.round(tradeMachineRemainingGuaranteed(player) * 0.5)
          : undefined,
      seasonKey,
    });
  }, [player, draftMode, buyoutAmount, seasonKey]);

  if (!player) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="閉じる"
      >
        <View
          style={styles.card}
          onStartShouldSetResponder={() => true}
        >
          {(Platform.OS === "ios" || Platform.OS === "android") && (
            <BlurView
              pointerEvents="none"
              style={StyleSheet.absoluteFillObject}
              tint="dark"
              intensity={Platform.OS === "ios" ? 56 : 42}
              {...nativeBlurViewExtraProps()}
            />
          )}
          <View style={styles.scrim} />

          <View style={styles.head}>
            <View style={styles.headRail} />
            <View style={styles.headMain}>
              <Text style={styles.headName} numberOfLines={1}>
                {tradeMachinePlayerBoardName(player)}
              </Text>
              <Text style={styles.headMeta}>
                {player.position} · {yearsRemainingLabel(player.yearsRemaining)}
              </Text>
            </View>
            <Text style={styles.headSal}>
              {formatSalaryUsd(player.capHit)}
            </Text>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <View style={styles.modeRow}>
              {MODES.map((mode) => {
                const on = draftMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setDraftMode(mode)}
                    style={[styles.modeChip, on ? styles.modeChipOn : null]}
                  >
                    <Text
                      style={[styles.modeText, on ? styles.modeTextOn : null]}
                    >
                      {tradeMachineFrontOfficeModeLabel(mode)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.hint}>
              {draftMode === "stretch"
                ? `残保証 ${formatSalaryUsd(tradeMachineRemainingGuaranteed(player))} を Stretch で ${tradeMachineStretchSeasonCount(player.yearsRemaining)} 年に割る`
                : draftMode === "buyout"
                  ? "Buyout 額を決める（今季の Dead money）"
                  : "Waive すると、残契約は Dead money としてキャップに残る"}
            </Text>

            {draftMode === "buyout" ? (
              <View style={styles.cashRow}>
                <Pressable
                  onPress={() =>
                    setBuyoutAmount((n) => Math.max(0, n - 1_000_000))
                  }
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>-1M</Text>
                </Pressable>
                <Text style={styles.cashAmt}>
                  {formatSalaryUsd(buyoutAmount)}
                </Text>
                <Pressable
                  onPress={() =>
                    setBuyoutAmount((n) =>
                      Math.min(
                        tradeMachineRemainingGuaranteed(player),
                        n + 1_000_000
                      )
                    )
                  }
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>+1M</Text>
                </Pressable>
              </View>
            ) : null}

            {schedule.length > 0 ? (
              <View style={styles.deadList}>
                <Text style={styles.deadTitle}>DEAD MONEY</Text>
                {schedule.map((row) => (
                  <View key={row.seasonStart} style={styles.deadRow}>
                    <Text style={styles.deadLabel}>{row.label}</Text>
                    <Text style={styles.deadAmt}>
                      {formatSalaryUsd(row.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                onApply({
                  playerId: player.playerId,
                  mode: draftMode,
                  buyoutAmount:
                    draftMode === "buyout" ? buyoutAmount : undefined,
                });
                onClose();
              }}
              style={styles.applyBtn}
            >
              <Text style={styles.applyText}>適用する</Text>
            </Pressable>

            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>閉じる</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  card: {
    overflow: "hidden",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(10,12,18,0.97)",
    maxHeight: "86%",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4,6,12,0.55)",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,245,255,0.28)",
    paddingRight: 14,
  },
  headRail: {
    width: 5,
    alignSelf: "stretch",
    backgroundColor: "#00F5FF",
  },
  headMain: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 2,
  },
  headName: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 16,
    color: "#00F5FF",
  },
  headMeta: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.5)",
  },
  headSal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 15,
    color: "#00F5FF",
  },
  body: {
    padding: 14,
    gap: 12,
    paddingBottom: 18,
  },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  modeChip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modeChipOn: {
    borderColor: "#00F5FF",
    backgroundColor: "rgba(0,245,255,0.18)",
  },
  modeText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.72)",
  },
  modeTextOn: { color: "#00F5FF" },
  hint: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.78)",
    lineHeight: 18,
  },
  cashRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  cashStep: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cashStepText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
  },
  cashAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 17,
    minWidth: 96,
    textAlign: "center",
    color: "#00F5FF",
  },
  deadList: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(0,0,0,0.35)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deadTitle: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.55)",
    marginBottom: 4,
  },
  deadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  deadLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.78)",
  },
  deadAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 14,
    color: "#00F5FF",
  },
  applyBtn: {
    borderWidth: 1,
    borderColor: "#00F5FF",
    backgroundColor: "rgba(0,245,255,0.22)",
    alignItems: "center",
    paddingVertical: 12,
  },
  applyText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 14,
    letterSpacing: 1.2,
    color: "#00F5FF",
  },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  cancelText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.5)",
  },
});
