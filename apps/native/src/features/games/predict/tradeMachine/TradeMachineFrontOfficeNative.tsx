/**
 * トレードマシン — FRONT OFFICE。
 * 選手一覧。下書きは選手の下ではなく重ねモーダル。
 */
import { useEffect, useMemo, useState } from "react";
import {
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
  getTradeMachineTeamMock,
  tradeMachinePlayerBoardName,
  yearsRemainingLabel,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import {
  tradeMachineFrontOfficeModeLabel,
  type NbaTradeMachineFrontOfficeAction,
} from "../../../../../../../lib/predict/nbaTradeMachineFrontOffice";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import {
  tradeMachineGlowStyle,
  tradeMachineMark,
} from "./tradeMachineColors";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";
import TradeMachineFrontOfficeDraftModalNative from "./TradeMachineFrontOfficeDraftModalNative";

type Props = {
  teamId: string;
  actions: readonly NbaTradeMachineFrontOfficeAction[];
  onSetAction: (action: NbaTradeMachineFrontOfficeAction) => void;
  onRemoveAction: (playerId: string) => void;
  onCancel: () => void;
  seasonKey: string;
  /** メニューから開いたとき、最初からこの選手の下書きを開く */
  initialPlayerId?: string | null;
};

export default function TradeMachineFrontOfficeNative({
  teamId,
  actions,
  onSetAction,
  onRemoveAction,
  onCancel,
  seasonKey,
  initialPlayerId = null,
}: Props) {
  const team = getTradeMachineTeamMock(teamId);
  const accent = tradeMachineMark(teamId);
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    if (!initialPlayerId || !team) return;
    if (!team.players.some((p) => p.playerId === initialPlayerId)) return;
    setFocusId(initialPlayerId);
  }, [initialPlayerId, team]);

  const actionById = useMemo(() => {
    const m = new Map<string, NbaTradeMachineFrontOfficeAction>();
    for (const a of actions) m.set(a.playerId, a);
    return m;
  }, [actions]);

  const rows = useMemo(() => {
    if (!team) return [];
    return team.players.slice().sort((a, b) => b.capHit - a.capHit);
  }, [team]);

  const focusPlayer = rows.find((p) => p.playerId === focusId) ?? null;

  if (!team) {
    return (
      <View style={styles.root}>
        <Text style={styles.empty}>チームが見つかりません</Text>
        <Pressable onPress={onCancel}>
          <Text style={styles.cancel}>閉じる</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <Text style={[styles.headAbbr, { color: accent }]}>{team.abbr}</Text>
          <Text style={styles.headTitle}>FRONT OFFICE</Text>
          {actions.length > 0 ? (
            <Text style={[styles.headCount, { color: accent }]}>
              {actions.length}
            </Text>
          ) : null}
        </View>
        <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button">
          <Text style={styles.cancel}>閉じる</Text>
        </Pressable>
      </View>

      <Text style={styles.hint}>
        選手を押すと Waive / Stretch / Buyout の画面が重なって出ます。
      </Text>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listPad}
      >
        {rows.map((pl) => {
          const done = actionById.get(pl.playerId) ?? null;
          const jersey =
            pl.jerseyNumber.trim().length > 0
              ? `#${pl.jerseyNumber.trim()}`
              : null;
          return (
            <View
              key={pl.playerId}
              style={[
                styles.rowWrap,
                done ? tradeMachineGlowStyle("#00F5FF", "mid") : null,
              ]}
            >
              <Pressable
                onPress={() => {
                  if (done) {
                    onRemoveAction(pl.playerId);
                    return;
                  }
                  setFocusId(pl.playerId);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: !!done }}
                accessibilityLabel={`${tradeMachinePlayerBoardName(pl)} の FRONT OFFICE`}
                style={[
                  styles.row,
                  {
                    borderColor: done ? "#00F5FF" : "rgba(255,255,255,0.22)",
                    borderWidth: done ? 1.5 : 1,
                    backgroundColor: done
                      ? "rgba(0,245,255,0.14)"
                      : "transparent",
                  },
                ]}
              >
                {(Platform.OS === "ios" || Platform.OS === "android") && (
                  <BlurView
                    pointerEvents="none"
                    style={StyleSheet.absoluteFillObject}
                    tint="dark"
                    intensity={Platform.OS === "ios" ? 36 : 26}
                    {...nativeBlurViewExtraProps()}
                  />
                )}
                <View
                  style={[
                    styles.rowRail,
                    {
                      width: done ? 5 : 3,
                      backgroundColor: done
                        ? "#00F5FF"
                        : teamColorRgba(accent, 0.55),
                    },
                  ]}
                />
                <View style={styles.rowMain}>
                  <Text
                    style={[styles.name, done ? { color: "#00F5FF" } : null]}
                    numberOfLines={1}
                  >
                    {tradeMachinePlayerBoardName(pl)}
                  </Text>
                  <Text style={styles.pos}>
                    {[
                      jersey,
                      pl.position,
                      yearsRemainingLabel(pl.yearsRemaining),
                      done
                        ? tradeMachineFrontOfficeModeLabel(done.mode)
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Text
                  style={[styles.sal, { color: done ? "#00F5FF" : accent }]}
                >
                  {formatSalaryUsd(pl.capHit)}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <TradeMachineFrontOfficeDraftModalNative
        visible={!!focusPlayer}
        player={focusPlayer}
        seasonKey={seasonKey}
        onApply={(action) => {
          onSetAction(action);
          setFocusId(null);
        }}
        onClose={() => setFocusId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.12)",
  },
  headLeft: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  headAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 17,
    letterSpacing: 1,
  },
  headTitle: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 15,
    letterSpacing: 1.2,
    color: "rgba(255,255,255,0.78)",
  },
  headCount: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.5,
  },
  cancel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.55)",
  },
  hint: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    color: "rgba(0,245,255,0.8)",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  listPad: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 28, gap: 8 },
  rowWrap: { borderRadius: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    overflow: "hidden",
  },
  rowRail: { alignSelf: "stretch" },
  rowMain: { flex: 1, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  name: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    color: "rgba(255,255,255,0.92)",
  },
  pos: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.4,
    color: "rgba(255,255,255,0.45)",
  },
  sal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    paddingRight: 12,
  },
  empty: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.5)",
    padding: 16,
  },
});
