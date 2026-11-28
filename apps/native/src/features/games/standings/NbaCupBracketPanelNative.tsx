/**
 * NBA Cup ノックアウト・ブラケット。
 * EAST 上 / WEST 下 → 右 FINAL。GROUPS と同じ競技 HUD トーン。
 * データ: `/api/nba/cup-bracket`（Firestore スナップショット）。
 * 未確定時はグループ順位からのシード投影 + 公式日の仮置き（表示のみ）。
 */
import { useEffect, useMemo, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { getMobileTeamName } from "../../../../../../lib/team-name-split-mobile";
import { getTeamJerseyPrimaryColor } from "../../../../../../lib/team-colors";
import { TEAM_SHORT } from "../../../../../../lib/team-short";
import { useNbaCupBracket } from "../../../../../../lib/nba/cupBracket/useNbaCupBracket";
import {
  cupBracketHasContent,
  EMPTY_NBA_CUP_BRACKET,
  type NbaCupBracketBoard,
  type NbaCupBracketMatch,
  type NbaCupBracketSide,
} from "../../../../../../lib/nba/cupBracket/nbaCupBracketTypes";
import { decorateCupBracketForPreview } from "../../../../../../lib/nba/cupBracket/provisionalCupBracketSchedule";
import { formatStandingsWl } from "../../../../../../lib/nba/nbaConferenceStandings";
import type { MatchCardTeamRecord } from "../../../../../../lib/games/useMatchCardTeamRecords";
import { loadNbaStandingsTeamRecordsShared } from "../../../../../../lib/nba/standings/loadNbaStandingsTeamRecordsShared";
import { TIMEZONE_JST, getZonedYMD } from "../../../../../../lib/time/zonedTime";
import { notifyBackEdgeScroll } from "../../profile/backEdgeScrollNative";
import { getUniterzApiBaseUrl } from "../submitPredictionApi";
import { CYBER_TAB_CYAN } from "../../../ui/cyberSideMenuNative";
import { METRIC_FONT } from "../../rankings/rankingsUiTheme";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import { standingsTeamWash } from "./nbaStandingsTableSharedNative";

type RecordByTeamId = Readonly<Record<string, MatchCardTeamRecord>>;

function collectBracketTeamIds(board: NbaCupBracketBoard): string[] {
  const ids = new Set<string>();
  const take = (side: NbaCupBracketSide) => {
    const id = side.teamId?.trim();
    if (id) ids.add(id);
  };
  for (const m of [
    ...board.eastQf,
    ...board.westQf,
    board.eastSf,
    board.westSf,
    board.championship,
  ]) {
    take(m.home);
    take(m.away);
  }
  return Array.from(ids);
}

/** ブラケット幅用の短い見出し（表用の全幅レールは使わない） */
function BracketConfLabel({ label }: { label: string }) {
  return (
    <View style={styles.confLabelRow}>
      <View style={styles.confLabelTick} />
      <Text style={styles.confLabelText}>{label}</Text>
      <View style={styles.confLabelTick} />
    </View>
  );
}

type Props = {
  language: string;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
};

const CYAN = CYBER_TAB_CYAN;
/** SF 中間段階（QF シアン → SF プラチナ → FINAL 金） */
const PLATINUM = "#C8D6E5";
const GOLD = "#E8C547";
const WIN = "#4ADE80";
const LOSS = "#FB7185";
const WIN_BG = "rgba(34,197,94,0.16)";
const LOSS_BG = "rgba(244,63,94,0.16)";

type BracketTier = "qf" | "sf" | "final";

const MATCH_CARD_W = 128;
/** 日付レール + 2 行 */
const MATCH_CARD_H_MIN = 64;
const MATCH_CARD_H_MAX = 80;
const MATCH_STATUS_RAIL_H = 14;
/** QF 同士の縦間隔（広げすぎるとスカスカに見える） */
const QF_GAP_Y_MIN = 20;
const QF_GAP_Y_MAX = 32;
/** EAST / WEST のあいだ */
const CONF_GAP_Y_MIN = 18;
const CONF_GAP_Y_MAX = 28;
const COL_GAP_X = 22;
const LINE_INSET = 8;
const PAD = 10;
/**
 * 右端 BACK タブ（ProfileBackEdgeHandleNative width 28）の下に
 * FINAL カードが潜らないよう横スクロール末尾・スナップで空ける。
 */
const BACK_EDGE_RESERVE = 32;
/**
 * ConferenceColumn の試合列より上（見出し + QF タグ）。
 * SF / FINAL タグは各カードの直上。
 */
const CONF_CHROME_H = 44;
/** SF / FINAL タグ行（RoundTag + gap）— カード中心合わせ用 */
const FINAL_TAG_BLOCK_H = 20;
/** ラウンド列ピッチ（カード幅 + 合流線ギャップ）— 横スクロールのスナップ単位 */
const ROUND_PITCH = MATCH_CARD_W + COL_GAP_X;
/** QF + 線 + SF */
const LEFT_STACK_W = MATCH_CARD_W * 2 + COL_GAP_X;

type BracketMetrics = {
  matchCardH: number;
  qfGapY: number;
  confGapY: number;
};

const DEFAULT_METRICS: BracketMetrics = {
  matchCardH: MATCH_CARD_H_MIN,
  qfGapY: QF_GAP_Y_MIN,
  confGapY: CONF_GAP_Y_MIN,
};

/**
 * ナビ上の高さに合わせてカード高・間隔を伸ばす／足りなければ縮める。
 * 左スタック = 2×chrome + 4×card + 2×qfGap + confGap
 */
function computeBracketMetrics(availH: number): BracketMetrics {
  if (!Number.isFinite(availH) || availH <= 0) return DEFAULT_METRICS;
  const fixed = CONF_CHROME_H * 2;
  const target = Math.max(0, availH - 4 - fixed);
  const minStack =
    4 * MATCH_CARD_H_MIN + 2 * QF_GAP_Y_MIN + CONF_GAP_Y_MIN;

  // ナビ上に収まらないときは間隔 → カードの順に縮める
  if (target < minStack) {
    let deficit = minStack - target;
    let qfGapY = QF_GAP_Y_MIN;
    let confGapY = CONF_GAP_Y_MIN;
    let matchCardH = MATCH_CARD_H_MIN;

    const qfCut = Math.min(deficit, 2 * (QF_GAP_Y_MIN - 8));
    qfGapY = QF_GAP_Y_MIN - qfCut / 2;
    deficit -= qfCut;

    const confCut = Math.min(deficit, CONF_GAP_Y_MIN - 6);
    confGapY = CONF_GAP_Y_MIN - confCut;
    deficit -= confCut;

    if (deficit > 0) {
      matchCardH = Math.max(48, MATCH_CARD_H_MIN - deficit / 4);
    }

    return {
      matchCardH: Math.round(matchCardH),
      qfGapY: Math.round(qfGapY),
      confGapY: Math.round(confGapY),
    };
  }

  let matchCardH = MATCH_CARD_H_MIN;
  let qfGapY = QF_GAP_Y_MIN;
  let confGapY = CONF_GAP_Y_MIN;
  let budget = target - minStack;

  const cardRoom = 4 * (MATCH_CARD_H_MAX - MATCH_CARD_H_MIN);
  const addCard = Math.min(budget * 0.55, cardRoom);
  matchCardH = MATCH_CARD_H_MIN + addCard / 4;
  budget -= addCard;

  const qfRoom = 2 * (QF_GAP_Y_MAX - QF_GAP_Y_MIN);
  const addQf = Math.min(budget * 0.45, qfRoom);
  qfGapY = QF_GAP_Y_MIN + addQf / 2;
  budget -= addQf;

  confGapY = Math.min(CONF_GAP_Y_MAX, CONF_GAP_Y_MIN + budget);

  return {
    matchCardH: Math.round(matchCardH),
    qfGapY: Math.round(qfGapY),
    confGapY: Math.round(confGapY),
  };
}

function confBlockHeight(m: BracketMetrics): number {
  return m.matchCardH * 2 + m.qfGapY;
}

function leftStackHeight(m: BracketMetrics): number {
  return (
    CONF_CHROME_H +
    confBlockHeight(m) +
    m.confGapY +
    CONF_CHROME_H +
    confBlockHeight(m)
  );
}

/** 接続線は日付レール下のチーム面の中心に合わせる */
function cardConnectY(m: BracketMetrics): number {
  return MATCH_STATUS_RAIL_H + (m.matchCardH - MATCH_STATUS_RAIL_H) / 2;
}

function sfCenterYs(m: BracketMetrics): {
  east: number;
  west: number;
  mid: number;
} {
  const block = confBlockHeight(m);
  const cy = cardConnectY(m);
  /** SF カードは block 内で縦中央 */
  const east = CONF_CHROME_H + (block - m.matchCardH) / 2 + cy;
  const west =
    CONF_CHROME_H +
    block +
    m.confGapY +
    CONF_CHROME_H +
    (block - m.matchCardH) / 2 +
    cy;
  return { east, west, mid: (east + west) / 2 };
}

function nick(side: NbaCupBracketSide): string {
  if (side.teamId) {
    const short = TEAM_SHORT[side.teamId];
    if (short) return short.toUpperCase();
  }
  if (side.teamName || side.teamId) {
    const name = side.teamName || side.teamId || "";
    return getMobileTeamName("nba", name).toUpperCase() || "TBD";
  }
  // シード列と二重にしない（#1 / WC はシード側）
  if (side.seed === 4) return "WILDCARD";
  if (side.seed != null) return "SEED";
  return "TBD";
}

function seedLabel(side: NbaCupBracketSide): string | null {
  if (side.seed == null) return null;
  if (side.seed === 4) return "WC";
  return String(side.seed);
}

function dateLabelJst(ms: number | null): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  const { month, day } = getZonedYMD(new Date(ms), TIMEZONE_JST);
  return `${month}/${day}`;
}

function sideOutcome(
  match: NbaCupBracketMatch,
  side: NbaCupBracketSide
): "W" | "L" | null {
  if (!side.teamId || match.status !== "final" || !match.winnerTeamId) {
    return null;
  }
  return match.winnerTeamId === side.teamId ? "W" : "L";
}

function MatchSideRow({
  match,
  side,
  recordByTeamId,
  onSelectTeam,
  /** 試合カードを開くときはネスト Pressable でタップを奪わない */
  openGamePreferred,
}: {
  match: NbaCupBracketMatch;
  side: NbaCupBracketSide;
  recordByTeamId: RecordByTeamId;
  onSelectTeam?: (teamId: string) => void;
  openGamePreferred?: boolean;
}) {
  const outcome = sideOutcome(match, side);
  const showScore = match.status === "final" || match.status === "live";
  const primary = side.teamId
    ? getTeamJerseyPrimaryColor("nba", side.teamId)
    : "rgba(255,255,255,0.22)";
  const tbd = !side.teamId;
  const seed = seedLabel(side);
  const rec = side.teamId ? recordByTeamId[side.teamId] : undefined;
  const wl =
    rec && Number.isFinite(rec.wins) && Number.isFinite(rec.losses)
      ? formatStandingsWl({ wins: rec.wins, losses: rec.losses })
      : null;
  /** ブラケットは常に明るい字。チーム色は左エッジ + 薄い面 */
  const labelColor = tbd ? "rgba(148,163,184,0.88)" : "#F8FAFC";
  const body = (
    <View
      style={[
        styles.sideRow,
        outcome === "W" ? styles.sideWin : null,
        outcome === "L" ? styles.sideLoss : null,
        outcome === "W" && !tbd
          ? {
              borderColor: primary,
              borderWidth: 1.5,
              backgroundColor: standingsTeamWash(primary, 0.22),
            }
          : null,
      ]}
    >
      {!tbd ? (
        <LinearGradient
          colors={[
            standingsTeamWash(primary, outcome === "W" ? 0.42 : 0.34),
            standingsTeamWash(primary, outcome === "W" ? 0.18 : 0.12),
            standingsTeamWash(primary, 0.02),
          ]}
          locations={[0, 0.42, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}
      <View
        style={[
          styles.sideAccent,
          outcome === "W" ? styles.sideAccentWin : null,
          { backgroundColor: tbd ? "rgba(100,116,139,0.55)" : primary },
        ]}
        pointerEvents="none"
      />
      {seed != null ? (
        <Text style={[styles.sideSeed, tbd ? styles.sideSeedTbd : null]}>
          {seed}
        </Text>
      ) : null}
      <Text
        style={[
          styles.sideName,
          { color: labelColor },
          tbd ? styles.sideNameTbd : null,
          outcome === "L" ? styles.sideNameLoss : null,
        ]}
        numberOfLines={1}
      >
        {nick(side)}
      </Text>
      {showScore && side.score != null ? (
        <Text
          style={[
            styles.sideScore,
            outcome === "W" ? styles.sideScoreWin : null,
            outcome === "L" ? styles.sideScoreLoss : null,
          ]}
        >
          {side.score}
        </Text>
      ) : wl ? (
        <Text style={styles.sideWl}>{wl}</Text>
      ) : (
        <Text style={styles.sideScoreEmpty}>—</Text>
      )}
    </View>
  );

  // 親の matchSides が縦 flex なので、Pressable にも flex:1 が無いと高さが 0 になる
  if (openGamePreferred || !side.teamId || !onSelectTeam) return body;
  return (
    <Pressable
      onPress={() => onSelectTeam(side.teamId!)}
      accessibilityRole="button"
      accessibilityLabel={nick(side)}
      style={({ pressed }) => [
        styles.sidePress,
        pressed ? { opacity: 0.78 } : null,
      ]}
    >
      {body}
    </Pressable>
  );
}

function BracketMatchCard({
  match,
  tier = "qf",
  metrics,
  recordByTeamId,
  onSelectTeam,
  onSelectGame,
}: {
  match: NbaCupBracketMatch;
  /** QF → SF → FINAL で装飾を段階的に豪華にする */
  tier?: BracketTier;
  metrics: BracketMetrics;
  recordByTeamId: RecordByTeamId;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
}) {
  const gameId = typeof match.gameId === "string" ? match.gameId.trim() : "";
  const date = dateLabelJst(match.startAtMs);
  const statusLabel =
    match.status === "final"
      ? "FINAL"
      : match.status === "live"
        ? "LIVE"
        : match.status === "projected"
          ? date ?? "PROJ"
          : date;
  /** 実 gameId があるときだけ試合カードへ（仮日程だけでは開かない） */
  const canOpenGame = Boolean(gameId && onSelectGame);
  const champId =
    tier === "final" && match.status === "final" && match.winnerTeamId
      ? match.winnerTeamId
      : null;
  const champColor = champId
    ? getTeamJerseyPrimaryColor("nba", champId)
    : null;
  const isLive = match.status === "live";
  /** 枠トーン: 優勝確定 → 決勝金 → SF プラチナ → LIVE → QF シアン */
  const frame: "champ" | "final" | "sf" | "live" | "qf" = champColor
    ? "champ"
    : tier === "final"
      ? "final"
      : isLive
        ? "live"
        : tier === "sf"
          ? "sf"
          : "qf";
  const accent =
    frame === "champ" && champColor
      ? champColor
      : frame === "final"
        ? GOLD
        : frame === "sf"
          ? PLATINUM
          : frame === "live"
            ? "#FBBF24"
            : CYAN;
  const wash =
    frame === "champ" && champColor
      ? ([
          standingsTeamWash(champColor, 0.32),
          standingsTeamWash(champColor, 0.1),
          "transparent",
        ] as const)
      : frame === "final"
        ? ([
            "rgba(232,197,71,0.28)",
            "rgba(232,197,71,0.08)",
            "transparent",
          ] as const)
        : frame === "sf"
          ? ([
              "rgba(200,214,229,0.22)",
              "rgba(0,245,255,0.08)",
              "transparent",
            ] as const)
          : frame === "live"
            ? ([
                "rgba(251,191,36,0.16)",
                "rgba(251,191,36,0.04)",
                "transparent",
              ] as const)
            : ([
                "rgba(0,245,255,0.12)",
                "rgba(0,245,255,0.03)",
                "transparent",
              ] as const);

  const card = (
    <View
      style={[
        styles.matchCardGlow,
        frame === "qf" ? styles.matchCardGlowQf : null,
        frame === "sf" ? styles.matchCardGlowSf : null,
        frame === "final" ? styles.matchCardGlowFinal : null,
        frame === "champ"
          ? { shadowColor: accent, shadowOpacity: 0.62, shadowRadius: 14 }
          : null,
        frame === "live" ? styles.matchCardGlowLive : null,
        canOpenGame ? styles.matchCardGlowOpenable : null,
      ]}
    >
      {/* FINAL / 優勝: 外側の二重枠 */}
      {frame === "final" || frame === "champ" ? (
        <View
          pointerEvents="none"
          style={[
            styles.matchOuterRing,
            {
              borderColor:
                frame === "champ"
                  ? standingsTeamWash(accent, 0.55)
                  : "rgba(232,197,71,0.4)",
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.matchCard,
          { height: metrics.matchCardH },
          frame === "qf" ? styles.matchCardQf : null,
          frame === "sf" ? styles.matchCardSf : null,
          frame === "final" ? styles.matchCardFinal : null,
          frame === "champ"
            ? {
                borderColor: accent,
                borderWidth: 1.5,
                backgroundColor: "rgba(2,8,14,0.96)",
              }
            : null,
          frame === "live" ? styles.matchCardLive : null,
          canOpenGame && frame === "qf" ? styles.matchCardOpenable : null,
        ]}
      >
        <LinearGradient
          colors={[...wash]}
          locations={[0, 0.35, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFillObject}
        />
        {/* SF / FINAL: 上縁のアクセント帯で段階を強調 */}
        {frame === "sf" || frame === "final" || frame === "champ" ? (
          <View
            pointerEvents="none"
            style={[
              styles.tierTopRail,
              frame === "sf" ? styles.tierTopRailSf : null,
              frame === "final" || frame === "champ"
                ? { backgroundColor: accent, height: 2.5 }
                : null,
            ]}
          />
        ) : null}
        <View
          style={[
            styles.matchStatusRail,
            frame === "sf" ? styles.matchStatusRailSf : null,
            frame === "final" ? styles.matchStatusRailFinal : null,
            frame === "champ"
              ? {
                  borderBottomColor: standingsTeamWash(accent, 0.45),
                  backgroundColor: standingsTeamWash(accent, 0.18),
                }
              : null,
            frame === "live" ? styles.matchStatusRailLive : null,
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.statusTick,
              frame === "sf" ? styles.statusTickSf : null,
              frame === "final" ? styles.statusTickFinal : null,
              frame === "champ" || frame === "sf" || frame === "final"
                ? { backgroundColor: accent }
                : null,
              frame === "live" ? styles.statusTickLive : null,
              (frame === "final" || frame === "champ") && styles.statusTickLux,
            ]}
          />
          <Text
            style={[
              styles.matchStatus,
              match.status === "live" ? styles.matchStatusLive : null,
              match.status === "final" && tier !== "final"
                ? styles.matchStatusFinal
                : null,
              match.status === "projected" ? styles.matchStatusProj : null,
              frame === "sf" ? styles.matchStatusSf : null,
              frame === "final" ? styles.matchStatusChamp : null,
              frame === "champ" ? { color: accent } : null,
            ]}
          >
            {statusLabel ?? " "}
          </Text>
        </View>
        <View style={styles.matchSides} pointerEvents="box-none">
          <MatchSideRow
            match={match}
            side={match.home}
            recordByTeamId={recordByTeamId}
            onSelectTeam={onSelectTeam}
            openGamePreferred={canOpenGame}
          />
          <View
            style={[
              styles.matchDivider,
              frame === "sf" ? styles.matchDividerSf : null,
              frame === "final" ? styles.matchDividerFinal : null,
              frame === "champ"
                ? { backgroundColor: standingsTeamWash(accent, 0.45) }
                : null,
            ]}
          />
          <MatchSideRow
            match={match}
            side={match.away}
            recordByTeamId={recordByTeamId}
            onSelectTeam={onSelectTeam}
            openGamePreferred={canOpenGame}
          />
        </View>
      </View>
    </View>
  );

  if (!canOpenGame) return card;
  return (
    <Pressable
      onPress={() => onSelectGame?.(gameId)}
      accessibilityRole="button"
      accessibilityLabel={`${match.label} game`}
      accessibilityHint="Open game card"
      style={({ pressed }) => (pressed ? { opacity: 0.88 } : null)}
    >
      {card}
    </Pressable>
  );
}

function RoundTag({
  label,
  tier = "qf",
}: {
  label: string;
  tier?: BracketTier;
}) {
  return (
    <View
      style={[
        styles.roundTag,
        tier === "sf" ? styles.roundTagSf : null,
        tier === "final" ? styles.roundTagGold : null,
      ]}
    >
      <Text
        style={[
          styles.roundTagText,
          tier === "sf" ? styles.roundTagTextSf : null,
          tier === "final" ? styles.roundTagTextGold : null,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

/** 1 カンファレンス: 2 QF → SF */
function ConfForkLines({
  width,
  height,
  metrics,
}: {
  width: number;
  height: number;
  metrics: BracketMetrics;
}) {
  const cy = cardConnectY(metrics);
  const y0 = cy;
  const y1 = metrics.matchCardH + metrics.qfGapY + cy;
  const mid = (y0 + y1) / 2;
  const xJoin = width - LINE_INSET;
  const d = [
    `M 0 ${y0} H ${xJoin} V ${mid} H ${width}`,
    `M 0 ${y1} H ${xJoin} V ${mid}`,
  ].join(" ");
  return (
    <Svg width={width} height={height}>
      <Path
        d={d}
        stroke={CYAN}
        strokeWidth={1.75}
        fill="none"
        opacity={0.32}
      />
      <Path
        d={d}
        stroke={CYAN}
        strokeWidth={1.1}
        fill="none"
        opacity={0.88}
      />
    </Svg>
  );
}

/** EAST SF / WEST SF → FINAL（Y は左スタック上端基準） */
function FinalMergeLines({
  width,
  height,
  yEast,
  yWest,
}: {
  width: number;
  height: number;
  yEast: number;
  yWest: number;
}) {
  const mid = (yEast + yWest) / 2;
  const xJoin = width - LINE_INSET;
  const d = [
    `M 0 ${yEast} H ${xJoin} V ${mid} H ${width}`,
    `M 0 ${yWest} H ${xJoin} V ${mid}`,
  ].join(" ");
  return (
    <Svg width={width} height={height}>
      <Path
        d={d}
        stroke={GOLD}
        strokeWidth={2.5}
        fill="none"
        opacity={0.32}
      />
      <Path
        d={d}
        stroke={GOLD}
        strokeWidth={1.5}
        fill="none"
        opacity={0.95}
      />
      <Path
        d={d}
        stroke={PLATINUM}
        strokeWidth={0.75}
        fill="none"
        opacity={0.55}
      />
    </Svg>
  );
}

function ConferenceColumn({
  label,
  qf,
  sf,
  metrics,
  recordByTeamId,
  onSelectTeam,
  onSelectGame,
}: {
  label: string;
  qf: NbaCupBracketMatch[];
  sf: NbaCupBracketMatch;
  metrics: BracketMetrics;
  recordByTeamId: RecordByTeamId;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
}) {
  const h = confBlockHeight(metrics);
  /** カード中心はブロック中央のまま。タグはその直上（FINAL と同じ） */
  const sfTop = Math.max(
    0,
    (h - metrics.matchCardH) / 2 - FINAL_TAG_BLOCK_H
  );
  const qf0 = qf[0];
  const qf1 = qf[1];
  return (
    <View style={styles.confCol}>
      <View style={styles.confChrome}>
        <BracketConfLabel label={label} />
        <View style={styles.roundRow}>
          <RoundTag label="QF" tier="qf" />
        </View>
      </View>
      <View style={[styles.confRow, { height: h }]}>
        <View style={{ height: h, justifyContent: "space-between" }}>
          {qf0 ? (
            <BracketMatchCard
              match={qf0}
              tier="qf"
              metrics={metrics}
              recordByTeamId={recordByTeamId}
              onSelectTeam={onSelectTeam}
              onSelectGame={onSelectGame}
            />
          ) : (
            <View style={{ height: metrics.matchCardH }} />
          )}
          {qf1 ? (
            <BracketMatchCard
              match={qf1}
              tier="qf"
              metrics={metrics}
              recordByTeamId={recordByTeamId}
              onSelectTeam={onSelectTeam}
              onSelectGame={onSelectGame}
            />
          ) : (
            <View style={{ height: metrics.matchCardH }} />
          )}
        </View>
        <View style={{ width: COL_GAP_X, height: h, justifyContent: "center" }}>
          <ConfForkLines width={COL_GAP_X} height={h} metrics={metrics} />
        </View>
        <View style={{ width: MATCH_CARD_W, height: h, flexShrink: 0 }}>
          <View style={[styles.sfInner, { marginTop: sfTop }]}>
            <RoundTag label="SF" tier="sf" />
            <BracketMatchCard
              match={sf}
              tier="sf"
              metrics={metrics}
              recordByTeamId={recordByTeamId}
              onSelectTeam={onSelectTeam}
              onSelectGame={onSelectGame}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

function CupBracketTree({
  board,
  metrics,
  recordByTeamId,
  onSelectTeam,
  onSelectGame,
}: {
  board: NbaCupBracketBoard;
  metrics: BracketMetrics;
  recordByTeamId: RecordByTeamId;
  onSelectTeam?: (teamId: string) => void;
  onSelectGame?: (gameId: string) => void;
}) {
  const [viewportW, setViewportW] = useState(0);
  const stackH = leftStackHeight(metrics);
  const { east, west, mid } = sfCenterYs(metrics);
  /** チーム面の中心 = SF 合流点。FINAL タグはその上 */
  const finalTop = mid - cardConnectY(metrics) - FINAL_TAG_BLOCK_H;
  /**
   * 初期は QF+SF（左寄せ）。スワイプ後は各列（FINAL 含む）を
   * BACK タブを除いた可視幅の中央へスナップ。
   */
  const usableW = Math.max(1, viewportW - BACK_EDGE_RESERVE);
  const snapOffsets = useMemo(() => {
    if (viewportW <= 0) return [0, ROUND_PITCH, ROUND_PITCH * 2];
    const centerOf = (col: number) =>
      PAD + col * ROUND_PITCH + MATCH_CARD_W / 2;
    return [0, 1, 2].map((col) =>
      Math.max(0, Math.round(centerOf(col) - usableW / 2))
    );
  }, [viewportW, usableW]);
  /** FINAL 中央寄せに必要な末尾余白（切れ防止 + BACK 分） */
  const endPad =
    viewportW > 0
      ? Math.max(
          PAD,
          Math.round((usableW - MATCH_CARD_W) / 2) + BACK_EDGE_RESERVE
        )
      : PAD + BACK_EDGE_RESERVE;

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      bounces={false}
      decelerationRate="fast"
      disableIntervalMomentum
      snapToOffsets={snapOffsets}
      snapToAlignment="start"
      style={styles.hScroll}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - viewportW) > 1) setViewportW(w);
      }}
      contentContainerStyle={[
        styles.treeContent,
        { paddingLeft: PAD, paddingRight: endPad },
      ]}
    >
      <View style={[styles.leftStack, { height: stackH, width: LEFT_STACK_W }]}>
        <ConferenceColumn
          label="EAST"
          qf={board.eastQf}
          sf={board.eastSf}
          metrics={metrics}
          recordByTeamId={recordByTeamId}
          onSelectTeam={onSelectTeam}
          onSelectGame={onSelectGame}
        />
        <View style={{ height: metrics.confGapY }} />
        <ConferenceColumn
          label="WEST"
          qf={board.westQf}
          sf={board.westSf}
          metrics={metrics}
          recordByTeamId={recordByTeamId}
          onSelectTeam={onSelectTeam}
          onSelectGame={onSelectGame}
        />
      </View>
      <View style={{ width: COL_GAP_X, height: stackH, flexShrink: 0 }}>
        <FinalMergeLines
          width={COL_GAP_X}
          height={stackH}
          yEast={east}
          yWest={west}
        />
      </View>
      <View style={[styles.finalCol, { height: stackH }]}>
        <View style={[styles.finalInner, { marginTop: Math.max(0, finalTop) }]}>
          <RoundTag label="FINAL" tier="final" />
          <ChampionBanner
            match={board.championship}
            onSelectTeam={onSelectTeam}
          />
          <BracketMatchCard
            match={board.championship}
            tier="final"
            metrics={metrics}
            recordByTeamId={recordByTeamId}
            onSelectTeam={onSelectTeam}
            onSelectGame={onSelectGame}
          />
        </View>
      </View>
    </ScrollView>
  );
}

/** 優勝確定時だけ FINAL 上に出す */
function ChampionBanner({
  match,
  onSelectTeam,
}: {
  match: NbaCupBracketMatch;
  onSelectTeam?: (teamId: string) => void;
}) {
  if (match.status !== "final" || !match.winnerTeamId) return null;
  const side =
    match.home.teamId === match.winnerTeamId
      ? match.home
      : match.away.teamId === match.winnerTeamId
        ? match.away
        : null;
  if (!side?.teamId) return null;
  const color = getTeamJerseyPrimaryColor("nba", side.teamId);
  const label = nick(side);
  const body = (
    <View
      style={[
        styles.champBanner,
        {
          borderColor: color,
          backgroundColor: standingsTeamWash(color, 0.18),
        },
      ]}
    >
      <LinearGradient
        colors={[
          standingsTeamWash(color, 0.35),
          standingsTeamWash(color, 0.08),
          "transparent",
        ]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFillObject}
      />
      <Text style={[styles.champBannerKicker, { color }]}>NBA CUP</Text>
      <Text style={styles.champBannerTitle} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.champBannerSub, { color }]}>CHAMPION</Text>
    </View>
  );
  if (!onSelectTeam) return body;
  return (
    <Pressable
      onPress={() => onSelectTeam(side.teamId!)}
      accessibilityRole="button"
      accessibilityLabel={`${label} champion`}
      style={({ pressed }) => (pressed ? { opacity: 0.85 } : null)}
    >
      {body}
    </Pressable>
  );
}

export default function NbaCupBracketPanelNative({
  language,
  onSelectTeam,
  onSelectGame,
}: Props) {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const apiBaseUrl = getUniterzApiBaseUrl();
  const { board, loading, error } = useNbaCupBracket({ apiBaseUrl });
  const [viewportH, setViewportH] = useState(0);
  const [recordByTeamId, setRecordByTeamId] = useState<RecordByTeamId>({});
  const apiHasTeams = cupBracketHasContent(board);
  /**
   * API に面子があればそれを使う。
   * 空（未デプロイ / ingest 前）は読み込み後に公式日 + 確定面子フォールバック。
   */
  const displayBoard = useMemo(() => {
    if (apiHasTeams) return board;
    if (loading) return EMPTY_NBA_CUP_BRACKET;
    return decorateCupBracketForPreview(EMPTY_NBA_CUP_BRACKET, null);
  }, [apiHasTeams, board, loading]);
  const usingFallback =
    !loading && !apiHasTeams && cupBracketHasContent(displayBoard);
  const bracketTeamIdsKey = useMemo(
    () => collectBracketTeamIds(displayBoard).sort().join(","),
    [displayBoard]
  );
  useEffect(() => {
    let alive = true;
    const teamIds = bracketTeamIdsKey
      ? bracketTeamIdsKey.split(",").filter(Boolean)
      : [];
    if (teamIds.length === 0) {
      setRecordByTeamId({});
      return;
    }
    void loadNbaStandingsTeamRecordsShared({
      apiBaseUrl,
      teamIds,
    })
      .then((next) => {
        if (alive) setRecordByTeamId(next);
      })
      .catch(() => {
        if (alive) setRecordByTeamId({});
      });
    return () => {
      alive = false;
    };
  }, [apiBaseUrl, bracketTeamIdsKey]);
  const showShell = loading && !apiHasTeams;
  /** フローティングタブの下に食い込まない高さでスケールする */
  const bracketAvailH = useMemo(
    () => Math.max(0, viewportH - bottomContentReserveY),
    [viewportH, bottomContentReserveY]
  );
  const metrics = useMemo(
    () => computeBracketMetrics(bracketAvailH),
    [bracketAvailH]
  );
  const onViewportLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(h - viewportH) > 1) setViewportH(h);
  };

  return (
    <View style={styles.root} accessibilityLabel="NBA Cup bracket">
      {showShell ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator color={CYAN} />
        </View>
      ) : (
        <>
          {usingFallback || error ? (
            <View style={styles.top}>
              {usingFallback ? (
                <Text style={styles.provisionalNote}>
                  {language === "ja"
                    ? "シード投影（公式日）· ingest 待ちの可能性"
                    : "Seeded preview · ingest may be pending"}
                </Text>
              ) : null}
              {error ? (
                <Text style={styles.errorNote}>
                  {language === "ja"
                    ? "ブラケットを取得できません（API 未公開の可能性）"
                    : "Could not load cup bracket (API may be undeployed)"}
                </Text>
              ) : null}
            </View>
          ) : null}
          <View style={styles.viewport} onLayout={onViewportLayout}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={{
                paddingBottom: bottomContentReserveY,
                paddingTop: 4,
                flexGrow: 1,
                minHeight: viewportH > 0 ? viewportH : undefined,
              }}
              showsVerticalScrollIndicator={false}
              onScroll={notifyBackEdgeScroll}
              scrollEventThrottle={16}
            >
              <CupBracketTree
                board={displayBoard}
                metrics={metrics}
                recordByTeamId={recordByTeamId}
                onSelectTeam={onSelectTeam}
                onSelectGame={onSelectGame}
              />
            </ScrollView>
          </View>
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
    minHeight: 220,
  },
  top: {
    paddingHorizontal: 12,
    paddingTop: 2,
    marginBottom: 2,
    gap: 4,
  },
  provisionalNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(232,197,71,0.75)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
    textAlign: "right",
  },
  champBanner: {
    width: MATCH_CARD_W,
    overflow: "hidden",
    borderWidth: 1.5,
    borderRadius: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 2,
    gap: 2,
    alignItems: "flex-start",
  },
  champBannerKicker: {
    fontFamily: METRIC_FONT,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  champBannerTitle: {
    fontFamily: "Oxanium_700Bold",
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    textShadowColor: "rgba(0,0,0,0.55)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  champBannerSub: {
    fontFamily: METRIC_FONT,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2.2,
  },
  errorNote: {
    fontFamily: METRIC_FONT,
    color: "rgba(252,165,165,0.9)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textAlign: "right",
  },
  viewport: { flex: 1 },
  scroll: { flex: 1 },
  hScroll: { width: "100%" },
  treeContent: {
    paddingTop: 6,
    paddingBottom: 2,
    flexDirection: "row",
    alignItems: "flex-start",
    flexGrow: 0,
  },
  leftStack: {
    gap: 0,
    flexShrink: 0,
  },
  confCol: {
    gap: 0,
    flexShrink: 0,
  },
  confChrome: {
    height: CONF_CHROME_H,
    justifyContent: "flex-end",
    paddingBottom: 2,
  },
  confLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
    paddingLeft: 2,
  },
  confLabelTick: {
    width: 10,
    height: 2,
    backgroundColor: CYAN,
    transform: [{ skewX: "-14deg" }],
  },
  confLabelText: {
    fontFamily: METRIC_FONT,
    color: CYAN,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 3,
    lineHeight: 20,
    paddingVertical: 1,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  roundRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
    marginTop: 0,
  },
  roundTag: {
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,245,255,0.4)",
    backgroundColor: "rgba(0,245,255,0.1)",
  },
  roundTagSf: {
    borderColor: "rgba(200,214,229,0.7)",
    backgroundColor: "rgba(200,214,229,0.14)",
    paddingHorizontal: 7,
  },
  roundTagGold: {
    borderColor: "rgba(232,197,71,0.75)",
    backgroundColor: "rgba(232,197,71,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  roundTagText: {
    fontFamily: METRIC_FONT,
    color: CYAN,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  roundTagTextSf: {
    color: PLATINUM,
    letterSpacing: 1.6,
  },
  roundTagTextGold: {
    color: GOLD,
    letterSpacing: 1.8,
    fontSize: 10,
  },
  confRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  finalCol: {
    width: MATCH_CARD_W,
    flexShrink: 0,
    justifyContent: "flex-start",
    alignItems: "flex-start",
  },
  sfInner: {
    width: MATCH_CARD_W,
    alignItems: "flex-start",
    gap: 6,
  },
  finalInner: {
    width: MATCH_CARD_W,
    alignItems: "flex-start",
    gap: 6,
  },
  matchCardGlow: {
    width: MATCH_CARD_W,
    flexShrink: 0,
    shadowColor: CYAN,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 3,
    position: "relative",
  },
  matchCardGlowQf: {
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  matchCardGlowSf: {
    shadowColor: PLATINUM,
    shadowOpacity: 0.48,
    shadowRadius: 10,
    elevation: 5,
  },
  matchCardGlowFinal: {
    shadowColor: GOLD,
    shadowOpacity: 0.58,
    shadowRadius: 14,
    elevation: 7,
  },
  matchCardGlowLive: {
    shadowColor: "#FBBF24",
    shadowOpacity: 0.42,
  },
  matchCardGlowOpenable: {
    shadowOpacity: 0.48,
    shadowRadius: 10,
  },
  /** FINAL の外側二重枠 */
  matchOuterRing: {
    ...StyleSheet.absoluteFillObject,
    margin: -3,
    borderWidth: 1,
    borderRadius: 2,
    zIndex: 0,
  },
  tierTopRail: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    zIndex: 3,
  },
  tierTopRailSf: {
    backgroundColor: PLATINUM,
    opacity: 0.85,
  },
  matchCard: {
    width: MATCH_CARD_W,
    borderRadius: 1,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.42)",
    backgroundColor: "rgba(2,8,14,0.96)",
    overflow: "hidden",
    position: "relative",
  },
  matchCardQf: {
    borderColor: "rgba(0,245,255,0.42)",
  },
  matchCardSf: {
    borderColor: "rgba(200,214,229,0.72)",
    borderWidth: 1.25,
    backgroundColor: "rgba(6,12,20,0.97)",
  },
  matchCardFinal: {
    borderColor: "rgba(232,197,71,0.82)",
    borderWidth: 1.5,
    backgroundColor: "rgba(14,11,4,0.97)",
  },
  matchCardLive: {
    borderColor: "rgba(251,191,36,0.78)",
  },
  matchCardOpenable: {
    borderColor: "rgba(0,245,255,0.68)",
  },
  matchStatusRail: {
    height: MATCH_STATUS_RAIL_H,
    paddingHorizontal: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,245,255,0.28)",
    backgroundColor: "rgba(0,245,255,0.08)",
  },
  matchStatusRailSf: {
    borderBottomColor: "rgba(200,214,229,0.4)",
    backgroundColor: "rgba(200,214,229,0.12)",
  },
  matchStatusRailFinal: {
    borderBottomColor: "rgba(232,197,71,0.42)",
    backgroundColor: "rgba(232,197,71,0.14)",
  },
  matchStatusRailLive: {
    borderBottomColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.1)",
  },
  statusTick: {
    width: 8,
    height: 2,
    backgroundColor: CYAN,
    transform: [{ skewX: "-14deg" }],
  },
  statusTickSf: {
    width: 10,
    backgroundColor: PLATINUM,
  },
  statusTickFinal: {
    backgroundColor: GOLD,
  },
  statusTickLux: {
    width: 12,
    height: 2.5,
  },
  statusTickLive: {
    backgroundColor: "#FBBF24",
  },
  matchDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(0,245,255,0.2)",
    marginHorizontal: 6,
  },
  matchDividerSf: {
    backgroundColor: "rgba(200,214,229,0.35)",
  },
  matchDividerFinal: {
    backgroundColor: "rgba(232,197,71,0.35)",
    height: 1,
  },
  matchStatus: {
    fontFamily: METRIC_FONT,
    color: "rgba(186,230,253,0.95)",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.8,
    fontVariant: ["tabular-nums"],
    includeFontPadding: false,
  },
  matchStatusLive: {
    color: "#FBBF24",
  },
  matchStatusFinal: {
    color: "rgba(255,255,255,0.45)",
  },
  matchStatusProj: {
    color: "rgba(148,163,184,0.95)",
  },
  matchStatusSf: {
    color: "rgba(226,232,240,0.95)",
    letterSpacing: 1,
  },
  matchStatusChamp: {
    color: "rgba(232,197,71,0.98)",
    letterSpacing: 1.1,
  },
  matchSides: {
    flex: 1,
  },
  sidePress: {
    flex: 1,
    minHeight: 0,
  },
  sideRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 8,
    paddingLeft: 0,
    gap: 6,
    overflow: "hidden",
  },
  sideWin: {
    backgroundColor: WIN_BG,
  },
  sideLoss: {
    backgroundColor: LOSS_BG,
  },
  /** 行いっぱいのチーム色エッジ */
  sideAccent: {
    width: 2,
    alignSelf: "stretch",
    marginVertical: 4,
  },
  sideAccentWin: {
    width: 3,
    marginVertical: 2,
  },
  sideSeed: {
    minWidth: 16,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.55)",
    fontSize: 9,
    fontWeight: "900",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  sideSeedTbd: {
    color: "rgba(186,230,253,0.75)",
  },
  sideName: {
    flex: 1,
    minWidth: 0,
    fontFamily: "Oxanium_700Bold",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2,
    textTransform: "uppercase",
    textShadowColor: "rgba(0,0,0,0.65)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  sideNameTbd: {
    letterSpacing: 0.6,
    fontSize: 12,
  },
  sideNameLoss: {
    opacity: 0.55,
  },
  sideScore: {
    minWidth: 20,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "900",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  sideScoreWin: { color: WIN },
  sideScoreLoss: { color: LOSS },
  sideScoreEmpty: {
    minWidth: 18,
    fontFamily: METRIC_FONT,
    color: "rgba(255,255,255,0.28)",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "right",
  },
  /** レギュラー戦績 W-L（スコア未確定時は右端） */
  sideWl: {
    minWidth: 32,
    fontFamily: METRIC_FONT,
    color: "rgba(186,230,253,0.88)",
    fontSize: 11,
    fontWeight: "800",
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.2,
  },
});
