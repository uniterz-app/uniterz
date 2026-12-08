/**
 * トレードマシン縦ボード — 年俸・受け取る一覧・TRADE 導線。
 * 出す側の選手は TRADE ページで選ぶ（ボードには載せない）。
 */
import { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { nativeBlurViewExtraProps } from "../../../../ui/nativeBlurProps";
import {
  TRADE_MACHINE_CAP_HELP,
  TRADE_MACHINE_YEAR_LABELS,
  getTradeMachineTeamMock,
  nearestCapLabel,
  tradeMachinePlayerBoardName,
  sumYearHitsForOutgoing,
  tradeMachineIncomingAssets,
  yearsRemainingLabel,
  type NbaTradeMachineCapLinesMock,
  type NbaTradeMachineOutgoingPick,
  type NbaTradeMachineOutgoingPlayer,
  type NbaTradeMachineSideTotals,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import { NBA_DIVISION_TEAM_IDS } from "../../../../../../../lib/nba/nbaTeamMapCoords";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import {
  tradeMachineFillRgba,
  tradeMachineGlowStyle,
  tradeMachineJersey,
  tradeMachineMark,
  tradeMachineRail,
  tradeMachineReadOnDark,
} from "./tradeMachineColors";
import { playerNameStyle } from "../../leagueHub/leagueHubUiNative";
import {
  TRADE_JA_FONT,
  TRADE_METRIC_FONT,
  tradeTeamNameFont,
} from "./tradeMachineFonts";
import { TradeMachineExplainSheetNative } from "./TradeMachineVerdictBarNative";

/** マーケットはディビジョン5チームで列を揃える */
const MARKET_EAST_ACCENT = "#00F5FF";
const MARKET_WEST_ACCENT = "#FF6BCB";

const MARKET_DIVISION_GROUPS = [
  {
    id: "east",
    label: "EAST",
    accent: MARKET_EAST_ACCENT,
    divisions: [
      { id: "atlantic" as const, label: "ATLANTIC" },
      { id: "central" as const, label: "CENTRAL" },
      { id: "southeast" as const, label: "SOUTHEAST" },
    ],
  },
  {
    id: "west",
    label: "WEST",
    accent: MARKET_WEST_ACCENT,
    divisions: [
      { id: "northwest" as const, label: "NORTHWEST" },
      { id: "pacific" as const, label: "PACIFIC" },
      { id: "southwest" as const, label: "SOUTHWEST" },
    ],
  },
];

type Props = {
  /** 空スロットは null */
  teamIds: readonly (string | null)[];
  outgoingByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPlayer[]>
  >;
  pickOutByTeam: Readonly<
    Record<string, readonly NbaTradeMachineOutgoingPick[]>
  >;
  sides: readonly NbaTradeMachineSideTotals[];
  cap: NbaTradeMachineCapLinesMock;
  yearsOpen: boolean;
  onToggleYears: () => void;
  onAddTeam: () => void;
  canAddTeam: boolean;
  onOpenTeamPicker: (slotIndex: number) => void;
  /** TRADE ページを開く */
  onOpenTrade: (teamId: string) => void;
  onClearTeam: (slotIndex: number) => void;
  /** 噂に出てくるチーム（空いている領域にグリッド配置） */
  marketTeamIds?: readonly string[];
  onPickMarketTeam?: (teamId: string) => void;
  /** true: 下の空きを埋めるように MARKET TEAMS を伸ばす */
  marketFillSpace?: boolean;
  /** offer = 例を見る / clear = 例を消す / hidden */
  exampleMode: "offer" | "clear" | "hidden";
  onExample: () => void;
};

function CapBar({
  postTotal,
  cap,
  accent,
}: {
  postTotal: number;
  cap: NbaTradeMachineCapLinesMock;
  accent: string;
}) {
  const max = cap.secondApron * 1.05;
  const pct = Math.min(100, Math.max(0, (postTotal / max) * 100));
  const markers = [
    { at: (cap.salaryCap / max) * 100, label: "CAP", key: "cap" as const },
    { at: (cap.taxLine / max) * 100, label: "TAX", key: "tax" as const },
    { at: (cap.firstApron / max) * 100, label: "1ST", key: "1st" as const },
    { at: (cap.secondApron / max) * 100, label: "2ND", key: "2nd" as const },
  ];
  const activeKey =
    postTotal >= cap.secondApron
      ? "2nd"
      : postTotal >= cap.firstApron
        ? "1st"
        : postTotal >= cap.taxLine
          ? "tax"
          : postTotal >= cap.salaryCap
            ? "cap"
            : null;

  return (
    <View style={styles.capRail}>
      <View style={styles.capTrack}>
        <View
          style={[
            styles.capFill,
            { width: `${pct}%`, backgroundColor: accent },
          ]}
        />
        {/* 現在位置は角のカーソル（丸つまみにしない） */}
        <View
          style={[
            styles.capCursor,
            {
              left: `${pct}%`,
              borderColor: accent,
              backgroundColor: accent,
            },
          ]}
        />
        {markers.map((m) => (
          <View
            key={m.key}
            style={[styles.capTick, { left: `${m.at}%` }]}
          />
        ))}
      </View>
      {/* サイトの円バッジ列ではなく、四角タグの凡例 */}
      <View style={styles.capMarksRow}>
        {markers.map((m) => {
          const on = activeKey === m.key;
          return (
            <View
              key={m.key}
              style={on ? tradeMachineGlowStyle(accent, "soft") : null}
            >
              <View
                style={[
                  styles.capMarkBox,
                  on
                    ? {
                        borderColor: accent,
                        backgroundColor: teamColorRgba(accent, 0.22),
                      }
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.capMarkText,
                    on ? { color: accent } : null,
                  ]}
                >
                  {m.label}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const MARKET_SELECT = "#00F5FF";

/**
 * MARKET 箱 — 黒板にしない。枠＋上リップ＋薄いぼかしだけ。
 */
function MarketTeamCell({
  teamId,
  selected,
  onPress,
}: {
  teamId: string;
  selected: boolean;
  onPress: () => void;
}) {
  const team = getTradeMachineTeamMock(teamId);
  const mark = tradeMachineMark(teamId);
  const rail = tradeMachineRail(teamId);
  if (!team) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      accessibilityLabel={team.abbr}
      style={[
        styles.mGlow,
        selected ? tradeMachineGlowStyle(MARKET_SELECT, "mid") : null,
      ]}
    >
      <View
        style={[
          styles.mCell,
          {
            borderColor: selected
              ? MARKET_SELECT
              : "rgba(255,255,255,0.1)",
          },
        ]}
      >
        {(Platform.OS === "ios" || Platform.OS === "android") && (
          <BlurView
            pointerEvents="none"
            style={StyleSheet.absoluteFillObject}
            tint="dark"
            intensity={Platform.OS === "ios" ? 22 : 16}
            {...nativeBlurViewExtraProps()}
          />
        )}
        <View style={[styles.mLip, { backgroundColor: rail }]} />
        <Text style={[styles.mAbbr, { color: mark }]} numberOfLines={1}>
          {team.abbr}
        </Text>
      </View>
    </Pressable>
  );
}

function TeamChip({
  teamId,
  onPress,
  onLongPress,
  selected,
  size = "sm",
}: {
  teamId: string;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  size?: "sm" | "lg";
}) {
  const team = getTradeMachineTeamMock(teamId);
  const paint = tradeMachineJersey(teamId);
  const mark = tradeMachineMark(teamId);
  const rail = tradeMachineRail(teamId);
  const large = size === "lg";
  if (!team) return null;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={450}
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      style={[
        styles.chipWrap,
        large ? styles.chipWrapLg : null,
        tradeMachineGlowStyle(rail, large ? "mid" : "soft"),
      ]}
    >
      <View
        style={[
          large ? styles.chipLg : styles.chip,
          {
            borderColor: selected
              ? mark
              : teamColorRgba(paint, 0.8),
            backgroundColor: tradeMachineFillRgba(teamId),
          },
        ]}
      >
        <View
          style={[
            large ? styles.chipRailLg : styles.chipRail,
            { backgroundColor: rail },
          ]}
        />
        <View style={large ? styles.chipLgBody : null}>
          <Text
            style={[
              large ? styles.chipTextLg : styles.chipText,
              { color: mark },
            ]}
          >
            {team.abbr}
          </Text>
          {large ? (
            <Text style={[styles.chipNickLg, { color: mark }]} numberOfLines={1}>
              {team.nickname}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export default function TradeMachineBoardNative({
  teamIds,
  outgoingByTeam,
  pickOutByTeam,
  sides,
  cap,
  yearsOpen,
  onToggleYears,
  onAddTeam,
  canAddTeam,
  onOpenTeamPicker,
  onOpenTrade,
  onClearTeam,
  marketTeamIds = [],
  onPickMarketTeam,
  marketFillSpace = false,
  exampleMode,
  onExample,
}: Props) {
  const [capHelpOpen, setCapHelpOpen] = useState(false);
  const filled = teamIds.filter((id): id is string => !!id);
  const sideById = new Map(sides.map((s) => [s.teamId, s]));
  const filledSet = new Set(filled);
  const marketSet = new Set(marketTeamIds.filter((id) => !!id));
  const marketDivisions = MARKET_DIVISION_GROUPS.map((group) => ({
    ...group,
    rows: group.divisions
      .map((division) => ({
        ...division,
        teamIds: NBA_DIVISION_TEAM_IDS[division.id].filter((id) =>
          marketSet.has(id)
        ),
      }))
      .filter((row) => row.teamIds.length > 0),
  })).filter((group) => group.rows.length > 0);
  /** 1チーム入ったら MARKET は畳んで台を正面に */
  const showMarketGrid = filled.length === 0 && marketDivisions.length > 0;

  return (
    <View style={[styles.root, marketFillSpace ? styles.rootFill : null]}>
      {exampleMode !== "hidden" ? (
        <Pressable
          onPress={onExample}
          accessibilityRole="button"
          style={styles.exampleBtn}
        >
          <Text style={styles.exampleText}>
            {exampleMode === "clear" ? "噂を消す" : "噂に戻す"}
          </Text>
        </Pressable>
      ) : null}

      {filled.length > 0 ? (
        <View style={styles.chipRow}>
          {filled.map((id) => (
            <TeamChip
              key={id}
              teamId={id}
              selected
              onPress={() => onOpenTrade(id)}
              onLongPress={() => onClearTeam(teamIds.indexOf(id))}
            />
          ))}
          {canAddTeam ? (
            <Pressable
              onPress={onAddTeam}
              accessibilityRole="button"
              accessibilityLabel={
                filled.length === 1 ? "相手チームを選ぶ" : "チームを追加"
              }
              style={styles.addChip}
            >
              <Text style={styles.addChipText}>
                {filled.length === 1 ? "＋ 相手" : "＋"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {teamIds.map((teamId, slotIndex) => {
        // 空スロットの「チームを選ぶ」は出さない（MARKET TEAMS / ＋ から入れる）
        if (!teamId) return null;
        const team = getTradeMachineTeamMock(teamId);
        const jersey = tradeMachineJersey(teamId);
        const accent = tradeMachineReadOnDark(jersey);
        const mark = tradeMachineMark(teamId);
        const rail = tradeMachineRail(teamId);
        const side = sideById.get(teamId);
        const incoming = tradeMachineIncomingAssets({
          teamId,
          teamIds: filled,
          outgoingByTeam,
          pickOutByTeam,
        });
        const near = nearestCapLabel({
          postTotal: side?.postTotal ?? 0,
          cap,
        });
        const nearAmount = formatSalaryUsd(Math.abs(near.space));
        if (!team || !side) return null;
        const outRows = outgoingByTeam[teamId] ?? [];
        const pickRows = pickOutByTeam[teamId] ?? [];
        const outAssets = [
          ...outRows
            .map((row) => {
              const pl = team.players.find((x) => x.playerId === row.playerId);
              if (!pl) return null;
              return {
                key: `p-${row.playerId}`,
                label: tradeMachinePlayerBoardName(pl),
                salary: pl.capHit,
              };
            })
            .filter((x): x is NonNullable<typeof x> => !!x),
          ...pickRows
            .map((row) => {
              const pk = team.draftPicks.find((x) => x.pickId === row.pickId);
              if (!pk) return null;
              return {
                key: `k-${row.pickId}`,
                label: pk.label,
                salary: 0,
              };
            })
            .filter((x): x is NonNullable<typeof x> => !!x),
        ].sort((a, b) => b.salary - a.salary);
        const outShown = outAssets.slice(0, 2);
        const outMore = outAssets.length - outShown.length;

        return (
          <View
            key={teamId}
            style={[
              styles.blockWrap,
              tradeMachineGlowStyle(rail, "soft"),
            ]}
          >
            <View
              style={[
                styles.block,
                { borderColor: teamColorRgba(accent, 0.55) },
              ]}
            >
            {(Platform.OS === "ios" || Platform.OS === "android") && (
              <BlurView
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
                tint="dark"
                intensity={Platform.OS === "ios" ? 38 : 28}
                {...nativeBlurViewExtraProps()}
              />
            )}
            <View
              style={[
                styles.blockHead,
                {
                  borderBottomColor: teamColorRgba(jersey, 0.55),
                  backgroundColor: tradeMachineFillRgba(teamId),
                },
              ]}
            >
              <View style={[styles.blockRail, { backgroundColor: rail }]} />
              <View style={styles.blockHeadRow}>
                <Text style={[styles.blockAbbr, { color: mark }]}>
                  {team.abbr}
                </Text>
                <Text style={styles.blockNick} numberOfLines={1}>
                  {team.nickname}
                </Text>
                <Pressable
                  onPress={() => onClearTeam(slotIndex)}
                  hitSlop={8}
                  accessibilityLabel={`${team.abbr} を外す`}
                >
                  <Text style={[styles.blockClear, { color: mark }]}>外す</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.flowRow}>
              {side.outgoing > 0 || side.incoming > 0 ? (
                <Text style={styles.flowLabel}>
                  出す{" "}
                  <Text style={[styles.flowAmt, { color: accent }]}>
                    {formatSalaryUsd(side.outgoing)}
                  </Text>
                  <Text style={styles.flowArrow}> → </Text>
                  受け取る{" "}
                  <Text style={[styles.flowAmt, { color: accent }]}>
                    {formatSalaryUsd(side.incoming)}
                  </Text>
                </Text>
              ) : null}
              <View style={styles.capNearRow}>
                <Text style={styles.capNear}>
                  {near.label}{" "}
                  <Text style={{ color: accent }}>{nearAmount}</Text>
                </Text>
                <Pressable
                  onPress={() => setCapHelpOpen(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="キャップとエプロンの説明"
                >
                  <Text style={styles.capHelp}>？</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.capPad}>
              <CapBar postTotal={side.postTotal} cap={cap} accent={accent} />
            </View>

            {/* 出すは軽量サマリー（詳細は TRADE）。受け取るは名前リスト */}
            {outAssets.length > 0 ||
            incoming.players.length > 0 ||
            incoming.picks.length > 0 ? (
              <View style={styles.outList}>
                {outAssets.length > 0 ? (
                  <Pressable
                    onPress={() => onOpenTrade(teamId)}
                    accessibilityRole="button"
                    accessibilityLabel="出す資産。TRADE を開く"
                    style={({ pressed }) => [
                      styles.outSummary,
                      { borderColor: teamColorRgba(accent, 0.4) },
                      pressed ? { opacity: 0.8 } : null,
                    ]}
                  >
                    <Text style={styles.sectionLabel}>出す</Text>
                    {outShown.map((a) => (
                      <View key={a.key} style={styles.outSummaryRow}>
                        <Text
                          style={[styles.outSummaryName, { color: accent }]}
                          numberOfLines={1}
                        >
                          {a.label}
                        </Text>
                        {a.salary > 0 ? (
                          <Text style={[styles.outSummarySal, { color: accent }]}>
                            {formatSalaryUsd(a.salary)}
                          </Text>
                        ) : (
                          <Text style={styles.outSummarySalMuted}>PICK</Text>
                        )}
                      </View>
                    ))}
                    {outMore > 0 ? (
                      <Text style={styles.outSummaryMore}>他 {outMore}</Text>
                    ) : null}
                    <Text style={styles.outSummaryMeta}>
                      {outAssets.length}件 · {formatSalaryUsd(side.outgoing)}
                    </Text>
                  </Pressable>
                ) : null}
                {incoming.players.length > 0 || incoming.picks.length > 0 ? (
                  <>
                    <Text
                      style={[
                        styles.sectionLabel,
                        outAssets.length > 0
                          ? styles.sectionIn
                          : null,
                      ]}
                    >
                      受け取る
                    </Text>
                    {incoming.players.map((row) => (
                      <View
                        key={`in-${row.fromTeamId}-${row.player.playerId}`}
                        style={[
                          styles.inRow,
                          { borderColor: teamColorRgba(accent, 0.35) },
                        ]}
                      >
                        <View style={styles.outMain}>
                          <Text style={styles.outName} numberOfLines={1}>
                            {tradeMachinePlayerBoardName(row.player)}
                          </Text>
                          <Text style={styles.outPos}>
                            {row.fromAbbr} · {row.player.position} ·{" "}
                            {yearsRemainingLabel(row.player.yearsRemaining)}
                          </Text>
                        </View>
                        <Text style={[styles.outSal, { color: accent }]}>
                          {formatSalaryUsd(row.player.capHit)}
                        </Text>
                      </View>
                    ))}
                    {incoming.picks.map((row) => (
                      <View
                        key={`in-pick-${row.fromTeamId}-${row.pick.pickId}`}
                        style={[
                          styles.inPickRow,
                          { borderColor: teamColorRgba(accent, 0.35) },
                        ]}
                      >
                        <Text style={[styles.pickLabel, { color: accent }]}>
                          {row.fromAbbr} · {row.pick.label}
                        </Text>
                      </View>
                    ))}
                  </>
                ) : null}
              </View>
            ) : null}

            <Pressable
              onPress={() => onOpenTrade(teamId)}
              accessibilityRole="button"
              accessibilityLabel="TRADE を開く"
              style={({ pressed }) => [
                styles.addPlayers,
                {
                  borderColor: teamColorRgba(accent, 0.55),
                  backgroundColor: teamColorRgba(accent, 0.08),
                },
                pressed ? { opacity: 0.75 } : null,
              ]}
            >
              <Text style={[styles.addPlayersText, { color: accent }]}>
                TRADE
              </Text>
              <Text
                style={[
                  styles.addPlayersChevron,
                  { color: teamColorRgba(accent, 0.7) },
                ]}
              >
                ›
              </Text>
            </Pressable>
            </View>
          </View>
        );
      })}

      {canAddTeam ? (
        <Pressable
          onPress={onAddTeam}
          accessibilityRole="button"
          accessibilityLabel={
            filled.length === 1 ? "相手チームを選ぶ" : "チームを追加"
          }
          style={({ pressed }) => [
            styles.partnerSlot,
            pressed ? { opacity: 0.75 } : null,
          ]}
        >
          <Text style={styles.partnerSlotText}>
            {filled.length === 1 ? "＋ 相手チームを選ぶ" : "＋ チームを追加"}
          </Text>
        </Pressable>
      ) : null}

      {filled.length >= 2 ? (
        <View style={styles.yearsCard}>
          <View pointerEvents="none" style={styles.yearsLip} />
          <Pressable
            onPress={onToggleYears}
            style={styles.yearsHead}
            accessibilityRole="button"
          >
            <Text style={styles.yearsTitle}>この先3年</Text>
            <Text style={styles.yearsToggle}>
              {yearsOpen ? "閉じる" : "開く"}
            </Text>
          </Pressable>
          {yearsOpen ? <View style={styles.yearsRule} /> : null}
          {yearsOpen
            ? TRADE_MACHINE_YEAR_LABELS.map((label, yi) => {
                const idx = yi as 0 | 1 | 2;
                return (
                  <View key={label} style={styles.yearRow}>
                    <Text style={styles.yearLabel}>{label}</Text>
                    <View style={styles.yearChips}>
                      {filled.map((tid) => {
                        const t = getTradeMachineTeamMock(tid);
                        const jersey = tradeMachineJersey(tid);
                        const accent = tradeMachineReadOnDark(jersey);
                        const sum = sumYearHitsForOutgoing({
                          teamId: tid,
                          playerIds: (outgoingByTeam[tid] ?? []).map(
                            (r) => r.playerId
                          ),
                          yearIndex: idx,
                        });
                        return (
                          <View
                            key={tid}
                            style={[
                              styles.yearChip,
                              { backgroundColor: teamColorRgba(jersey, 0.22) },
                            ]}
                          >
                            <View style={styles.yearChipTop} />
                            <View style={styles.yearChipBot} />
                            <Text style={[styles.yearAbbr, { color: accent }]}>
                              {t?.abbr ?? "—"}
                            </Text>
                            <Text style={styles.yearAmt}>
                              {formatSalaryUsd(sum)}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })
            : null}
          <View pointerEvents="none" style={styles.yearsFoot} />
        </View>
      ) : null}

      {showMarketGrid && onPickMarketTeam ? (
        <View
          style={[
            styles.marketBlock,
            marketFillSpace ? styles.marketBlockFill : null,
          ]}
        >
          <Text style={styles.marketTitle}>SELECT TEAM</Text>
          {marketDivisions.map((group) => (
            <View key={group.id} style={styles.marketConf}>
              <View style={styles.marketConfHead}>
                <View
                  style={[
                    styles.marketConfTick,
                    { backgroundColor: group.accent },
                  ]}
                />
                <Text style={[styles.marketConfLabel, { color: group.accent }]}>
                  {group.label}
                </Text>
                <View
                  style={[
                    styles.marketConfTick,
                    { backgroundColor: group.accent },
                  ]}
                />
              </View>
              <View style={styles.marketConfBody}>
                {group.rows.map((row) => (
                  <View key={row.id} style={styles.divBlock}>
                    <Text
                      style={[
                        styles.divLabel,
                        { color: teamColorRgba(group.accent, 0.9) },
                      ]}
                    >
                      {row.label}
                    </Text>
                    <View style={styles.divRow}>
                      {row.teamIds.map((id) => (
                        <MarketTeamCell
                          key={`mkt-${id}`}
                          teamId={id}
                          selected={filledSet.has(id)}
                          onPress={() => onPickMarketTeam(id)}
                        />
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <TradeMachineExplainSheetNative
        visible={capHelpOpen}
        title={TRADE_MACHINE_CAP_HELP.title}
        body={TRADE_MACHINE_CAP_HELP.body}
        accent="#00F5FF"
        onClose={() => setCapHelpOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  rootFill: { flexGrow: 1 },
  exampleBtn: {
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  exampleText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "#00F5FF",
    letterSpacing: 0.4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minHeight: 32,
  },
  marketBlock: {
    gap: 10,
    marginTop: 4,
    paddingTop: 4,
  },
  marketBlockFill: {
    flexGrow: 1,
    justifyContent: "flex-start",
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
  chipWrap: {},
  chipWrapLg: {
    width: "31%",
    flexGrow: 1,
    flexBasis: "30%",
    maxWidth: "48%",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    minHeight: 32,
    overflow: "hidden",
  },
  chipRail: {
    width: 6,
    alignSelf: "stretch",
  },
  chipText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipLg: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    minHeight: 78,
    width: "100%",
    overflow: "hidden",
  },
  chipRailLg: {
    width: 8,
    alignSelf: "stretch",
  },
  chipLgBody: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 3,
    justifyContent: "center",
  },
  chipTextLg: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 22,
    letterSpacing: 1.4,
  },
  chipNickLg: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.6,
    opacity: 0.72,
  },
  addChip: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.55)",
    minWidth: 32,
    height: 32,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  addChipText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.6,
    color: "#00F5FF",
  },
  chipHint: {
    fontSize: 13,
    color: "rgba(255,255,255,0.4)",
  },
  blockWrap: {},
  partnerSlot: {
    minHeight: 72,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(0,245,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    paddingHorizontal: 12,
    backgroundColor: "transparent",
  },
  partnerSlotText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    letterSpacing: 0.4,
    color: "rgba(0,245,255,0.9)",
  },
  block: {
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  blockHead: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: 1,
    overflow: "hidden",
  },
  blockRail: {
    width: 8,
  },
  blockHeadRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingRight: 12,
    paddingLeft: 10,
    paddingVertical: 9,
  },
  blockAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
    letterSpacing: 1.2,
  },
  blockNick: {
    ...tradeTeamNameFont,
    flex: 1,
    fontSize: 15,
    color: "rgba(255,255,255,0.88)",
  },
  blockClear: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
  },
  flowRow: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 4,
  },
  flowLabel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    color: "rgba(255,255,255,0.78)",
  },
  flowAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
  },
  flowArrow: {
    color: "rgba(255,255,255,0.35)",
  },
  capNearRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  capNear: {
    flex: 1,
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.72)",
  },
  capHelp: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 14,
    color: "#00F5FF",
  },
  capPad: { paddingHorizontal: 12, paddingBottom: 10 },
  capRail: { gap: 6 },
  capTrack: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    position: "relative",
    overflow: "visible",
  },
  capFill: { height: "100%" },
  capCursor: {
    position: "absolute",
    top: -3,
    width: 8,
    height: 12,
    marginLeft: -4,
    borderWidth: 1,
  },
  capTick: {
    position: "absolute",
    top: -2,
    bottom: -2,
    width: 2,
    marginLeft: -1,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  capMarksRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  capMarkBox: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
  },
  capMarkText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 10,
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.5)",
  },
  outList: { paddingHorizontal: 8, paddingBottom: 4, gap: 8 },
  sectionLabel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 0.4,
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  sectionIn: {
    marginTop: 10,
  },
  outSummary: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  outSummaryRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  outSummaryName: {
    flex: 1,
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.6,
  },
  outSummarySal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    flexShrink: 0,
  },
  outSummarySalMuted: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.4)",
  },
  outSummaryMore: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
    paddingHorizontal: 2,
  },
  outSummaryMeta: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.4,
    color: "rgba(255,255,255,0.4)",
    marginTop: 2,
  },
  inRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  inPickRow: {
    borderWidth: 1,
    borderStyle: "dashed",
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  outMain: { flex: 1, paddingVertical: 8, gap: 2 },
  outName: {
    ...playerNameStyle,
    fontSize: 15,
    color: "#f2f4f8",
  },
  outPos: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
  },
  outSal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
    flexShrink: 0,
  },
  pickBlock: { gap: 6 },
  pickRow: {
    borderWidth: 1,
    borderStyle: "dashed",
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  pickRail: {
    width: 3,
    alignSelf: "stretch",
  },
  pickLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 14,
    letterSpacing: 0.4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boardDestRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingLeft: 4,
    paddingBottom: 6,
  },
  boardDestChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    overflow: "hidden",
    minHeight: 26,
  },
  boardDestRail: {
    width: 4,
    alignSelf: "stretch",
  },
  boardDestAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 0.6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  foDeadRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 6,
    gap: 8,
  },
  frontOfficeCard: {
    marginHorizontal: 8,
    marginBottom: 10,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  frontOfficeEyebrow: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.2,
    color: "rgba(255,255,255,0.42)",
    paddingHorizontal: 2,
  },
  frontOfficeBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.04)",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  frontOfficeIcon: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 22,
    color: "rgba(255,255,255,0.85)",
    width: 28,
    textAlign: "center",
  },
  frontOfficeCopy: { flex: 1, gap: 2 },
  frontOfficeTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.92)",
  },
  frontOfficeSub: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
  },
  addPlayers: {
    marginHorizontal: 8,
    marginBottom: 10,
    marginTop: 4,
    borderWidth: 1.5,
    borderStyle: "solid",
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addPlayersText: {
    fontFamily: "Oxanium_800ExtraBold",
    fontSize: 14,
    letterSpacing: 1.6,
  },
  addPlayersChevron: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
    letterSpacing: 0,
  },
  yearsCard: {
    backgroundColor: "#0E0D10",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.08)",
    borderRightWidth: 1,
    borderRightColor: "rgba(0,0,0,0.65)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.85)",
    shadowColor: "#000000",
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 3,
  },
  yearsLip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.42)",
  },
  yearsFoot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  yearsHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  yearsTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    color: "#F4F6F8",
    letterSpacing: 0.6,
  },
  yearsToggle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "#00F5FF",
    letterSpacing: 0.8,
  },
  yearsRule: {
    height: 1,
    marginHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  yearRow: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  yearLabel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(244,246,248,0.46)",
    letterSpacing: 0.4,
    width: 52,
  },
  yearChips: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
  },
  yearChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    overflow: "hidden",
    paddingLeft: 8,
    paddingRight: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.28)",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.1)",
    borderRightWidth: 1,
    borderRightColor: "rgba(0,0,0,0.45)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.7)",
    shadowColor: "#000000",
    shadowOffset: { width: 1, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 1.5,
    elevation: 2,
  },
  yearChipTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  yearChipBot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  yearAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  yearAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    color: "#F4F6F8",
    letterSpacing: 0.2,
  },
});
