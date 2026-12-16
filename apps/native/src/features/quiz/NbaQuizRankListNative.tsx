/**
 * クイズ連勝ランキングリスト（LEAGUE / TEAM）。
 * TEAM は「選択中チーム + 折りたたみピッカー」でリスト領域を確保する。
 */
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useReducedMotion } from "react-native-reanimated";
import TeamAbbrBadgeNative from "../games/TeamAbbrBadgeNative";
import {
  MATCH_CARD_DISPLAY_FONT,
  MATCH_CARD_TEAM_NAME_FONT,
} from "../games/matchCardTypography";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "../rankings/CyberSlantedTabNative";
import { CyberRankingListRowNative } from "../rankings/CyberRankingListRowNative";
import { METRIC_FONT } from "../rankings/rankingsUiTheme";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import { fetchNbaQuizStreakBoard } from "../../../../../lib/nba/quiz/fetchNbaQuizStreakBoard";
import type {
  NbaQuizStreakBoard,
  NbaQuizStreakScope,
} from "../../../../../lib/nba/quiz/nbaQuizStreakTypes";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "../../../../../lib/nba/nbaConferenceTeams";
import { getNbaTeamNicknameById } from "../../../../../lib/nba-team-names";
import {
  NBA_QUIZ_TEAM_DIVISION_ENABLED,
  nbaQuizTeamAbbr,
} from "../../../../../lib/nba/quiz/nbaQuizTeamScope";
import { rankingRowProSkinVariant } from "../../../../../lib/rankings/rankingRowProSkinVariant";
import { formatSquadRequestRelativeTime } from "../../../../../lib/squads/squadBattleUiCopy";

const ACCENT = "#00F5FF";
const LIME = "#C8FF3D";

type Props = {
  initialScope?: NbaQuizStreakScope;
  initialTeamId?: string | null;
  myUid?: string | null;
  onClose: () => void;
};

export default function NbaQuizRankListNative({
  initialScope = "league",
  initialTeamId = null,
  myUid = null,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion() ?? false;
  const apiBaseUrl = getUniterzApiBaseUrl();
  const [scope, setScope] = useState<NbaQuizStreakScope>(() =>
    NBA_QUIZ_TEAM_DIVISION_ENABLED ? initialScope : "league"
  );
  const [teamId, setTeamId] = useState<string | null>(
    NBA_QUIZ_TEAM_DIVISION_ENABLED ? initialTeamId : null
  );
  const [teamPickerOpen, setTeamPickerOpen] = useState(
    NBA_QUIZ_TEAM_DIVISION_ENABLED &&
      initialScope === "team" &&
      !initialTeamId
  );
  const [board, setBoard] = useState<NbaQuizStreakBoard | null>(null);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (scope === "team" && !teamId) {
      setBoard({ scope: "team", teamId: null, rows: [], updatedAtMs: 0 });
      setAvailable(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    const next = await fetchNbaQuizStreakBoard({
      apiBaseUrl,
      scope,
      teamId: scope === "team" ? teamId : null,
    });
    setBoard(next.board);
    setAvailable(next.available);
    setLoading(false);
  }, [apiBaseUrl, scope, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  const pickTeam = useCallback((id: string) => {
    setTeamId(id);
    setTeamPickerOpen(false);
  }, []);

  const rows = board?.rows ?? [];
  const teamNick =
    teamId != null
      ? getNbaTeamNicknameById(teamId) || nbaQuizTeamAbbr(teamId)
      : "";

  return (
    <View
      style={[
        styles.root,
        { paddingTop: Math.max(insets.top, 8), paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
          <MaterialCommunityIcons name="close" size={22} color={ACCENT} />
        </Pressable>
        <Text style={styles.title}>RANKING</Text>
        <View style={styles.closeBtn} />
      </View>

      {NBA_QUIZ_TEAM_DIVISION_ENABLED ? (
        <View style={styles.tabs}>
          <CyberSlantedTabBarNative fill>
            <CyberSlantedTabNative
              label="LEAGUE"
              active={scope === "league"}
              onPress={() => {
                setScope("league");
                setTeamPickerOpen(false);
              }}
            />
            <CyberSlantedTabNative
              label="TEAM"
              active={scope === "team"}
              onPress={() => {
                setScope("team");
                if (!teamId) {
                  setTeamId(NBA_EAST_TEAM_IDS[0] ?? null);
                  setTeamPickerOpen(true);
                }
              }}
            />
          </CyberSlantedTabBarNative>
        </View>
      ) : null}

      {NBA_QUIZ_TEAM_DIVISION_ENABLED && scope === "team" ? (
        <View style={styles.teamBlock}>
          <Pressable
            onPress={() => setTeamPickerOpen((v) => !v)}
            style={({ pressed }) => [
              styles.teamSelected,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.teamSelectedInner}>
              {teamId ? (
                <TeamAbbrBadgeNative teamId={teamId} size="sm" />
              ) : null}
              <View style={styles.teamSelectedCopy}>
                <Text style={styles.teamSelectedEyebrow}>TEAM DIVISION</Text>
                <Text style={styles.teamSelectedName} numberOfLines={1}>
                  {teamNick || "チームを選ぶ"}
                </Text>
              </View>
              <Text style={styles.teamSelectedAction}>
                {teamPickerOpen ? "閉じる" : "変更"}
              </Text>
            </View>
          </Pressable>

          {teamPickerOpen ? (
            <ScrollView
              style={styles.pickerPanel}
              contentContainerStyle={styles.pickerPanelContent}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {(
                [
                  { label: "EAST", ids: NBA_EAST_TEAM_IDS },
                  { label: "WEST", ids: NBA_WEST_TEAM_IDS },
                ] as const
              ).map((conf) => (
                <View key={conf.label} style={styles.pickerConf}>
                  <Text style={styles.pickerConfLabel}>{conf.label}</Text>
                  <View style={styles.pickerGrid}>
                    {conf.ids.map((id) => {
                      const on = id === teamId;
                      return (
                        <Pressable
                          key={id}
                          onPress={() => pickTeam(id)}
                          style={[
                            styles.pickerChip,
                            on ? styles.pickerChipOn : null,
                          ]}
                        >
                          <TeamAbbrBadgeNative teamId={id} size="sm" />
                          <Text
                            style={[
                              styles.pickerChipText,
                              on ? styles.pickerChipTextOn : null,
                            ]}
                            numberOfLines={1}
                          >
                            {nbaQuizTeamAbbr(id)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : (
        <View style={styles.subRow}>
          <Text style={styles.sub}>リーグ部門 · ベスト連勝 · TOP 50</Text>
          <Text style={styles.subHint}>STREAK</Text>
        </View>
      )}

      {scope === "team" && !teamPickerOpen ? (
        <View style={styles.subRow}>
          <Text style={styles.sub}>{teamNick} 部門 · TOP 30</Text>
          <Text style={styles.subHint}>STREAK</Text>
        </View>
      ) : null}

      <View style={styles.body}>
        {scope === "team" && teamPickerOpen ? (
          <Text style={styles.pickerHint}>チームを選ぶとランキングを表示</Text>
        ) : loading ? (
          <ActivityIndicator color={ACCENT} style={{ marginTop: 24 }} />
        ) : !available ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons
              name="cloud-off-outline"
              size={28}
              color="rgba(255,45,120,0.55)"
            />
            <Text style={styles.empty}>ランキング API が未公開</Text>
            <Text style={styles.emptyHint}>
              本番に /api/nba/quiz-streak をデプロイすると載る
            </Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons
              name="trophy-outline"
              size={28}
              color="rgba(245,197,66,0.35)"
            />
            <Text style={styles.empty}>まだランキングがありません</Text>
            <Text style={styles.emptyHint}>連勝を伸ばすとここに載る</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
          >
            {rows.map((row, i) => {
              const rank = i + 1;
              const mine = Boolean(myUid && row.uid === myUid);
              const plan = row.plan === "pro" ? "pro" : "free";
              const proSkinVariant = rankingRowProSkinVariant(
                plan,
                row.planProBgVariant
              );
              const timeLabel =
                row.updatedAtMs > 0
                  ? formatSquadRequestRelativeTime(row.updatedAtMs, "ja")
                  : null;
              return (
                <View key={row.uid} style={mine ? styles.meRow : null}>
                  <CyberRankingListRowNative
                    rank={rank}
                    displayName={
                      mine
                        ? `${row.displayName || row.handle || "Unknown"} · YOU`
                        : row.displayName || row.handle || "Unknown"
                    }
                    photoURL={row.photoURL}
                    countryCode={row.countryCode}
                    metric="streak"
                    counted={row.bestStreak}
                    language="ja"
                    isPro={plan === "pro"}
                    proSkinVariant={proSkinVariant}
                    proSkinIntensity="subtle"
                    hideListMeta
                    listMetaAboveName
                    metaLine={timeLabel}
                    frameFallback
                    animateCrown={rank === 1}
                    pageKey={`quiz-streak:${scope}:${teamId ?? "league"}`}
                    reduceMotion={reduceMotion}
                    metricTagOverride="STREAK"
                  />
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#050508",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: MATCH_CARD_DISPLAY_FONT,
    color: "#fff",
    fontSize: 22,
    letterSpacing: 2,
  },
  tabs: {
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  teamBlock: {
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 8,
  },
  teamSelected: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
    backgroundColor: "rgba(0,245,255,0.08)",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  teamSelectedInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  teamSelectedCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  teamSelectedEyebrow: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.7)",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  teamSelectedName: {
    fontFamily: MATCH_CARD_TEAM_NAME_FONT,
    color: "#fff",
    fontSize: 16,
  },
  teamSelectedAction: {
    fontFamily: METRIC_FONT,
    color: ACCENT,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  pressed: { opacity: 0.85 },
  pickerPanel: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.03)",
    maxHeight: 260,
  },
  pickerPanelContent: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 12,
  },
  pickerConf: { gap: 6 },
  pickerConfLabel: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.65)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  pickerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pickerChip: {
    width: "31%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.04)",
    paddingVertical: 8,
    paddingHorizontal: 8,
    minWidth: 96,
  },
  pickerChipOn: {
    borderColor: ACCENT,
    backgroundColor: "rgba(0,245,255,0.14)",
  },
  pickerChipText: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.75)",
    fontSize: 11,
    fontWeight: "700",
    flexShrink: 1,
  },
  pickerChipTextOn: { color: ACCENT },
  pickerHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.4)",
    textAlign: "center",
    marginTop: 28,
    fontSize: 12,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  sub: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    flex: 1,
  },
  subHint: {
    fontFamily: METRIC_FONT,
    color: LIME,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  emptyWrap: {
    alignItems: "center",
    marginTop: 48,
    gap: 8,
    paddingHorizontal: 24,
  },
  empty: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
  },
  emptyHint: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.35)",
    textAlign: "center",
    fontSize: 11,
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 8, paddingBottom: 40, gap: 0 },
  meRow: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.75)",
    backgroundColor: "rgba(0,245,255,0.07)",
  },
});
