/**
 * 今の噂選手を横レールで並べる。
 */
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import type { NbaTradeMachineBuzzPlayerRow } from "../../../../../../../lib/predict/nbaTradeMachineLiveKit";
import {
  tradeMachinePlayerBoardName,
  tradeMachinePlayerSeasonStatLabel,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import { playerNameStyle } from "../../leagueHub/leagueHubUiNative";
import {
  tradeMachineGlowStyle,
  tradeMachineMark,
  tradeMachineRail,
} from "./tradeMachineColors";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";

type Props = {
  rows: readonly NbaTradeMachineBuzzPlayerRow[];
  asOfJst: string | null;
  loading: boolean;
  error: string | null;
  /** いま基準になっている選手（二人目以降は最後に押した人） */
  basePlayerId: string | null;
  baseTeamId: string | null;
  onPickPlayer: (row: NbaTradeMachineBuzzPlayerRow) => void;
};

export default function TradeMachineBuzzListNative({
  rows,
  asOfJst,
  loading,
  error,
  basePlayerId,
  baseTeamId,
  onPickPlayer,
}: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>NOW ON MARKET</Text>
        {asOfJst ? (
          <Text style={styles.asOf}>{asOfJst} JST</Text>
        ) : loading ? (
          <Text style={styles.asOf}>読み込み中…</Text>
        ) : null}
      </View>
      {error ? <Text style={styles.err}>{error}</Text> : null}
      {!loading && rows.length === 0 && !error ? (
        <Text style={styles.empty}>噂選手なし</Text>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowPad}
      >
        {rows.map((row) => {
          const mark = tradeMachineMark(row.teamId);
          const rail = tradeMachineRail(row.teamId);
          const isBase =
            !!baseTeamId &&
            row.teamId === baseTeamId &&
            (basePlayerId
              ? row.playerId === basePlayerId
              : !row.playerId);
          return (
            <Pressable
              key={`${row.buzzId}:${row.playerId ?? row.displayName}`}
              onPress={() => onPickPlayer(row)}
              style={({ pressed }) => [
                styles.glow,
                tradeMachineGlowStyle(rail, isBase ? "mid" : "soft"),
                pressed ? { opacity: 0.78 } : null,
              ]}
            >
              <View
                style={[
                  styles.card,
                  {
                    borderColor: isBase ? mark : teamColorRgba(rail, 0.55),
                    backgroundColor: isBase
                      ? teamColorRgba(rail, 0.22)
                      : "rgba(22, 26, 34, 0.88)",
                  },
                ]}
              >
                <View style={[styles.lip, { backgroundColor: rail }]} />
                <View style={styles.body}>
                  <View style={styles.abbrRow}>
                    <Text style={[styles.abbr, { color: mark }]}>
                      {row.teamAbbr}
                    </Text>
                    {isBase ? (
                      <Text style={[styles.baseTag, { color: mark }]}>基準</Text>
                    ) : null}
                  </View>
                  <Text style={[styles.name, { color: mark }]} numberOfLines={1}>
                    {tradeMachinePlayerBoardName(row.displayName)}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {[
                      row.position || null,
                      tradeMachinePlayerSeasonStatLabel({
                        gp: row.gp ?? 0,
                        ppg: row.ppg ?? 0,
                      }),
                      row.capHit != null ? formatSalaryUsd(row.capHit) : "—",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  title: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 15,
    letterSpacing: 1.4,
    color: "rgba(0,245,255,0.85)",
  },
  asOf: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
  },
  err: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,160,120,0.9)",
  },
  empty: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.4)",
  },
  rowPad: { gap: 10, paddingVertical: 6, paddingHorizontal: 2 },
  glow: { width: 168 },
  card: {
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: "#07090d",
  },
  lip: { height: 2 },
  body: { paddingHorizontal: 8, paddingTop: 5, paddingBottom: 6, gap: 2 },
  abbrRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  abbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  baseTag: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 10,
  },
  name: {
    ...playerNameStyle,
    fontSize: 15,
  },
  meta: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.4,
    color: "rgba(180,255,214,0.62)",
  },
});
