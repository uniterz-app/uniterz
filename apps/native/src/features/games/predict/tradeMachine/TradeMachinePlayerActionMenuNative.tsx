/**
 * 選手タップ時の重ねメニュー。
 * 選んだ選手の下に置き、線でつなぐ。
 */
import { useMemo } from "react";
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { nativeBlurViewExtraProps } from "../../../../ui/nativeBlurProps";
import {
  getTradeMachineTeamMock,
  type NbaTradeMachinePlayerMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import {
  tradeMachineGlowStyle,
  tradeMachineInk,
  tradeMachineMark,
} from "./tradeMachineColors";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";

export type PlayerActionMenuAnchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Props = {
  visible: boolean;
  player: NbaTradeMachinePlayerMock | null;
  /** タップした選手行の画面座標 */
  anchor: PlayerActionMenuAnchor | null;
  partnerTeamIds: readonly string[];
  currentToTeamId: string | null;
  frontOfficeDone: boolean;
  onSendTo: (toTeamId: string) => void;
  onClearSend: () => void;
  onFrontOffice: () => void;
  onClearFrontOffice: () => void;
  onClose: () => void;
};

const H_PAD = 16;
const STEM_H = 18;
/** 選手枠の下辺に線が届くよう少し食い込ませる */
const STEM_OVERLAP = 2;
const MENU_ESTIMATE_H = 220;

/** 選手行 ↔ メニューをつなぐ一本線 */
function ActionStem({
  marginLeft,
  flip,
}: {
  marginLeft: number;
  /** true = メニューが上・選手が下 */
  flip?: boolean;
}) {
  return (
    <View
      style={[styles.stemCol, { marginLeft }, flip ? styles.stemColFlip : null]}
      pointerEvents="none"
    >
      <View style={styles.stemLine} />
    </View>
  );
}

export default function TradeMachinePlayerActionMenuNative({
  visible,
  player,
  anchor,
  partnerTeamIds,
  currentToTeamId,
  frontOfficeDone,
  onSendTo,
  onClearSend,
  onFrontOffice,
  onClearFrontOffice,
  onClose,
}: Props) {
  const place = useMemo(() => {
    const { height: winH, width: winW } = Dimensions.get("window");
    type Place = {
      top?: number;
      bottom?: number;
      left: number;
      width: number;
      stemLeft: number;
      placeAbove: boolean;
    };
    if (!anchor) {
      return {
        top: winH * 0.35,
        left: H_PAD,
        width: winW - H_PAD * 2,
        stemLeft: 28,
        placeAbove: false,
      } satisfies Place;
    }
    const width = Math.min(anchor.width, winW - H_PAD * 2);
    const left = Math.min(
      Math.max(H_PAD, anchor.x),
      winW - H_PAD - width
    );
    const spaceBelow = winH - (anchor.y + anchor.height) - 24;
    const placeAbove =
      spaceBelow < MENU_ESTIMATE_H && anchor.y > MENU_ESTIMATE_H;
    // 選手行の左レール付近から線を下ろす
    const stemLeft = Math.min(
      Math.max(18, anchor.x + 14 - left),
      width - 18
    );
    if (placeAbove) {
      return {
        // 選手上辺にジョイントが食い込む
        bottom: winH - anchor.y - STEM_OVERLAP,
        left,
        width,
        stemLeft,
        placeAbove: true,
      } satisfies Place;
    }
    return {
      // 選手下辺に菱形が乗る
      top: anchor.y + anchor.height - STEM_OVERLAP,
      left,
      width,
      stemLeft,
      placeAbove: false,
    } satisfies Place;
  }, [anchor]);

  if (!player) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.root} pointerEvents="box-none">
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="閉じる"
        />

        <View
          style={[
            styles.anchorWrap,
            {
              top: place.top,
              bottom: place.bottom,
              left: place.left,
              width: place.width,
            },
          ]}
          pointerEvents="box-none"
        >
          {!place.placeAbove ? (
            <ActionStem marginLeft={place.stemLeft} />
          ) : null}

          <View style={[styles.floatDrop, tradeMachineGlowStyle("#00F5FF", "mid")]}>
            <View style={styles.card}>
              {(Platform.OS === "ios" || Platform.OS === "android") && (
                <BlurView
                  pointerEvents="none"
                  style={StyleSheet.absoluteFillObject}
                  tint="dark"
                  intensity={Platform.OS === "ios" ? 72 : 52}
                  {...nativeBlurViewExtraProps()}
                />
              )}
              <View style={styles.scrim} />
              <View style={styles.frameGlow} />
              <View style={styles.topSheen} pointerEvents="none" />

              {partnerTeamIds.length > 0 ? (
                <View style={[styles.block, styles.blockTop]}>
                  {partnerTeamIds.map((pid) => {
                    const team = getTradeMachineTeamMock(pid);
                    const abbr = team?.abbr ?? "—";
                    const nick = team?.nickname ?? "";
                    const mark = tradeMachineMark(pid);
                    const on = currentToTeamId === pid;
                    return (
                      <Pressable
                        key={pid}
                        onPress={() => {
                          if (on) onClearSend();
                          else onSendTo(pid);
                          onClose();
                        }}
                        style={({ pressed }) => [
                          styles.actionBtn,
                          {
                            borderColor: on ? mark : teamColorRgba(mark, 0.45),
                            backgroundColor: on
                              ? teamColorRgba(mark, 0.22)
                              : teamColorRgba(mark, 0.08),
                          },
                          pressed ? styles.actionBtnPressed : null,
                        ]}
                        accessibilityRole="button"
                      >
                        <View
                          style={[styles.abbrChip, { backgroundColor: mark }]}
                        >
                          <Text
                            style={[
                              styles.abbrText,
                              { color: tradeMachineInk(mark) },
                            ]}
                          >
                            {abbr}
                          </Text>
                        </View>
                        <View style={styles.rowCopy}>
                          <Text style={[styles.rowTitle, { color: mark }]}>
                            {on ? "送出をやめる" : `${nick || abbr} へ送る`}
                          </Text>
                        </View>
                        <Text style={[styles.chevron, { color: mark }]}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <View
                style={[
                  styles.block,
                  partnerTeamIds.length === 0 ? styles.blockTop : null,
                ]}
              >
                <Pressable
                  onPress={() => {
                    if (frontOfficeDone) onClearFrontOffice();
                    else onFrontOffice();
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    frontOfficeDone ? styles.actionBtnOn : styles.foBtn,
                    pressed ? styles.actionBtnPressed : null,
                  ]}
                  accessibilityRole="button"
                >
                  <View style={styles.foBadge}>
                    <Text style={styles.foBadgeText}>FO</Text>
                  </View>
                  <View style={styles.rowCopy}>
                    <Text
                      style={[
                        styles.rowTitle,
                        frontOfficeDone ? { color: "#00F5FF" } : null,
                      ]}
                    >
                      {frontOfficeDone
                        ? "Dead money を取り消す"
                        : "Waive / Stretch / Buyout"}
                    </Text>
                    <Text style={styles.rowSub}>
                      {frontOfficeDone
                        ? "FRONT OFFICE の適用を外す"
                        : "シーズンごとの Dead money"}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  pressed ? { opacity: 0.75 } : null,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.cancelText}>閉じる</Text>
              </Pressable>
            </View>
          </View>

          {place.placeAbove ? (
            <ActionStem marginLeft={place.stemLeft} flip />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  anchorWrap: {
    position: "absolute",
  },
  stemCol: {
    alignItems: "center",
    width: 2,
    marginBottom: -1,
  },
  stemColFlip: {
    marginTop: -1,
    marginBottom: 0,
  },
  stemLine: {
    width: 1.5,
    height: STEM_H,
    backgroundColor: "rgba(0,245,255,0.85)",
  },

  floatDrop: {
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.55,
        shadowRadius: 22,
      },
      android: {
        elevation: 16,
      },
      default: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.5,
        shadowRadius: 18,
      },
    }),
  },
  card: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.48)",
    backgroundColor:
      Platform.OS === "ios" ? "rgba(6,10,18,0.72)" : "rgba(6,10,18,0.94)",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2,6,14,0.4)",
  },
  frameGlow: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.16)",
    margin: 3,
  },
  topSheen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(0,245,255,0.55)",
  },
  block: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
  },
  blockTop: {
    paddingTop: 12,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    minHeight: 54,
  },
  foBtn: {
    borderColor: "rgba(0,245,255,0.4)",
    backgroundColor: "rgba(0,245,255,0.08)",
  },
  actionBtnOn: {
    borderColor: "rgba(0,245,255,0.7)",
    backgroundColor: "rgba(0,245,255,0.16)",
  },
  actionBtnPressed: {
    opacity: 0.88,
  },
  abbrChip: {
    minWidth: 40,
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  abbrText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 1,
  },
  foBadge: {
    minWidth: 40,
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.55)",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  foBadgeText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 1,
    color: "#00F5FF",
  },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    color: "rgba(255,255,255,0.95)",
  },
  rowSub: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
  },
  chevron: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 22,
    color: "rgba(0,245,255,0.8)",
    paddingLeft: 2,
    lineHeight: 24,
  },
  cancelBtn: {
    marginTop: 8,
    marginHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    paddingVertical: 12,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  cancelText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
  },
});
