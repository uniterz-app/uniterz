/**
 * NBA Cup グループ — 順位表 / 総当たりマトリクスを切替。
 * データ: `/api/nba/cup-standings`（Firestore スナップショット）。
 */
import { useMemo, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { getMobileTeamName } from "../../../../../../lib/team-name-split-mobile";
import {
  getTeamJerseyPrimaryColor,
  getTeamRosterMarkColor,
} from "../../../../../../lib/team-colors";
import { TEAM_SHORT } from "../../../../../../lib/team-short";
import {
  formatStandingsWl,
  formatStandingsWinPct,
} from "../../../../../../lib/nba/nbaConferenceStandings";
import {
  formatCupDiff,
  formatCupGb,
} from "../../../../../../lib/nba/cupStandings/buildNbaCupStandingsFromGames";
import {
  resolveCupAdvanceMarks,
  type CupAdvanceMark,
} from "../../../../../../lib/nba/cupStandings/cupAdvanceMarks";
import { useNbaCupStandings } from "../../../../../../lib/nba/cupStandings/useNbaCupStandings";
import {
  EMPTY_CUP_MATRIX,
  type NbaCupGroupBoard,
  type NbaCupGroupMatrix,
  type NbaCupMatrixCell,
  type NbaCupStandingsRow,
} from "../../../../../../lib/nba/cupStandings/nbaCupStandingsTypes";
import { notifyBackEdgeScroll } from "../../profile/backEdgeScrollNative";
import { nbaDailyStatsUpdateFootnote } from "../../../../../../lib/nba/nbaStatsUpdateSchedule";
import { getUniterzApiBaseUrl } from "../submitPredictionApi";
import { nbaLeagueStatsChrome } from "../stats/nbaStatsUiCopy";
import { HubSubTabs } from "../leagueHub/leagueHubUiNative";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";
import { METRIC_FONT, RANK_DISPLAY_FONT } from "../../rankings/rankingsUiTheme";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import {
  StandingsMetricColNative,
  StandingsSectionHeadNative,
  standingsTeamWash,
} from "./nbaStandingsTableSharedNative";

type CupGroupsView = "table" | "matrix";

const GROUPS_VIEW_TABS = [
  { id: "table" as const, label: "TABLE" },
  { id: "matrix" as const, label: "MATRIX" },
] as const;

/** 勝ち = 緑 / 負け = 赤（シアンと混ざらないようはっきり分ける） */
const MARK_WIN = "#4ADE80";
const MARK_LOSS = "#FB7185";
const DATE_WIN = "rgba(74,222,128,0.72)";
const DATE_LOSS = "rgba(251,113,133,0.72)";
const CELL_WIN_BG = "rgba(34,197,94,0.16)";
const CELL_LOSS_BG = "rgba(244,63,94,0.16)";

type Props = {
  language: string;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
};

const CORNER_W = 92;
const CELL_H = 52;

/** 名前は固定、指標列は flex で残り幅を等分（右の空きを消す） */
const COL = {
  rank: 22,
  team: 100,
} as const;
const TABLE_PAD_X = 6;

function nick(name: string): string {
  return getMobileTeamName("nba", name).toUpperCase();
}

function nickRow(row: NbaCupStandingsRow): string {
  return nick(row.teamName);
}

function rankColor(rank: number): string {
  if (rank === 1) return "rgba(110,231,183,0.95)";
  if (rank === 2) return "rgba(252,211,77,0.92)";
  return "rgba(252,165,165,0.75)";
}

function shortLabel(teamId: string, teamName: string): string {
  const fromMap = TEAM_SHORT[teamId];
  if (fromMap) return fromMap.toUpperCase();
  const n = nick(teamName);
  return n.length <= 6 ? n : n.slice(0, 5);
}

function scoreLabel(cell: NbaCupMatrixCell): string | null {
  if (cell.kind !== "final") return null;
  if (cell.pts == null || cell.oppPts == null) return null;
  return `${cell.pts}-${cell.oppPts}`;
}

function CupMatrixTable({
  matrix,
  rows,
  onSelectTeam,
  onSelectGame,
}: {
  matrix: NbaCupGroupMatrix;
  rows: NbaCupStandingsRow[];
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
}) {
  const teams =
    matrix.teams.length > 0
      ? matrix.teams
      : rows.map((r) => ({ teamId: r.teamId, teamName: r.teamName }));
  const n = teams.length;
  if (n === 0) {
    return (
      <View style={styles.emptyRow}>
        <Text style={styles.emptyText}>—</Text>
      </View>
    );
  }

  const wlById = new Map(rows.map((r) => [r.teamId, r] as const));
  const cells =
    matrix.cells.length === n
      ? matrix.cells
      : Array.from({ length: n }, (_, i) =>
          Array.from({ length: n }, (_, j) =>
            i === j
              ? ({
                  kind: "self",
                  result: null,
                  pts: null,
                  oppPts: null,
                  dateLabel: null,
                  gameId: null,
                  opponentId: null,
                } as NbaCupMatrixCell)
              : ({
                  kind: "empty",
                  result: null,
                  pts: null,
                  oppPts: null,
                  dateLabel: null,
                  gameId: null,
                  opponentId: teams[j]?.teamId ?? null,
                } as NbaCupMatrixCell)
          )
        );

  return (
    <View style={styles.matrixWrap}>
      <View style={styles.matrix}>
        <View style={styles.matrixHead}>
          <View style={[styles.corner, { width: CORNER_W }]} />
          {teams.map((t) => {
            const labelColor = getTeamRosterMarkColor("nba", t.teamId);
            return (
              <Pressable
                key={`h-${t.teamId}`}
                onPress={() => onSelectTeam?.(t.teamId)}
                disabled={!onSelectTeam}
                style={styles.colHead}
              >
                <Text
                  style={[styles.colHeadText, { color: labelColor }]}
                  numberOfLines={1}
                >
                  {shortLabel(t.teamId, t.teamName)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {teams.map((rowTeam, i) => {
          const wl = wlById.get(rowTeam.teamId);
          const primary = getTeamJerseyPrimaryColor("nba", rowTeam.teamId);
          const labelColor = getTeamRosterMarkColor("nba", rowTeam.teamId);
          return (
            <View key={`r-${rowTeam.teamId}`} style={styles.matrixRow}>
              <Pressable
                onPress={() => onSelectTeam?.(rowTeam.teamId)}
                disabled={!onSelectTeam}
                style={[styles.rowHead, { width: CORNER_W, height: CELL_H }]}
              >
                <LinearGradient
                  colors={[
                    standingsTeamWash(primary, 0.28),
                    standingsTeamWash(primary, 0.1),
                    "rgba(0,0,0,0)",
                  ]}
                  locations={[0, 0.55, 1]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  pointerEvents="none"
                  style={StyleSheet.absoluteFillObject}
                />
                <View
                  style={[styles.rowAccent, { backgroundColor: primary }]}
                  pointerEvents="none"
                />
                <Text
                  style={[styles.rowHeadName, { color: labelColor }]}
                  numberOfLines={1}
                >
                  {nick(rowTeam.teamName)}
                </Text>
                {wl ? (
                  <Text style={styles.rowHeadWl}>
                    {formatStandingsWl({
                      wins: wl.wins,
                      losses: wl.losses,
                    })}
                  </Text>
                ) : null}
              </Pressable>
              {(cells[i] ?? []).map((cell, j) => {
                const score = scoreLabel(cell);
                const isSelf = cell.kind === "self";
                const win = cell.result === "W";
                const loss = cell.result === "L";
                const scheduled = cell.kind === "scheduled";
                const gameId =
                  typeof cell.gameId === "string" ? cell.gameId.trim() : "";
                const canOpen = Boolean(gameId && onSelectGame && !isSelf);
                const body = !isSelf ? (
                  <>
                    {cell.dateLabel ? (
                      <Text
                        style={[
                          styles.date,
                          win ? styles.dateWin : null,
                          loss ? styles.dateLoss : null,
                          scheduled ? styles.dateSched : null,
                        ]}
                      >
                        {cell.dateLabel}
                      </Text>
                    ) : scheduled ? (
                      <Text style={styles.dateSched}>·</Text>
                    ) : null}
                    {score ? (
                      <Text
                        style={[
                          styles.score,
                          win ? styles.scoreWin : null,
                          loss ? styles.scoreLoss : null,
                        ]}
                        numberOfLines={1}
                      >
                        {score}
                      </Text>
                    ) : null}
                  </>
                ) : null;
                const cellStyle = [
                  styles.cell,
                  { height: CELL_H },
                  isSelf ? styles.cellSelf : null,
                  win ? styles.cellWin : null,
                  loss ? styles.cellLoss : null,
                ];
                if (canOpen) {
                  return (
                    <Pressable
                      key={`c-${i}-${j}`}
                      onPress={() => onSelectGame?.(gameId)}
                      accessibilityRole="button"
                      accessibilityLabel={`Game ${cell.dateLabel ?? gameId}`}
                      style={({ pressed }) => [
                        ...cellStyle,
                        pressed ? styles.cellPressed : null,
                      ]}
                    >
                      {body}
                    </Pressable>
                  );
                }
                return (
                  <View key={`c-${i}-${j}`} style={cellStyle}>
                    {body}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function AdvanceMarkBadge({ mark }: { mark: CupAdvanceMark }) {
  const wild = mark === "wildcard";
  return (
    <View
      style={[styles.advanceBadge, wild ? styles.advanceBadgeWc : null]}
      accessibilityLabel={wild ? "Wild card" : "Group winner"}
    >
      <Text
        style={[styles.advanceBadgeText, wild ? styles.advanceBadgeTextWc : null]}
      >
        {wild ? "y" : "x"}
      </Text>
    </View>
  );
}

function CupGroupTable({
  rows,
  chrome,
  advanceMarks,
  onSelectTeam,
}: {
  rows: NbaCupStandingsRow[];
  chrome: ReturnType<typeof nbaLeagueStatsChrome>;
  advanceMarks: Readonly<Record<string, CupAdvanceMark>>;
  onSelectTeam?: (teamId: string) => void;
}) {
  return (
    <View style={styles.table}>
      <View style={styles.head}>
        <Text style={[styles.th, styles.colRank]}>#</Text>
        <Text style={[styles.th, styles.colTeam]} numberOfLines={1}>
          {chrome.teamCol}
        </Text>
        <StandingsMetricColNative flex={1}>
          <Text style={[styles.th, styles.thMetric]}>
            {chrome.standingsWl}
          </Text>
        </StandingsMetricColNative>
        <StandingsMetricColNative flex={1}>
          <Text style={[styles.th, styles.thPct]}>W%</Text>
        </StandingsMetricColNative>
        <StandingsMetricColNative flex={1}>
          <Text style={[styles.th, styles.thMetric]}>DIFF</Text>
        </StandingsMetricColNative>
        <StandingsMetricColNative flex={1}>
          <Text style={[styles.th, styles.thMetric]}>GB</Text>
        </StandingsMetricColNative>
      </View>
      {rows.length === 0 ? (
        <View style={styles.emptyRow}>
          <Text style={styles.emptyText}>—</Text>
        </View>
      ) : (
        rows.map((row) => {
          const primary = getTeamJerseyPrimaryColor("nba", row.teamId);
          const mark = advanceMarks[row.teamId];
          return (
            <Pressable
              key={row.teamId}
              onPress={() => onSelectTeam?.(row.teamId)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                pressed ? styles.rowPressed : null,
              ]}
            >
              {({ pressed }) => (
                <>
                  <LinearGradient
                    colors={[
                      standingsTeamWash(primary, 0.18),
                      standingsTeamWash(primary, 0.08),
                      "rgba(0,0,0,0)",
                    ]}
                    locations={[0, 0.36, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    pointerEvents="none"
                    style={StyleSheet.absoluteFillObject}
                  />
                  {pressed ? (
                    <View
                      pointerEvents="none"
                      style={styles.rowPressedWash}
                    />
                  ) : null}
                  <Text
                    style={[styles.tdRank, { color: rankColor(row.rank) }]}
                  >
                    {row.rank}
                  </Text>
                  <View style={styles.teamCell}>
                    <Text style={styles.tdTeam} numberOfLines={1}>
                      {nickRow(row)}
                    </Text>
                    {mark ? <AdvanceMarkBadge mark={mark} /> : null}
                  </View>
                  <StandingsMetricColNative flex={1}>
                    <Text style={styles.tdWl}>
                      {formatStandingsWl({
                        wins: row.wins,
                        losses: row.losses,
                      })}
                    </Text>
                  </StandingsMetricColNative>
                  <StandingsMetricColNative flex={1}>
                    <Text style={styles.tdPct}>
                      {formatStandingsWinPct(row.winPct)}
                    </Text>
                  </StandingsMetricColNative>
                  <StandingsMetricColNative flex={1}>
                    <Text
                      style={[
                        styles.tdDiff,
                        row.diff > 0
                          ? styles.tdDiffPos
                          : row.diff < 0
                            ? styles.tdDiffNeg
                            : null,
                      ]}
                    >
                      {formatCupDiff(row.diff)}
                    </Text>
                  </StandingsMetricColNative>
                  <StandingsMetricColNative flex={1}>
                    <Text style={styles.tdSplit}>{formatCupGb(row.gb)}</Text>
                  </StandingsMetricColNative>
                </>
              )}
            </Pressable>
          );
        })
      )}
    </View>
  );
}

function GroupSection({
  group,
  view,
  chrome,
  advanceMarks,
  onSelectTeam,
  onSelectGame,
}: {
  group: NbaCupGroupBoard;
  view: CupGroupsView;
  chrome: ReturnType<typeof nbaLeagueStatsChrome>;
  advanceMarks: Readonly<Record<string, CupAdvanceMark>>;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
}) {
  const matrix = group.matrix ?? EMPTY_CUP_MATRIX;
  return (
    <View>
      <StandingsSectionHeadNative label={group.label} />
      {view === "table" ? (
        <CupGroupTable
          rows={group.rows}
          chrome={chrome}
          advanceMarks={advanceMarks}
          onSelectTeam={onSelectTeam}
        />
      ) : (
        <CupMatrixTable
          matrix={matrix}
          rows={group.rows}
          onSelectTeam={onSelectTeam}
          onSelectGame={onSelectGame}
        />
      )}
    </View>
  );
}

export default function NbaCupStandingsPanelNative({
  language,
  onSelectTeam,
  onSelectGame,
}: Props) {
  const chrome = nbaLeagueStatsChrome(language);
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { board, loading, error } = useNbaCupStandings({
    apiBaseUrl: getUniterzApiBaseUrl(),
  });
  const [view, setView] = useState<CupGroupsView>("table");
  const updateFootnote = nbaDailyStatsUpdateFootnote(chrome.lang);
  const hasRows = board.groups.some((g) => g.rows.length > 0);
  const advanceMarks = useMemo(() => resolveCupAdvanceMarks(board), [board]);
  const showAdvanceLegend = Object.keys(advanceMarks).length > 0;
  /** 空のグループ見出しだけ先に出すと「遅れ」に見えるので、初回はスピナーだけ */
  const showShell = loading && !hasRows;

  return (
    <View style={styles.root} accessibilityLabel="NBA Cup groups">
      {showShell ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator color={CYBER_TAB_CYAN} />
        </View>
      ) : (
        <>
          <View style={styles.top}>
            <HubSubTabs
              items={GROUPS_VIEW_TABS}
              value={view}
              onChange={setView}
            />
            {updateFootnote ? (
              <Text style={styles.asOf}>{updateFootnote}</Text>
            ) : null}
            {showAdvanceLegend ? (
              <Text style={styles.advanceLegend}>
                {language === "ja"
                  ? "x = グループ1位 · y = ワイルドカード"
                  : "x = group winner · y = wild card"}
              </Text>
            ) : null}
            {error && !hasRows ? (
              <Text style={styles.errorNote}>
                {language === "ja"
                  ? "グループデータを取得できません（API 未公開の可能性）"
                  : "Could not load cup groups (API may be undeployed)"}
              </Text>
            ) : null}
          </View>
          <ScrollView
            style={styles.tableScroll}
            contentContainerStyle={{ paddingBottom: bottomContentReserveY }}
            showsVerticalScrollIndicator={false}
            onScroll={notifyBackEdgeScroll}
            scrollEventThrottle={16}
          >
            {board.groups.map((group, sectionIndex) => (
              <View
                key={group.id}
                style={sectionIndex > 0 ? styles.sectionSpaced : undefined}
              >
                <GroupSection
                  group={group}
                  view={view}
                  chrome={chrome}
                  advanceMarks={advanceMarks}
                  onSelectTeam={onSelectTeam}
                  onSelectGame={onSelectGame}
                />
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 180,
  },
  top: {
    paddingTop: 2,
    marginBottom: 8,
    gap: 6,
  },
  asOf: {
    fontFamily: METRIC_FONT,
    color: "rgba(0,245,255,0.45)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    textAlign: "right",
    paddingHorizontal: 12,
  },
  advanceLegend: {
    fontFamily: METRIC_FONT,
    color: "rgba(232,197,71,0.7)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.3,
    paddingHorizontal: 12,
    textAlign: "right",
  },
  errorNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(252,165,165,0.9)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textAlign: "right",
    paddingHorizontal: 12,
  },
  tableScroll: { flex: 1 },
  sectionSpaced: { marginTop: 20 },
  table: {
    alignSelf: "stretch",
    overflow: "hidden",
    borderRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,245,255,0.12)",
    backgroundColor: "rgba(4,16,24,0.35)",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: TABLE_PAD_X,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,245,255,0.12)",
    backgroundColor: "rgba(0,245,255,0.06)",
  },
  th: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.5)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  colRank: { width: COL.rank },
  colTeam: { width: COL.team, paddingRight: 2 },
  thMetric: {
    width: "100%",
    textAlign: "center",
    transform: [{ skewX: "-6deg" }],
  },
  thPct: {
    width: "100%",
    textAlign: "center",
    color: CYBER_TAB_CYAN,
    transform: [{ skewX: "-6deg" }],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: TABLE_PAD_X,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,245,255,0.08)",
    overflow: "hidden",
  },
  rowPressed: { transform: [{ scale: 0.99 }] },
  rowPressedWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,245,255,0.16)",
  },
  tdRank: {
    width: COL.rank,
    fontFamily: RANK_DISPLAY_FONT,
    fontSize: 16,
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-10deg" }],
  },
  teamCell: {
    width: COL.team,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingRight: 2,
  },
  tdTeam: {
    flex: 1,
    minWidth: 0,
    fontFamily: "Oxanium_600SemiBold",
    fontWeight: "600",
    color: "rgba(255,255,255,0.94)",
    fontSize: 13,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    includeFontPadding: false,
    transform: [{ skewX: "-6deg" }],
  },
  advanceBadge: {
    flexShrink: 0,
    minWidth: 14,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(110,231,183,0.65)",
    backgroundColor: "rgba(110,231,183,0.14)",
  },
  advanceBadgeWc: {
    borderColor: "rgba(232,197,71,0.7)",
    backgroundColor: "rgba(232,197,71,0.16)",
  },
  advanceBadgeText: {
    fontFamily: METRIC_FONT,
    color: "rgba(110,231,183,0.95)",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  advanceBadgeTextWc: {
    color: "rgba(232,197,71,0.95)",
  },
  tdWl: {
    width: "100%",
    textAlign: "center",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdPct: {
    width: "100%",
    textAlign: "center",
    fontFamily: METRIC_FONT,
    color: CYBER_TAB_CYAN,
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdDiff: {
    width: "100%",
    textAlign: "center",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  tdDiffPos: { color: "rgba(110,231,183,0.95)" },
  tdDiffNeg: { color: "rgba(252,165,165,0.9)" },
  tdSplit: {
    width: "100%",
    textAlign: "center",
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    transform: [{ skewX: "-6deg" }],
  },
  matrixWrap: {
    paddingHorizontal: 8,
  },
  matrix: {
    alignSelf: "stretch",
    overflow: "hidden",
    borderRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,245,255,0.14)",
    backgroundColor: "rgba(4,16,24,0.35)",
  },
  matrixHead: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,245,255,0.12)",
    backgroundColor: "rgba(0,245,255,0.06)",
  },
  corner: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: "rgba(0,245,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  colHead: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 5,
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: "rgba(0,245,255,0.08)",
  },
  colHeadText: {
    fontFamily: METRIC_FONT,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  matrixRow: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,245,255,0.08)",
  },
  rowHead: {
    paddingHorizontal: 6,
    paddingLeft: 8,
    justifyContent: "center",
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: "rgba(0,245,255,0.1)",
    backgroundColor: "rgba(0,0,0,0.18)",
    overflow: "hidden",
  },
  rowAccent: {
    position: "absolute",
    left: 0,
    top: 4,
    bottom: 4,
    width: 3,
    borderRadius: 1,
  },
  rowHeadName: {
    fontFamily: "Oxanium_700Bold",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  rowHeadWl: {
    marginTop: 1,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.82)",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: "rgba(0,245,255,0.08)",
    paddingVertical: 6,
    gap: 3,
  },
  cellSelf: {
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  cellWin: {
    backgroundColor: CELL_WIN_BG,
  },
  cellLoss: {
    backgroundColor: CELL_LOSS_BG,
  },
  cellPressed: {
    opacity: 0.72,
  },
  date: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.45)",
    fontSize: 8,
    lineHeight: 10,
    fontWeight: "700",
    letterSpacing: 0.2,
    fontVariant: ["tabular-nums"],
  },
  dateWin: { color: DATE_WIN },
  dateLoss: { color: DATE_LOSS },
  dateSched: {
    color: "rgba(186,230,253,0.78)",
    fontSize: 9,
    lineHeight: 11,
  },
  score: {
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.78)",
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "900",
    letterSpacing: 0.15,
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  scoreWin: { color: MARK_WIN },
  scoreLoss: { color: MARK_LOSS },
  emptyRow: {
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: RANK_DISPLAY_FONT,
    color: "rgba(255,255,255,0.28)",
    fontSize: 16,
    letterSpacing: 2,
  },
});
