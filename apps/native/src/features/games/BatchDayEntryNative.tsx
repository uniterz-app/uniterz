/** その日の未入力を1画面に積む。スコアは触った試合だけ確定し、NBA は最多得点も同じ塊で選ぶ */
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo } from "react";
import {
  nbaTopScorerSegmentLabel,
  normalizeNbaTopScorerCandidates,
  sortNbaTopScorerCandidatesByPpg,
  type NbaTopScorerCandidate,
  type NbaTopScorerPick,
} from "../../../../../lib/nba/topScorer";
import { useNbaTopScorerCandidates } from "../../../../../lib/nba/useNbaTopScorerCandidates";
import { useNbaMatchupInjuryReport } from "../../../../../lib/nba/predict/useNbaMatchupInjuryReport";
import {
  injuryStatusByPlayerId,
  injuryStatusTone,
} from "../../../../../lib/predict/nbaInjuryReport";
import { getTeamRosterMarkColor } from "../../../../../lib/team-colors";
import { batchPredictWinnerFromScores } from "../../../../../lib/predict/batchPredict";
import type { MarginPickBucket, MarginPickSide } from "../../../../../lib/predict/marginPickCounts";
import { useNativeLanguage } from "../../i18n/NativeLanguageProvider";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
  CYBER_TAB_CYAN,
} from "../rankings/CyberSlantedTabNative";
import { toNativeGamesLanguage } from "./gamesI18n";
import { MATCH_CARD_DISPLAY_FONT, MATCH_CARD_METRIC_FONT } from "./matchCardTypography";
import NbaTopScorerPickerNative from "./predict/NbaTopScorerPickerNative";
import PredictScoreQuickFillNative from "./PredictScoreQuickFillNative";
import { getUniterzApiBaseUrl } from "./submitPredictionApi";

const TOP_BOTH_TEAMS = 4;
const WIN_SCORE = "#F5C518";
const UNCONFIRMED = "rgba(255,255,255,0.38)";
/** 予想シートの OUT チップと同じ */
const OUT_PINK = "#FF8AB4";
const OUT_HOT = "#FF2D78";

export type BatchDayEntryRow = {
  gameId: string;
  homeLabel: string;
  awayLabel: string;
  league: string;
  knockout: boolean;
  homeTeamId: string;
  awayTeamId: string;
  homePpg?: number;
  awayPpg?: number;
  /** 表示タイムゾーンの開始時刻。例 09:30 */
  startLabel?: string;
  overrideCandidates?: unknown;
  marginPercentsBySide?: Partial<
    Record<MarginPickSide, Partial<Record<MarginPickBucket, number>> | null>
  > | null;
};

type Props = {
  rows: BatchDayEntryRow[];
  scores: Readonly<Record<string, { home: string; away: string } | undefined>>;
  onScore: (gameId: string, side: "home" | "away", value: string) => void;
  scorers: Readonly<Record<string, NbaTopScorerPick | null | undefined>>;
  onScorer: (gameId: string, pick: NbaTopScorerPick | null) => void;
  tieLabel: string;
  /** その試合の予想シート（INFORMATION の STATS）を開く */
  onOpenStats?: (gameId: string) => void;
};

export default function BatchDayEntryNative({
  rows,
  scores,
  onScore,
  scorers,
  onScorer,
  tieLabel,
  onOpenStats,
}: Props) {
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <BatchDayBlock
          key={row.gameId}
          row={row}
            home={scores[row.gameId]?.home ?? ""}
            away={scores[row.gameId]?.away ?? ""}
            pick={scorers[row.gameId] ?? null}
            onScore={onScore}
            onScorer={onScorer}
            tieLabel={tieLabel}
            onOpenStats={onOpenStats}
          />
      ))}
    </View>
  );
}

function digits(value: string) {
  return value.replace(/[^\d]/g, "").slice(0, 3);
}

function BatchDayBlock({
  row,
  home,
  away,
  pick,
  onScore,
  onScorer,
  tieLabel,
  onOpenStats,
}: {
  row: BatchDayEntryRow;
  home: string;
  away: string;
  pick: NbaTopScorerPick | null;
  onScore: (gameId: string, side: "home" | "away", value: string) => void;
  onScorer: (gameId: string, pick: NbaTopScorerPick | null) => void;
  tieLabel: string;
  onOpenStats?: (gameId: string) => void;
}) {
  const { language } = useNativeLanguage();
  const confirmed = home.trim() !== "" && away.trim() !== "";
  const homeNum = Number(home);
  const awayNum = Number(away);
  const tie =
    confirmed &&
    Number.isInteger(homeNum) &&
    Number.isInteger(awayNum) &&
    !batchPredictWinnerFromScores(row.league, homeNum, awayNum, row.knockout).ok;
  const nba = row.league.toLowerCase() === "nba" && !!row.homeTeamId && !!row.awayTeamId;

  function commit(side: "home" | "away", raw: string) {
    const next = digits(raw);
    onScore(row.gameId, side, next);
    if (!next) return;
    const otherSide = side === "home" ? "away" : "home";
    const other = side === "home" ? away : home;
    const otherPpg = side === "home" ? row.awayPpg : row.homePpg;
    if (other.trim() === "" && otherPpg != null) {
      onScore(row.gameId, otherSide, String(otherPpg));
    }
  }

  return (
    <View style={styles.block}>
      {nba ? (
        <PredictScoreQuickFillNative
          language={language}
          homeLabel={row.homeLabel}
          awayLabel={row.awayLabel}
          homeTeamId={row.homeTeamId}
          awayTeamId={row.awayTeamId}
          homePpg={row.homePpg}
          awayPpg={row.awayPpg}
          scoreHome={home}
          scoreAway={away}
          marginPercentsBySide={row.marginPercentsBySide}
          onFill={(nextHome, nextAway) => {
            onScore(row.gameId, "home", nextHome);
            onScore(row.gameId, "away", nextAway);
          }}
        />
      ) : null}
      <View style={styles.scoreLine}>
        <View style={[styles.teamCol, styles.teamColHome]}>
          <View style={styles.teamStack}>
            <Text style={styles.sideTag}>HOME</Text>
            <Text style={styles.team} numberOfLines={1}>
              {row.homeLabel}
            </Text>
          </View>
        </View>
        <View style={styles.scoreCluster}>
          <ScoreField
            value={home}
            placeholder={row.homePpg}
            confirmed={confirmed}
            leading={confirmed && homeNum > awayNum}
            label={`${row.homeLabel} score`}
            onChange={(value) => commit("home", value)}
          />
          <View style={styles.mid}>
            {row.startLabel ? (
              <Text style={styles.startTime}>{row.startLabel}</Text>
            ) : (
              <Text style={styles.dash}>-</Text>
            )}
          </View>
          <ScoreField
            value={away}
            placeholder={row.awayPpg}
            confirmed={confirmed}
            leading={confirmed && awayNum > homeNum}
            label={`${row.awayLabel} score`}
            onChange={(value) => commit("away", value)}
          />
        </View>
        <View style={[styles.teamCol, styles.teamColAway]}>
          <View style={styles.teamStack}>
            <Text style={styles.sideTag}>AWAY</Text>
            <Text style={styles.team} numberOfLines={1}>
              {row.awayLabel}
            </Text>
          </View>
        </View>
      </View>
      {nba && onOpenStats ? (
        <Pressable
          onPress={() => onOpenStats(row.gameId)}
          hitSlop={8}
          style={styles.statsButton}
          accessibilityRole="button"
          accessibilityLabel="STATS"
        >
          <MaterialCommunityIcons name="chevron-left" size={14} color="#00F5FF" />
          <Text style={styles.statsLabel}>STATS</Text>
        </Pressable>
      ) : null}
      {nba ? (
        <ScorerPick
          homeTeamId={row.homeTeamId}
          awayTeamId={row.awayTeamId}
          overrideCandidates={row.overrideCandidates}
          pick={pick}
          onPick={(next) => onScorer(row.gameId, next)}
        />
      ) : null}
      {tie ? (
        <Text style={styles.tie} accessibilityLiveRegion="polite">
          {tieLabel}
        </Text>
      ) : null}
    </View>
  );
}

function ScoreField({
  value,
  placeholder,
  confirmed,
  leading,
  label,
  onChange,
}: {
  value: string;
  placeholder?: number;
  confirmed: boolean;
  leading: boolean;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.inputFrame}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder != null ? String(placeholder) : ""}
        placeholderTextColor={UNCONFIRMED}
        keyboardType="number-pad"
        maxLength={3}
        accessibilityLabel={label}
        selectTextOnFocus
        style={[
          styles.input,
          { color: !confirmed ? "#ffffff" : leading ? WIN_SCORE : "#ffffff" },
        ]}
      />
    </View>
  );
}

function ScorerPick({
  homeTeamId,
  awayTeamId,
  overrideCandidates,
  pick,
  onPick,
}: {
  homeTeamId: string;
  awayTeamId: string;
  overrideCandidates?: unknown;
  pick: NbaTopScorerPick | null;
  onPick: (pick: NbaTopScorerPick | null) => void;
}) {
  const override = useMemo(
    () => normalizeNbaTopScorerCandidates(overrideCandidates),
    [overrideCandidates]
  );
  const { candidates, loading } = useNbaTopScorerCandidates({
    homeTeamId,
    awayTeamId,
    apiBaseUrl: getUniterzApiBaseUrl(),
    override: override.length > 0 ? override : null,
    enabled: true,
  });
  const top = useMemo(
    () => sortNbaTopScorerCandidatesByPpg(candidates).slice(0, TOP_BOTH_TEAMS),
    [candidates]
  );
  const { report: injuryReport } = useNbaMatchupInjuryReport({
    homeTeamId,
    awayTeamId,
    apiBaseUrl: getUniterzApiBaseUrl(),
    enabled: true,
  });
  const injuryById = useMemo(
    () => (injuryReport ? injuryStatusByPlayerId(injuryReport) : {}),
    [injuryReport]
  );
  if (!loading && top.length === 0) return null;
  const slots: Array<NbaTopScorerCandidate | null> =
    top.length > 0 ? top : Array.from({ length: TOP_BOTH_TEAMS }, () => null);
  const outFlags = slots.map((player) =>
    player
      ? injuryStatusTone(injuryById[player.playerId] ?? "") === "out"
      : false
  );
  return (
    <View style={styles.scorerRow}>
      <CyberSlantedTabBarNative fill>
        {slots.map((player, index) => {
          if (!player) {
            return (
              <CyberSlantedTabNative
                key={`slot-${index}`}
                label="—"
                active={false}
                compact
                onPress={() => {}}
              />
            );
          }
          const selected =
            pick?.playerId === player.playerId && pick.teamId === player.teamId;
          const out = outFlags[index];
          return (
            <CyberSlantedTabNative
              key={`${player.teamId}:${player.playerId}`}
              label={nbaTopScorerSegmentLabel(player.name)}
              active={selected}
              compact
              theme={{
                accent: out ? OUT_PINK : CYBER_TAB_CYAN,
                inactiveText: out ? OUT_PINK : CYBER_TAB_CYAN,
                inactiveBorder: out
                  ? OUT_HOT
                  : getTeamRosterMarkColor("nba", player.teamId),
              }}
              onPress={() =>
                onPick(
                  selected
                    ? null
                    : {
                        playerId: player.playerId,
                        teamId: player.teamId,
                        name: player.name,
                      }
                )
              }
            />
          );
        })}
      </CyberSlantedTabBarNative>
      {outFlags.some(Boolean) ? (
        <View style={styles.outRow}>
          {outFlags.map((out, index) => (
            <View key={`out-${index}`} style={styles.outCell}>
              {out ? <Text style={styles.outLabel}>OUT</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 12,
    gap: 14,
    paddingBottom: 8,
    gap: 12,
  },
  block: {
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  startTime: {
    color: "rgba(239,245,255,0.96)",
    fontFamily: "Oxanium_600SemiBold",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 20,
    letterSpacing: 0.15,
    textAlign: "center",
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
  },
  scoreLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  teamCol: {
    flex: 1,
    minWidth: 0,
  },
  teamColHome: {
    alignItems: "flex-end",
    paddingRight: 10,
  },
  teamColAway: {
    alignItems: "flex-start",
    paddingLeft: 10,
  },
  teamStack: {
    alignItems: "center",
    maxWidth: "100%",
    gap: 1,
  },
  sideTag: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: MATCH_CARD_DISPLAY_FONT,
    fontSize: 13,
    lineHeight: 15,
    fontWeight: "700",
    letterSpacing: 0.96,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  team: {
    color: "#F8FAFC",
    fontFamily: "Oxanium_600SemiBold",
    fontSize: 13,
    lineHeight: 15,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    includeFontPadding: false,
    transform: [{ skewX: "-6deg" }],
  },
  scoreCluster: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: 6,
  },
  mid: {
    minWidth: 62,
    alignItems: "center",
    justifyContent: "center",
  },
  inputFrame: {
    width: 52,
    height: 36,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  input: {
    width: 52,
    height: 36,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: MATCH_CARD_METRIC_FONT,
    paddingVertical: 0,
    backgroundColor: "transparent",
    transform: [{ skewX: "-8deg" }],
  },
  dash: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 14,
  },
  statsButton: {
    alignSelf: "flex-start",
    marginTop: -2,
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
  },
  statsLabel: {
    color: "#00F5FF",
    fontSize: 11,
    letterSpacing: 1.2,
    fontFamily: "Oxanium_600SemiBold",
  },
  scorerRow: {
    marginTop: 2,
  },
  outRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: -4,
  },
  outCell: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  outLabel: {
    color: OUT_HOT,
    fontSize: 10,
    letterSpacing: 1.2,
    fontFamily: "Oxanium_700Bold",
  },
  tie: {
    color: "#F87171",
    fontSize: 11,
    letterSpacing: 0.6,
    textAlign: "center",
  },
});
