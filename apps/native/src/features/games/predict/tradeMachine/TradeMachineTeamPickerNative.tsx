/**
 * トレードマシン — チーム選択。
 * ボードの SELECT TEAM と同じディビジョン5列・電光セル。
 */
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { getTradeMachineTeamMock } from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { NBA_DIVISION_TEAM_IDS } from "../../../../../../../lib/nba/nbaTeamMapCoords";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import { nativeBlurViewExtraProps } from "../../../../ui/nativeBlurProps";
import {
  tradeMachineGlowStyle,
  tradeMachineMark,
  tradeMachineRail,
} from "./tradeMachineColors";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";

const EAST_ACCENT = "#00F5FF";
const WEST_ACCENT = "#FF6BCB";
const SELECT_ACCENT = "#00F5FF";

const DIVISION_GROUPS = [
  {
    id: "east",
    label: "EAST",
    accent: EAST_ACCENT,
    divisions: [
      { id: "atlantic" as const, label: "ATLANTIC" },
      { id: "central" as const, label: "CENTRAL" },
      { id: "southeast" as const, label: "SOUTHEAST" },
    ],
  },
  {
    id: "west",
    label: "WEST",
    accent: WEST_ACCENT,
    divisions: [
      { id: "northwest" as const, label: "NORTHWEST" },
      { id: "pacific" as const, label: "PACIFIC" },
      { id: "southwest" as const, label: "SOUTHWEST" },
    ],
  },
];

type Props = {
  takenTeamIds: readonly string[];
  onPick: (teamId: string) => void;
  onCancel: () => void;
};

function PickerTeamCell({
  teamId,
  taken,
  onPick,
}: {
  teamId: string;
  taken: boolean;
  onPick: (teamId: string) => void;
}) {
  const team = getTradeMachineTeamMock(teamId);
  const mark = tradeMachineMark(teamId);
  const rail = tradeMachineRail(teamId);
  if (!team) return null;
  return (
    <Pressable
      disabled={taken}
      onPress={() => onPick(teamId)}
      accessibilityRole="button"
      accessibilityState={{ disabled: taken }}
      accessibilityLabel={team.abbr}
      style={({ pressed }) => [
        styles.mGlow,
        taken ? null : tradeMachineGlowStyle(SELECT_ACCENT, "soft"),
        { opacity: taken ? 0.28 : pressed ? 0.85 : 1 },
      ]}
    >
      <View
        style={[
          styles.mCell,
          {
            borderColor: taken
              ? "rgba(255,255,255,0.06)"
              : "rgba(255,255,255,0.1)",
          },
        ]}
      >
        {(Platform.OS === "ios" || Platform.OS === "android") && !taken ? (
          <BlurView
            pointerEvents="none"
            style={StyleSheet.absoluteFillObject}
            tint="dark"
            intensity={Platform.OS === "ios" ? 22 : 16}
            {...nativeBlurViewExtraProps()}
          />
        ) : null}
        <View style={[styles.mLip, { backgroundColor: rail }]} />
        <Text style={[styles.mAbbr, { color: mark }]} numberOfLines={1}>
          {team.abbr}
        </Text>
      </View>
    </Pressable>
  );
}

export default function TradeMachineTeamPickerNative({
  takenTeamIds,
  onPick,
  onCancel,
}: Props) {
  const taken = new Set(takenTeamIds);

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.headTitle}>チームを選ぶ</Text>
        <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button">
          <Text style={styles.cancel}>閉じる</Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={styles.pad}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.marketTitle}>SELECT TEAM</Text>
        {DIVISION_GROUPS.map((group) => (
          <View key={group.id} style={styles.marketConf}>
            <View style={styles.marketConfHead}>
              <View
                style={[styles.marketConfTick, { backgroundColor: group.accent }]}
              />
              <Text style={[styles.marketConfLabel, { color: group.accent }]}>
                {group.label}
              </Text>
              <View
                style={[styles.marketConfTick, { backgroundColor: group.accent }]}
              />
            </View>
            <View style={styles.marketConfBody}>
              {group.divisions.map((division) => (
                <View key={division.id} style={styles.divBlock}>
                  <Text
                    style={[
                      styles.divLabel,
                      { color: teamColorRgba(group.accent, 0.9) },
                    ]}
                  >
                    {division.label}
                  </Text>
                  <View style={styles.divRow}>
                    {NBA_DIVISION_TEAM_IDS[division.id].map((id) => (
                      <PickerTeamCell
                        key={id}
                        teamId={id}
                        taken={taken.has(id)}
                        onPick={onPick}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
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
  headTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    letterSpacing: 0.5,
    color: "#00F5FF",
  },
  cancel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.55)",
  },
  pad: {
    paddingHorizontal: 12,
    paddingBottom: 40,
    paddingTop: 12,
    gap: 14,
  },
  marketTitle: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 15,
    letterSpacing: 1.6,
    color: "rgba(0,245,255,0.9)",
    textAlign: "center",
    marginBottom: 4,
  },
  marketConf: {
    gap: 10,
  },
  marketConfHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  marketConfTick: {
    width: 18,
    height: 1,
  },
  marketConfLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 15,
    letterSpacing: 2.4,
    textAlign: "center",
  },
  marketConfBody: {
    gap: 10,
  },
  divBlock: {
    gap: 5,
  },
  divLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.8,
    textAlign: "left",
  },
  divRow: {
    flexDirection: "row",
    gap: 8,
  },
  mGlow: {
    flex: 1,
  },
  mCell: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
    paddingTop: 10,
    paddingBottom: 11,
    backgroundColor: "transparent",
  },
  mLip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
  },
  mAbbr: {
    fontFamily: "Oxanium_800ExtraBold",
    fontSize: 14,
    letterSpacing: 1.4,
  },
});
