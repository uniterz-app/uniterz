/**
 * トレードマシン — TRADE パネル（選手 / 指名権 / MORE）。
 * 選手タップで重ねメニュー（送り先 / FRONT OFFICE）。指名権は行タップで出し入れ。
 * ページ版はチーム一枚シート。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ElementRef,
} from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  getTradeMachineTeamMock,
  playerDisplayName,
  tradeMachinePlayerBoardName,
  tradeMachinePlayerSeasonStatLabel,
  yearsRemainingLabel,
  type NbaTradeMachineCashLeg,
  type NbaTradeMachineOutgoingPick,
  type NbaTradeMachineOutgoingPlayer,
  type NbaTradeMachinePlayerMock,
} from "../../../../../../../lib/predict/nbaTradeMachinePreviewMocks";
import { formatSalaryUsd } from "../../../../../../../lib/predict/nbaPlayerDetailPreviewMocks";
import { BlurView } from "expo-blur";
import { nativeBlurViewExtraProps } from "../../../../ui/nativeBlurProps";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import {
  tradeMachineJersey,
  tradeMachineMark,
  tradeMachineRail,
  tradeMachineReadOnDark,
} from "./tradeMachineColors";
import { playerNameStyle } from "../../leagueHub/leagueHubUiNative";
import { TRADE_JA_FONT, TRADE_METRIC_FONT } from "./tradeMachineFonts";
import type { NbaTradeMachineFrontOfficeAction } from "../../../../../../../lib/predict/nbaTradeMachineFrontOffice";
import TradeMachineFrontOfficeDraftModalNative from "./TradeMachineFrontOfficeDraftModalNative";
import TradeMachinePlayerActionMenuNative, {
  type PlayerActionMenuAnchor,
} from "./TradeMachinePlayerActionMenuNative";
import TradeMachineTeamPlateNative from "./TradeMachineTeamPlateNative";

type TabId = "players" | "picks" | "more";

type Props = {
  teamId: string;
  /**
   * 参加チーム（ボードのスロット順・固定）。
   * セグメントの並びはこれに合わせ、選択しても並べ替えない。
   */
  tradeTeamIds: readonly string[];
  /** このチーム以外の参加チーム（送り先候補） */
  partnerTeamIds: readonly string[];
  outgoing: readonly NbaTradeMachineOutgoingPlayer[];
  pickOut: readonly NbaTradeMachineOutgoingPick[];
  onTogglePlayer: (playerId: string, toTeamId: string) => void;
  onClearPlayer?: (playerId: string) => void;
  onTogglePick: (pickId: string, toTeamId: string) => void;
  /** 別チームの TRADE 画面へ切り替え */
  onSwitchTeam: (teamId: string) => void;
  /** 送り先に別チームを追加（3チーム目など） */
  onAddDestTeam?: (opts: {
    playerId?: string;
    pickId?: string;
  }) => void;
  canAddDestTeam?: boolean;
  frontOfficePlayerIds?: readonly string[];
  seasonKey: string;
  onSetFrontOfficeAction?: (action: NbaTradeMachineFrontOfficeAction) => void;
  onClearFrontOfficePlayer?: (playerId: string) => void;
  onCancel: () => void;
  /** このチームが出す現金 */
  cash?: NbaTradeMachineCashLeg | null;
  cashLimit?: number;
  /** 第2エプロン以上は現金を出せない */
  cashBlocked?: boolean;
  onSetCash?: (leg: NbaTradeMachineCashLeg | null) => void;
  /** 既存トレード例外残高（USD） */
  existingTpe?: number;
  /** 台帳の値を表示中（まだ MORE で上書きしていない） */
  existingTpeFromLedger?: boolean;
  /** 第1エプロン以上は前年 TPE を使えない */
  existingTpeBlocked?: boolean;
  onSetExistingTpe?: (amount: number) => void;
  signAndTrade?: boolean;
  onToggleSignAndTrade?: () => void;
  /** この取引で余った年俸 */
  createdTpe?: number;
  /**
   * true: ボードの TRADE 下に埋め込み（ページ遷移しない）。
   * チーム切替タブは出さない。
   */
  embedded?: boolean;
  /** チームプレート下端の余白。親が判定バーを置くときは 0 */
  plateBottomReserve?: number;
};

/** 下のチーム色が透けるガラス。上辺だけ反射 */
function GlassPanelFace() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Platform.OS === "ios" || Platform.OS === "android" ? (
        <BlurView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          tint="dark"
          intensity={Platform.OS === "ios" ? 18 : 14}
          {...nativeBlurViewExtraProps()}
        />
      ) : null}
      <View style={styles.glassWash} />
      <View style={styles.lipTop} />
      <View style={styles.lipBot} />
    </View>
  );
}

const TABS: { id: TabId; label: string }[] = [
  { id: "players", label: "PLAYERS" },
  { id: "picks", label: "PICKS" },
  { id: "more", label: "MORE" },
];

function matchesQuery(player: NbaTradeMachinePlayerMock, q: string): boolean {
  if (!q) return true;
  const name = playerDisplayName(player).toLowerCase();
  return (
    name.includes(q) ||
    player.lastName.toLowerCase().includes(q) ||
    player.position.toLowerCase().includes(q)
  );
}

function destAbbr(toId: string): string {
  return getTradeMachineTeamMock(toId)?.abbr ?? "—";
}

/** 行ごとの送り先。タップでそのチームへ出す／付け替え、同じ先なら外す。 */
function DestChips({
  partnerTeamIds,
  currentTo,
  onPickDest,
  onAddDestTeam,
}: {
  partnerTeamIds: readonly string[];
  currentTo: string | null;
  onPickDest: (toTeamId: string) => void;
  onAddDestTeam?: () => void;
}) {
  if (partnerTeamIds.length === 0 && !onAddDestTeam) return null;
  return (
    <View style={styles.destChips}>
      {partnerTeamIds.map((pid) => {
        const on = currentTo === pid;
        const mark = tradeMachineMark(pid);
        const rail = tradeMachineRail(pid);
        return (
          <Pressable
            key={pid}
            onPress={() => onPickDest(pid)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${destAbbr(pid)} へ送る`}
            style={[
              styles.destChip,
              {
                borderColor: on ? mark : teamColorRgba(mark, 0.4),
                backgroundColor: on
                  ? teamColorRgba(mark, 0.22)
                  : "rgba(0,0,0,0.35)",
              },
            ]}
          >
            <View style={[styles.destRail, { backgroundColor: rail }]} />
            <Text style={[styles.destAbbr, { color: mark }]}>
              {destAbbr(pid)}
            </Text>
          </Pressable>
        );
      })}
      {onAddDestTeam ? (
        <Pressable
          onPress={onAddDestTeam}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="別チームを送り先に追加"
          style={styles.addDestChip}
        >
          <Text style={styles.addDestText}>+ チーム</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function TradeMachinePlayerPickerNative({
  teamId,
  tradeTeamIds,
  partnerTeamIds,
  outgoing,
  pickOut,
  onTogglePlayer,
  onClearPlayer,
  onTogglePick,
  onSwitchTeam,
  onAddDestTeam,
  canAddDestTeam = false,
  frontOfficePlayerIds = [],
  seasonKey,
  onSetFrontOfficeAction,
  onClearFrontOfficePlayer,
  onCancel,
  cash = null,
  cashLimit = 0,
  cashBlocked = false,
  onSetCash,
  existingTpe = 0,
  existingTpeFromLedger = false,
  existingTpeBlocked = false,
  onSetExistingTpe,
  signAndTrade = false,
  onToggleSignAndTrade,
  createdTpe = 0,
  embedded = false,
  plateBottomReserve,
}: Props) {
  const [tab, setTab] = useState<TabId>("players");
  const [query, setQuery] = useState("");
  const [menuPlayerId, setMenuPlayerId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<PlayerActionMenuAnchor | null>(
    null
  );
  const [foDraftPlayerId, setFoDraftPlayerId] = useState<string | null>(null);
  const rowRefs = useRef(new Map<string, ElementRef<typeof View> | null>());

  // チーム切替時はメニューと検索を閉じる
  useEffect(() => {
    setMenuPlayerId(null);
    setMenuAnchor(null);
    setFoDraftPlayerId(null);
    setQuery("");
  }, [teamId]);

  const openPlayerMenu = (playerId: string) => {
    // 先にフォーカス色 → レイアウト後に枠を測る（border 増分で線が浮くのを防ぐ）
    setMenuAnchor(null);
    setMenuPlayerId(playerId);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const node = rowRefs.current.get(playerId);
        if (!node) return;
        node.measureInWindow((x, y, width, height) => {
          setMenuAnchor({ x, y, width, height });
        });
      });
    });
  };

  const closePlayerMenu = () => {
    setMenuPlayerId(null);
    setMenuAnchor(null);
  };

  const listBottom = 16;
  const team = getTradeMachineTeamMock(teamId);
  const jersey = tradeMachineJersey(teamId);
  const accent = tradeMachineReadOnDark(jersey);
  const foSet = useMemo(
    () => new Set(frontOfficePlayerIds),
    [frontOfficePlayerIds]
  );
  const outById = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of outgoing) m.set(r.playerId, r.toTeamId);
    return m;
  }, [outgoing]);
  const pickById = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of pickOut) m.set(r.pickId, r.toTeamId);
    return m;
  }, [pickOut]);

  const rows = useMemo(() => {
    if (!team) return [];
    const q = query.trim().toLowerCase();
    const selected = (id: string) => outById.has(id) || foSet.has(id);
    return team.players
      .filter((pl) => matchesQuery(pl, q))
      .slice()
      .sort((a, b) => {
        const aOn = selected(a.playerId) ? 1 : 0;
        const bOn = selected(b.playerId) ? 1 : 0;
        if (aOn !== bOn) return bOn - aOn; // 選んだ選手を先頭へ
        return b.capHit - a.capHit;
      });
  }, [team, query, outById, foSet]);

  const pickRows = useMemo(() => {
    if (!team) return [];
    return team.draftPicks.slice().sort((a, b) => {
      const aOn = pickById.has(a.pickId) ? 1 : 0;
      const bOn = pickById.has(b.pickId) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      if (a.round !== b.round) return a.round - b.round;
      return a.year - b.year;
    });
  }, [team, pickById]);

  const menuPlayer = rows.find((p) => p.playerId === menuPlayerId) ?? null;
  const foDraftPlayer =
    rows.find((p) => p.playerId === foDraftPlayerId) ?? null;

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

  /** 選択枠は常にこのチーム色 */
  const selectBorder = accent;
  const canPickAssets = partnerTeamIds.length > 0;
  const switchIds =
    !embedded && tradeTeamIds.length > 0 ? tradeTeamIds : [teamId];

  const body = (
    <View style={styles.bodyCol}>
      <View style={styles.tabs}>
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[
                styles.tab,
                on ? { borderBottomColor: accent } : null,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: on ? "#F4F6F8" : "rgba(244,246,248,0.38)" },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {embedded && !canPickAssets ? (
        <Text style={[styles.embedHint, { color: teamColorRgba(accent, 0.8) }]}>
          相手を追加するとトレードできる。いまは Waive などだけ
        </Text>
      ) : null}

      {tab === "players" ? (
        <>
          <View style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="選手名"
              placeholderTextColor="rgba(255,255,255,0.28)"
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.search}
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            style={embedded ? styles.listEmbed : styles.listFill}
            contentContainerStyle={[
              styles.listPad,
              embedded ? styles.listPadEmbed : null,
              { paddingBottom: listBottom },
            ]}
          >
            {rows.length === 0 ? (
              <Text style={styles.empty}>該当なし</Text>
            ) : (
              rows.map((pl) => {
                const toId = outById.get(pl.playerId) ?? null;
                const foDone = foSet.has(pl.playerId);
                const selected = outById.has(pl.playerId) || foDone;
                const menuFocus = menuPlayerId === pl.playerId;
                const destReady = !!toId;
                const needsDest =
                  outById.has(pl.playerId) &&
                  !destReady &&
                  partnerTeamIds.length >= 2;
                const jersey =
                  pl.jerseyNumber.trim().length > 0
                    ? `#${pl.jerseyNumber.trim()}`
                    : null;
                const menuOpen = menuPlayerId != null;
                return (
                  <View
                    key={pl.playerId}
                    style={[
                      styles.rowWrap,
                      menuOpen && !menuFocus ? styles.rowDimmed : null,
                    ]}
                  >
                    {/* 枠の画面座標を取る（メニュー線の起点） */}
                    <View
                      ref={(node) => {
                        rowRefs.current.set(pl.playerId, node);
                      }}
                      collapsable={false}
                    >
                    <View style={styles.rowShell}>
                    <Pressable
                      onPress={() => openPlayerMenu(pl.playerId)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${tradeMachinePlayerBoardName(pl)} の操作`}
                      style={[
                        styles.row,
                        {
                          borderColor: needsDest
                            ? "#FFB020"
                            : menuFocus || selected
                              ? selectBorder
                              : "transparent",
                          borderWidth:
                            menuFocus || selected || needsDest ? 1 : 0,
                          backgroundColor: menuFocus
                            ? teamColorRgba(selectBorder, 0.22)
                            : selected
                              ? teamColorRgba(selectBorder, 0.1)
                              : "transparent",
                        },
                      ]}
                    >
                      <GlassPanelFace />
                      <View
                        style={[
                          styles.rowRail,
                          {
                            width: menuFocus || selected || needsDest ? 5 : 3,
                            backgroundColor: needsDest
                              ? "#FFB020"
                              : menuFocus || selected
                                ? selectBorder
                                : teamColorRgba(accent, 0.55),
                          },
                        ]}
                      />
                      <View style={styles.rowMain}>
                        <Text
                          style={[
                            styles.name,
                            menuFocus || selected
                              ? { color: selectBorder }
                              : null,
                          ]}
                          numberOfLines={1}
                        >
                          {tradeMachinePlayerBoardName(pl)}
                        </Text>
                        <Text style={styles.pos}>
                          {[
                            jersey,
                            pl.position,
                            yearsRemainingLabel(pl.yearsRemaining),
                            tradeMachinePlayerSeasonStatLabel(pl),
                            foDone
                              ? "Dead money"
                              : toId
                                ? `→ ${destAbbr(toId)}`
                                : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.sal,
                          {
                            color:
                              menuFocus || selected ? selectBorder : accent,
                          },
                        ]}
                      >
                        {formatSalaryUsd(pl.capHit)}
                      </Text>
                    </Pressable>
                    </View>
                    </View>
                    {outById.has(pl.playerId) && partnerTeamIds.length >= 2 ? (
                      <View style={styles.destBlock}>
                        {needsDest ? (
                          <Text style={styles.destHint}>送り先を選ぶ</Text>
                        ) : null}
                        <DestChips
                          partnerTeamIds={partnerTeamIds}
                          currentTo={toId}
                          onPickDest={(dest) =>
                            onTogglePlayer(pl.playerId, dest)
                          }
                          onAddDestTeam={
                            canAddDestTeam && onAddDestTeam
                              ? () => onAddDestTeam({ playerId: pl.playerId })
                              : undefined
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </>
      ) : null}

      {tab === "picks" ? (
        <ScrollView
          nestedScrollEnabled
          style={embedded ? styles.listEmbed : styles.listFill}
          contentContainerStyle={[
            styles.listPad,
            embedded ? styles.listPadEmbed : null,
            { paddingBottom: listBottom },
          ]}
        >
          {pickRows.length === 0 ? (
            <Text style={styles.empty}>指名権なし</Text>
          ) : (
            pickRows.map((pk) => {
              const toId = pickById.get(pk.pickId) ?? null;
              const selected = pickById.has(pk.pickId);
              const destReady = !!toId;
              const needsDest =
                selected && !destReady && partnerTeamIds.length >= 2;
              const onRowPress = () => {
                if (!canPickAssets) return;
                if (partnerTeamIds.length === 1) {
                  onTogglePick(pk.pickId, partnerTeamIds[0]!);
                  return;
                }
                onTogglePick(pk.pickId, toId || "");
              };
              return (
                <View
                  key={pk.pickId}
                  style={[
                    styles.rowWrap,
                    !canPickAssets ? { opacity: 0.38 } : null,
                  ]}
                >
                  <View style={styles.rowShell}>
                  <Pressable
                    onPress={onRowPress}
                    disabled={!canPickAssets}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected,
                      disabled: !canPickAssets,
                    }}
                    accessibilityLabel={`${pk.label} を出す`}
                    style={[
                      styles.row,
                      {
                        borderColor: needsDest
                          ? "#FFB020"
                          : selected && canPickAssets
                            ? selectBorder
                            : "transparent",
                        borderWidth:
                          (selected && canPickAssets) || needsDest ? 1 : 0,
                        backgroundColor:
                          selected && canPickAssets
                            ? teamColorRgba(selectBorder, 0.1)
                            : "transparent",
                      },
                    ]}
                  >
                    <GlassPanelFace />
                    <View
                      style={[
                        styles.rowRail,
                        {
                          width: selected || needsDest ? 5 : 3,
                          backgroundColor: needsDest
                            ? "#FFB020"
                            : selected
                              ? selectBorder
                              : teamColorRgba(accent, 0.55),
                        },
                      ]}
                    />
                    <View style={styles.rowMain}>
                      <Text
                        style={[
                          styles.name,
                          selected ? { color: selectBorder } : null,
                        ]}
                      >
                        {pk.label}
                      </Text>
                      <Text style={styles.pos}>
                        {[
                          pk.round === 1 ? "1巡" : "2巡",
                          String(pk.year),
                          toId ? `→ ${destAbbr(toId)}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                  </Pressable>
                  </View>
                  {selected && canPickAssets && partnerTeamIds.length >= 2 ? (
                    <View style={styles.destBlock}>
                      {needsDest ? (
                        <Text style={styles.destHint}>送り先を選ぶ</Text>
                      ) : null}
                      <DestChips
                        partnerTeamIds={partnerTeamIds}
                        currentTo={toId}
                        onPickDest={(dest) => onTogglePick(pk.pickId, dest)}
                        onAddDestTeam={
                          canAddDestTeam && onAddDestTeam
                            ? () => onAddDestTeam({ pickId: pk.pickId })
                            : undefined
                        }
                      />
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      ) : null}

      {tab === "more" ? (
        <ScrollView
          nestedScrollEnabled
          style={embedded ? styles.listEmbed : styles.listFill}
          contentContainerStyle={[styles.morePad, { paddingBottom: listBottom }]}
        >
          <Text style={styles.moreTitle}>現金</Text>
          {cashBlocked ? (
            <Text style={styles.moreBody}>
              第2エプロン以上のチームは現金を送れません。
            </Text>
          ) : partnerTeamIds.length === 0 ? (
            <Text style={styles.moreBody}>
              相手チームが入ると、今季 {formatSalaryUsd(cashLimit)} まで現金を付けられます。キャップには入りません。
            </Text>
          ) : (
            <>
              <Text style={styles.moreBody}>
                送れる残り {formatSalaryUsd(cashLimit)}。キャップには入りません。台帳の既送分を引いています。
              </Text>
              <DestChips
                partnerTeamIds={partnerTeamIds}
                currentTo={cash?.toTeamId ?? null}
                onPickDest={(dest) =>
                  onSetCash?.({
                    toTeamId: dest,
                    amount: cash?.amount ?? 1_000_000,
                  })
                }
              />
              <View style={styles.cashRow}>
                <Pressable
                  onPress={() => {
                    const dest = cash?.toTeamId || partnerTeamIds[0];
                    if (!dest) return;
                    const next = Math.max(0, (cash?.amount ?? 0) - 1_000_000);
                    onSetCash?.(
                      next <= 0 ? null : { toTeamId: dest, amount: next }
                    );
                  }}
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>-1M</Text>
                </Pressable>
                <Text style={[styles.cashAmt, { color: accent }]}>
                  {formatSalaryUsd(cash?.amount ?? 0)}
                </Text>
                <Pressable
                  onPress={() => {
                    const dest = cash?.toTeamId || partnerTeamIds[0];
                    if (!dest || !onSetCash) return;
                    const next = Math.min(
                      cashLimit,
                      (cash?.amount ?? 0) + 1_000_000
                    );
                    onSetCash({ toTeamId: dest, amount: next });
                  }}
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>+1M</Text>
                </Pressable>
              </View>
            </>
          )}

          <Text style={styles.moreTitle}>既存のトレード例外</Text>
          {existingTpeBlocked ? (
            <Text style={styles.moreBody}>
              第1エプロン以上のチームは、前年にできたトレード例外を使えません。残高を入れても判定には入りません。
            </Text>
          ) : (
            <>
              <Text style={styles.moreBody}>
                {existingTpeFromLedger
                  ? "管理台帳の合計です。±でこの画面だけ上書きできます。各例外は1人分（残高 + $25万）。"
                  : "この画面の上書き、または台帳の残高。各例外は1人分（残高 + $25万）。"}
              </Text>
              <View style={styles.cashRow}>
                <Pressable
                  onPress={() =>
                    onSetExistingTpe?.(Math.max(0, existingTpe - 1_000_000))
                  }
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>-1M</Text>
                </Pressable>
                <Text style={[styles.cashAmt, { color: accent }]}>
                  {formatSalaryUsd(existingTpe)}
                </Text>
                <Pressable
                  onPress={() =>
                    onSetExistingTpe?.(
                      Math.min(50_000_000, existingTpe + 1_000_000)
                    )
                  }
                  style={styles.cashStep}
                >
                  <Text style={styles.cashStepText}>+1M</Text>
                </Pressable>
              </View>
            </>
          )}

          <Text style={styles.moreTitle}>余り</Text>
          <Text style={styles.moreBody}>
            {createdTpe > 0
              ? `出す額の方が ${formatSalaryUsd(createdTpe)} 多いです。キャップ上のチームでは、この余りを1年使えます。`
              : "出す額より受け取る額が多い、またはキャップ下なので、この取引では余りは出ません。"}
          </Text>

          <Pressable
            onPress={onToggleSignAndTrade}
            accessibilityRole="button"
            accessibilityState={{ selected: signAndTrade }}
            style={[
              styles.stToggle,
              signAndTrade
                ? { borderColor: accent, backgroundColor: teamColorRgba(accent, 0.16) }
                : null,
            ]}
          >
            <Text style={[styles.moreTitle, signAndTrade ? { color: accent } : null]}>
              サイン＆トレード {signAndTrade ? "ON" : "OFF"}
            </Text>
            <Text style={styles.moreBody}>
              オンにすると、選手を受ける側は取引後に第2エプロンを超えられません。年俸は今季の cap hit のままです。
            </Text>
          </Pressable>
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, embedded ? styles.rootEmbed : null]}>
      {!embedded ? (
        <TradeMachineTeamPlateNative
          teamIds={switchIds}
          selectedTeamId={teamId}
          onSelectTeam={onSwitchTeam}
          bottomReserve={plateBottomReserve}
        >
          {body}
        </TradeMachineTeamPlateNative>
      ) : (
        body
      )}

      <TradeMachinePlayerActionMenuNative
        visible={!!menuPlayer && !!menuAnchor}
        player={menuPlayer}
        anchor={menuAnchor}
        partnerTeamIds={partnerTeamIds}
        currentToTeamId={
          menuPlayer ? outById.get(menuPlayer.playerId) ?? null : null
        }
        frontOfficeDone={
          menuPlayer ? foSet.has(menuPlayer.playerId) : false
        }
        onSendTo={(toTeamId) => {
          if (!menuPlayer) return;
          onTogglePlayer(menuPlayer.playerId, toTeamId);
        }}
        onClearSend={() => {
          if (!menuPlayer) return;
          onClearPlayer?.(menuPlayer.playerId);
        }}
        onFrontOffice={() => {
          if (!menuPlayer) return;
          setFoDraftPlayerId(menuPlayer.playerId);
        }}
        onClearFrontOffice={() => {
          if (!menuPlayer) return;
          onClearFrontOfficePlayer?.(menuPlayer.playerId);
        }}
        onClose={closePlayerMenu}
      />

      <TradeMachineFrontOfficeDraftModalNative
        visible={!!foDraftPlayer}
        player={foDraftPlayer}
        seasonKey={seasonKey}
        onApply={(action) => {
          onSetFrontOfficeAction?.(action);
          setFoDraftPlayerId(null);
        }}
        onClose={() => setFoDraftPlayerId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  bodyCol: { flex: 1, minHeight: 0 },
  rootEmbed: {
    flex: 0,
    maxHeight: 420,
    borderWidth: 0,
    overflow: "hidden",
  },
  cancel: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 14,
    color: "rgba(255,255,255,0.55)",
  },
  embedHint: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 2,
  },
  destHint: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,176,32,0.9)",
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  destBlock: {
    paddingLeft: 8,
    paddingRight: 4,
    paddingBottom: 8,
  },
  destChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  destChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    overflow: "hidden",
    minHeight: 28,
  },
  addDestChip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    borderStyle: "dashed",
    minHeight: 28,
    justifyContent: "center",
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  addDestText: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.55)",
  },
  destRail: {
    width: 5,
    alignSelf: "stretch",
  },
  destAbbr: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    letterSpacing: 0.8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tabs: {
    flexDirection: "row",
    paddingHorizontal: 8,
    marginTop: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    marginBottom: -1,
  },
  tabText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  searchWrap: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 },
  search: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#fff",
    fontSize: 15,
    fontFamily: TRADE_JA_FONT,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  listPad: { paddingHorizontal: 12, paddingTop: 6 },
  listPadEmbed: { paddingHorizontal: 10 },
  listEmbed: { flexGrow: 1, flexShrink: 1, minHeight: 160 },
  listFill: { flex: 1, minHeight: 0 },
  rowWrap: {
    marginBottom: 8,
  },
  /** 下地が透けるガラス枠 */
  rowShell: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.32)",
    overflow: "hidden",
  },
  glassWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8,10,14,0.28)",
  },
  lipTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.62)",
  },
  lipBot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  /** メニュー開いているあいだ、対象外の選手を落とす */
  rowDimmed: {
    opacity: 0.28,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    minHeight: 56,
    paddingRight: 12,
    paddingVertical: 10,
    overflow: "hidden",
  },
  rowRail: {
    width: 3,
    alignSelf: "stretch",
    marginVertical: -10,
  },
  rowMain: { flex: 1, gap: 3, paddingLeft: 9 },
  name: {
    ...playerNameStyle,
    fontSize: 15,
    color: "#f2f4f8",
  },
  pos: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 12,
    color: "rgba(255,255,255,0.45)",
  },
  sal: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
    flexShrink: 0,
    alignSelf: "flex-start",
    marginTop: 2,
  },
  empty: {
    marginTop: 24,
    textAlign: "center",
    color: "rgba(255,255,255,0.4)",
    fontSize: 14,
    fontFamily: TRADE_JA_FONT,
  },
  morePad: {
    paddingHorizontal: 16,
    paddingTop: 28,
    gap: 10,
  },
  moreTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 16,
    color: "rgba(255,255,255,0.7)",
  },
  moreBody: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.45)",
  },
  cashRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
  },
  cashStep: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    minWidth: 56,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  cashStepText: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
  },
  cashAmt: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 18,
    minWidth: 72,
    textAlign: "center",
  },
  stToggle: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    padding: 12,
    gap: 6,
  },
});
