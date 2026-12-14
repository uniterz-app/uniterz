/**
 * トレードマシン縦ボード — 年俸・受け取る一覧・TRADE 導線。
 * 出す選手は左スワイプで「外す」を出してから外す。
 */
import { useState, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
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
  tradeMachinePlayerSeasonStatLabel,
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

/** 左スワイプで「外す」が見える位置（ここで一旦止まる） */
const SWIPE_OPEN_X = -88;
/** ここまで引けばオープンにスナップ */
const SWIPE_OPEN_THRESHOLD = -40;

function OutgoingSwipeRow({
  label,
  onPress,
  onRemove,
  children,
}: {
  label: string;
  onPress: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const tx = useSharedValue(0);
  const opened = useSharedValue(false);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-16, 16])
    .onUpdate((e) => {
      const base = opened.value ? SWIPE_OPEN_X : 0;
      const next = base + e.translationX;
      tx.value = Math.min(0, Math.max(next, SWIPE_OPEN_X - 20));
    })
    .onEnd(() => {
      if (tx.value <= SWIPE_OPEN_THRESHOLD) {
        opened.value = true;
        tx.value = withTiming(SWIPE_OPEN_X, { duration: 160 });
      } else {
        opened.value = false;
        tx.value = withTiming(0, { duration: 160 });
      }
    });

  const tap = Gesture.Tap().onEnd(() => {
    if (opened.value) {
      opened.value = false;
      tx.value = withTiming(0, { duration: 160 });
      return;
    }
    runOnJS(onPress)();
  });

  const composed = Gesture.Exclusive(pan, tap);
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  return (
    <View
      style={styles.outSwipeWrap}
      accessibilityLabel={`${label}。左にスライドして外す`}
      accessibilityHint="左にスライドすると外すが出ます。外すをタップでリストから外します"
    >
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`${label} を外す`}
        style={styles.outSwipeBehind}
      >
        <Text style={styles.outSwipeBehindText}>外す</Text>
      </Pressable>
      <GestureDetector gesture={composed}>
        <Animated.View style={[styles.outSwipeFront, frontStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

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
  onAddTeam: () => void;
  canAddTeam: boolean;
  onOpenTeamPicker: (slotIndex: number) => void;
  /** TRADE ページを開く */
  onOpenTrade: (teamId: string) => void;
  onRemovePlayer: (teamId: string, playerId: string) => void;
  onRemovePick: (teamId: string, pickId: string) => void;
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
  onAddTeam,
  canAddTeam,
  onOpenTeamPicker,
  onOpenTrade,
  onRemovePlayer,
  onRemovePick,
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
        const outPlayers = outRows
          .map((row) => {
            const pl = team.players.find((x) => x.playerId === row.playerId);
            if (pl) return { key: `p-${row.playerId}`, player: pl };
            // ロスター解決に失敗しても出す枠は残す（live↔mock ずれで消えない）
            return {
              key: `p-${row.playerId}`,
              player: {
                playerId: row.playerId,
                firstName: "",
                lastName: `#${row.playerId}`,
                position: "—",
                jerseyNumber: "",
                capHit: 0,
                yearsRemaining: 1,
                yearHits: [0, 0, 0] as const,
                gp: 0,
                ppg: 0,
              },
            };
          })
          .sort((a, b) => b.player.capHit - a.player.capHit);
        const outPicks = pickRows
          .map((row) => {
            const pk = team.draftPicks.find((x) => x.pickId === row.pickId);
            if (!pk) return null;
            return { key: `k-${row.pickId}`, pick: pk };
          })
          .filter((x): x is NonNullable<typeof x> => !!x);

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

            {/* 出す／受け取るは同じ行リスト。年俸合計は上のフロー行だけ */}
            {outPlayers.length > 0 ||
            outPicks.length > 0 ||
            incoming.players.length > 0 ||
            incoming.picks.length > 0 ? (
              <View style={styles.outList}>
                {outPlayers.length > 0 || outPicks.length > 0 ? (
                  <>
                    <Text style={styles.sectionLabel}>出す</Text>
                    {outPlayers.map(({ key, player }) => (
                      <OutgoingSwipeRow
                        key={key}
                        label={tradeMachinePlayerBoardName(player)}
                        onPress={() => onOpenTrade(teamId)}
                        onRemove={() =>
                          onRemovePlayer(teamId, player.playerId)
                        }
                      >
                        <View
                          style={[
                            styles.inRow,
                            { borderColor: teamColorRgba(accent, 0.35) },
                          ]}
                        >
                          <View style={styles.outMain}>
                            <Text style={styles.outName} numberOfLines={1}>
                              {tradeMachinePlayerBoardName(player)}
                            </Text>
                            <Text style={styles.outPos}>
                              {[
                                player.position,
                                yearsRemainingLabel(player.yearsRemaining),
                                tradeMachinePlayerSeasonStatLabel(player),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </Text>
                          </View>
                          <Text style={[styles.outSal, { color: accent }]}>
                            {formatSalaryUsd(player.capHit)}
                          </Text>
                        </View>
                      </OutgoingSwipeRow>
                    ))}
                    {outPicks.map(({ key, pick }) => (
                      <OutgoingSwipeRow
                        key={key}
                        label={pick.label}
                        onPress={() => onOpenTrade(teamId)}
                        onRemove={() => onRemovePick(teamId, pick.pickId)}
                      >
                        <View
                          style={[
                            styles.inPickRow,
                            { borderColor: teamColorRgba(accent, 0.35) },
                          ]}
                        >
                          <Text style={[styles.pickLabel, { color: accent }]}>
                            {pick.label}
                          </Text>
                        </View>
                      </OutgoingSwipeRow>
                    ))}
                  </>
                ) : null}
                {incoming.players.length > 0 || incoming.picks.length > 0 ? (
                  <>
                    <Text
                      style={[
                        styles.sectionLabel,
                        outPlayers.length > 0 || outPicks.length > 0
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
                            {[
                              row.fromAbbr,
                              row.player.position,
                              yearsRemainingLabel(row.player.yearsRemaining),
                              tradeMachinePlayerSeasonStatLabel(row.player),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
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

            {outPlayers.length > 0 ? (
              <View style={styles.teamYears}>
                <Text style={styles.teamYearsTitle}>この先3年</Text>
                <View style={styles.teamYearsRow}>
                  {TRADE_MACHINE_YEAR_LABELS.map((label, yi) => {
                    const sum = sumYearHitsForOutgoing({
                      teamId,
                      playerIds: outPlayers.map((r) => r.player.playerId),
                      yearIndex: yi as 0 | 1 | 2,
                    });
                    return (
                      <View key={label} style={styles.teamYearCell}>
                        <Text style={styles.teamYearLab}>{label}</Text>
                        <Text style={[styles.teamYearAmt, { color: accent }]}>
                          {formatSalaryUsd(sum)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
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
  outSwipeWrap: {
    overflow: "hidden",
  },
  outSwipeFront: {
    backgroundColor: "#0c0e14",
  },
  outSwipeBehind: {
    ...StyleSheet.absoluteFillObject,
    left: undefined,
    width: 88,
    backgroundColor: "#FF5C7A",
    alignItems: "center",
    justifyContent: "center",
  },
  outSwipeBehindText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    letterSpacing: 1,
    color: "#140308",
  },
  sectionLabel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 0.4,
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: 2,
  },
  sectionIn: {
    marginTop: 10,
    marginBottom: 2,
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
  teamYears: {
    marginHorizontal: 8,
    marginTop: 4,
    marginBottom: 2,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  teamYearsTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 11,
    color: "rgba(255,255,255,0.45)",
    letterSpacing: 0.4,
  },
  teamYearsRow: {
    flexDirection: "row",
    gap: 8,
  },
  teamYearCell: {
    flex: 1,
    gap: 2,
  },
  teamYearLab: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 10,
    color: "rgba(255,255,255,0.4)",
  },
  teamYearAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
