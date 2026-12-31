import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import type { ReactNode } from "react";
import Animated from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { MobileMetric } from "../../../../../lib/rankings/rankingMetrics";
import type { EventModalPrizeKind } from "../../../../../lib/events/eventModalLayout";
import type { ProfilePlanProBgVariant } from "../../../../../lib/profile/profilePlanProBgVariants";
import { formatMetricDecimals } from "../../../../../lib/format/metricDecimals";
import {
  cyberMetricTag,
  cyberRankPalette,
  rankMedalFrameColor,
  CYBER_LIST_CYAN,
  CYBER_LIST_MAGENTA,
} from "../../../../../lib/rankings/cyberRankVisual";
import { CyberGlyphGlowTextNative } from "./CyberGlyphGlowTextNative";
import {
  formatListMetricDayDelta,
  listRowAvgText,
} from "../../../../../lib/rankings/listRowMetricMeta";
import {
  hasJaScript,
  rankingFontSizePx,
} from "../../../../../lib/rankings/rankingJaTextSize";
import type { RankingsLanguage } from "./rankingsTexts";
import { RankingsAvatarNative } from "./RankingsAvatarAndTabs";
import { CyberRankNumberNative } from "./CyberRankNumberNative";
import { RankDeltaBadgeNative } from "./RankingsRankDeltaBadge";
import RankingListProSkinFxNative, {
  type RankingListProSkinIntensity,
} from "./RankingListProSkinFxNative";
import { rankingFlagImageUri } from "./rankingFlagUri";
import { rankingRankLabel } from "../../../../../lib/rankings/rankingDisplayRank";
import { METRIC_FONT, rankingNameFont, rankingTagFont } from "./rankingsUiTheme";
import { useRankingsCrownEntrance } from "./useRankingsCrownEntrance";
import ProCyberBadgeNative from "../profile/kinetik/ProCyberBadgeNative";

const PRIZE_IMG: Record<EventModalPrizeKind, ImageSourcePropType> = {
  "mega-box": require("../../../assets/events/prize-mega-box.jpg"),
  ballers: require("../../../assets/events/prize-ballers.jpg"),
  packs: require("../../../assets/events/prize-packs.jpg"),
  tee: require("../../../assets/events/prize-tee-gold.jpg"),
};

const PRIZE_A11Y: Record<EventModalPrizeKind, string> = {
  "mega-box": "Mega Mystery Box",
  ballers: "NBA Ballers",
  packs: "Mega packs",
  tee: "Championship tee",
};

function cyberScoreColor(rank: number): string {
  if (rank === 1) return "#E8C56A";
  if (rank === 2) return "#C9D0DA";
  return "rgba(255,255,255,0.96)";
}

function scoreFontSize(
  rank: number,
  compact = false,
  scoreInline = false
): number {
  if (scoreInline) return rank <= 3 ? 20 : 17;
  if (compact) return rank <= 3 ? 15 : 13;
  return rank <= 3 ? 23 : 19;
}

function scoreLineHeight(fontSize: number): number {
  /** Alfa Slab One は ascender が大きい — lineHeight 不足で上が見切れる */
  return Math.ceil(fontSize * 1.28);
}

function CyberRankingScoreNative({
  rank,
  metric,
  counted,
  plainWhite = false,
  compact = false,
  scoreInline = false,
}: {
  rank: number;
  metric: MobileMetric;
  counted: number;
  /** My Rank Free — 順位色ではなく白 */
  plainWhite?: boolean;
  compact?: boolean;
  /** 数字を大きくしつつ PTS と横並び */
  scoreInline?: boolean;
}) {
  const color = plainWhite ? "rgba(255,255,255,0.96)" : cyberScoreColor(rank);
  const fontSize = scoreFontSize(rank, compact, scoreInline);
  const displayValue =
    metric === "winRate" || metric === "streak" || metric === "goalScorerHits"
      ? String(Math.round(counted))
      : formatMetricDecimals(counted, 1);

  return (
    <View style={styles.scoreMainSkew}>
      <CyberGlyphGlowTextNative
        style={[
          styles.scoreMain,
          {
            color,
            fontSize,
            lineHeight: scoreLineHeight(fontSize),
            fontFamily: "Oxanium_800ExtraBold",
          },
        ]}
        layers={[]}
      >
        {displayValue}
      </CyberGlyphGlowTextNative>
    </View>
  );
}

function ListRowMeta({
  countryCode,
  posts,
  metric,
  avgRow,
  flagOnly = false,
  lineText = null,
}: {
  countryCode?: string | null;
  posts: number;
  metric: MobileMetric;
  avgRow: {
    avgTotalScore?: number;
    avgMarginPrecision?: number;
    avgUpsetScore?: number;
  };
  flagOnly?: boolean;
  /** VOL / 平均の代わり（相対時刻など） */
  lineText?: string | null;
}) {
  const flagUri = countryCode ? rankingFlagImageUri(countryCode) : null;
  const avgText = listRowAvgText(metric, avgRow);
  const custom = lineText?.trim() || "";

  if (!flagUri && flagOnly && !custom) return null;

  return (
    <View style={styles.metaRow}>
      {flagUri ? (
        <Image source={{ uri: flagUri }} style={styles.flag} resizeMode="cover" />
      ) : null}
      {custom ? (
        <Text style={styles.volText} numberOfLines={1}>
          {custom}
        </Text>
      ) : flagOnly ? null : (
        <>
          <Text style={styles.volText}>VOL:{posts}</Text>
          {avgText ? <Text style={styles.avgText} numberOfLines={1}>{avgText}</Text> : null}
        </>
      )}
    </View>
  );
}

/** Web `CyberRankingListRow` のネイティブ版 */
export function CyberRankingListRowNative({
  rank,
  displayName,
  photoURL,
  metric,
  counted,
  posts = 0,
  countryCode,
  metricValueDelta,
  avgRow,
  language,
  isPro,
  rankDeltaPlaces,
  onPress,
  animateCrown = false,
  pageKey = "",
  reduceMotion = false,
  rankOverline = null,
  plainWhiteScore = false,
  proSkinVariant = null,
  proSkinIntensity = "medium",
  /** プレビュー等 — スコアを任意スロットに差し替え */
  scoreSlot = null,
  hideListMeta = false,
  bare = false,
  rankDisplayValue,
  rankMuted = false,
  rankTotal = null,
  nameExtra = null,
  compact = false,
  scoreInline = false,
  /** 金銀銅以外も薄い枠を出す（グループ詳細など、一覧の外枠が無いとき） */
  frameFallback = false,
  /** 指標タグ上書き（グループの最高連勝など） */
  metricTagOverride = null,
  prizeKind = null,
  /** 国旗＋文言を名前の上に出す（クイズ連勝の相対時刻など） */
  listMetaAboveName = false,
  /** VOL の代わりに出す一行（例: 38分前） */
  metaLine = null,
}: {
  rank: number;
  displayName: string;
  photoURL?: string | null;
  metric: MobileMetric;
  counted: number;
  posts?: number;
  countryCode?: string | null;
  metricValueDelta?: number | null;
  avgRow?: {
    avgTotalScore?: number;
    avgMarginPrecision?: number;
    avgUpsetScore?: number;
  };
  language: RankingsLanguage;
  isPro?: boolean;
  rankDeltaPlaces?: number | null;
  onPress?: () => void;
  /** Web TopPodium 1位 Crown 入場 */
  animateCrown?: boolean;
  pageKey?: string;
  reduceMotion?: boolean;
  /** 廃止（左アクセントバーは出さない）。呼び出し互換のため残す */
  hideAccentBar?: boolean;
  /** 順位数字の上に置くラベル（例: YOUR RANK） */
  rankOverline?: string | null;
  /** My Rank Free — スタッツ数字を白に */
  plainWhiteScore?: boolean;
  /** Pro Skin（Web `proSkinVariant`） */
  proSkinVariant?: ProfilePlanProBgVariant | null;
  proSkinIntensity?: RankingListProSkinIntensity;
  scoreSlot?: ReactNode;
  /** Web `hideListMeta` — VOL / 平均は出さず、国旗だけ出す */
  hideListMeta?: boolean;
  /** My Rank カード内 — リスト行の背景・下線・1位枠なし。配置だけ揃える */
  bare?: boolean;
  /** 4位以下にもグレー枠（メダル色は従来どおり優先） */
  frameFallback?: boolean;
  rankDisplayValue?: string;
  rankMuted?: boolean;
  /** My Rank カード — 順位の下に「/ 1,234」（その一覧の参加人数） */
  rankTotal?: number | null;
  /** Web `nameExtra` — 指定時は isPro バッジの代わりにこれを出す */
  nameExtra?: ReactNode;
  /** リザルト詳細の得点上位など — 行高を少し低く */
  compact?: boolean;
  /** スコア数字を大きくし、PTS 等を横並び */
  scoreInline?: boolean;
  metricTagOverride?: string | null;
  /** 12月月間など — 名前とスコアのあいだに現物のサムネ */
  prizeKind?: EventModalPrizeKind | null;
  listMetaAboveName?: boolean;
  metaLine?: string | null;
}) {
  const palette = cyberRankPalette(rank);
  const firstFrame = !bare && palette.firstPlaceFrame;
  const medalFrame = bare
    ? null
    : rankMedalFrameColor(rank) ??
      (frameFallback ? "rgba(148,163,184,0.38)" : null);
  const overrideTag = metricTagOverride?.trim() || "";
  const metricTag = overrideTag
    ? /[A-Za-z]/.test(overrideTag)
      ? overrideTag.toUpperCase()
      : overrideTag
    : cyberMetricTag(metric, language);
  const nameJa = hasJaScript(displayName);
  const nameFontSize = rankingFontSizePx(compact ? 13 : 15, displayName);
  const tagFontSize = rankingFontSizePx(
    scoreInline ? 9 : compact ? 7 : 8,
    metricTag
  );
  const dayDeltaText = formatListMetricDayDelta(metric, metricValueDelta);
  const dayDeltaFontSize = rankingFontSizePx(compact ? 9 : 10, dayDeltaText ?? "+0");
  const avatarSize = compact ? 36 : 44;
  const { crownStyle } = useRankingsCrownEntrance(
    animateCrown && rank === 1,
    pageKey,
    reduceMotion
  );
  const elevateContent = Boolean(medalFrame || proSkinVariant);
  /** 順位は列の中央ではなく左端。YOUR RANK と一覧で揃える */
  const rankFlushLeft = true;
  const rankLabel = rankingRankLabel(rank, rankDisplayValue);
  /**
   * 左寄せ。桁の右側の空きが 3 桁と 4 桁で揃うよう、文字幅＋同じ余白にする。
   * 4桁を広く取りすぎるとアイコンまで空き、3桁を狭くすると詰まる。
   */
  const rankColWidth =
    rankLabel.length >= 4
      ? compact
        ? 68
        : 84
      : rankLabel.length >= 3
        ? compact
          ? 52
          : 68
        : rankLabel.length >= 2
          ? compact
            ? 38
            : 48
          : compact
            ? 28
            : 34;
  const rankTotalLabel =
    typeof rankTotal === "number" && rankTotal > 0
      ? `/ ${rankTotal.toLocaleString("en-US")}`
      : null;
  const rankColWidthWithTotal = rankTotalLabel
    ? Math.max(rankColWidth, rankTotalLabel.length * 6 + 4)
    : rankColWidth;

  const listMetaNode =
    hideListMeta && !metaLine ? (
      countryCode ? (
        <ListRowMeta
          countryCode={countryCode}
          posts={0}
          metric={metric}
          avgRow={{}}
          flagOnly
        />
      ) : null
    ) : (
      <ListRowMeta
        countryCode={countryCode}
        posts={posts}
        metric={metric}
        avgRow={avgRow ?? {}}
        flagOnly={hideListMeta && !metaLine}
        lineText={metaLine}
      />
    );

  const body = (
    <View
      style={[
        styles.article,
        compact ? styles.articleCompact : null,
        bare ? styles.articleBare : null,
      ]}
    >
      {bare || proSkinVariant ? (
        proSkinVariant && !bare ? (
          <RankingListProSkinFxNative
            variant={proSkinVariant}
            intensity={proSkinIntensity}
          />
        ) : null
      ) : hideListMeta ? null : (
        <LinearGradient
          pointerEvents="none"
          colors={[
            "rgba(255,255,255,0.03)",
            "rgba(255,255,255,0.01)",
            "rgba(0,0,0,0.12)",
          ]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFillObject}
        />
      )}
      {medalFrame ? (
        <View
          pointerEvents="none"
          style={[styles.medalFrame, { borderColor: medalFrame }]}
        />
      ) : null}
      <View
        style={[
          styles.rowInner,
          compact ? styles.rowInnerCompact : null,
          firstFrame && (compact ? styles.rowInnerFirstCompact : styles.rowInnerFirst),
          elevateContent ? styles.contentAboveFx : null,
        ]}
      >
        <View
          style={[
            styles.rankCol,
            { width: rankColWidthWithTotal },
            compact ? styles.rankColCompact : null,
            rankOverline ? styles.rankColWithOverline : null,
            rankFlushLeft ? styles.rankColFlushLeft : null,
          ]}
        >
          {rankOverline ? (
            <Text
              style={[styles.rankOverline, rankFlushLeft ? styles.rankOverlineFlush : null]}
              numberOfLines={1}
            >
              {rankOverline}
            </Text>
          ) : null}
          <CyberRankNumberNative
            rank={rank}
            displayValue={rankDisplayValue}
            muted={rankMuted}
            compact={compact}
            flushLeft={rankFlushLeft}
            quiet
          />
          {rankTotalLabel ? (
            <Text style={styles.rankTotal} numberOfLines={1}>
              {rankTotalLabel}
            </Text>
          ) : null}
          <RankDeltaBadgeNative delta={rankDeltaPlaces} />
        </View>

        <View style={[styles.avatarCol, compact ? styles.avatarColCompact : null]}>
          {rank === 1 ? (
            <Animated.View
              style={[
                styles.crownRow,
                styles.crownOverlay,
                animateCrown ? crownStyle : null,
              ]}
            >
              <MaterialCommunityIcons
                name="crown"
                size={compact ? 12 : 14}
                color="#F4C542"
              />
              <Text style={[styles.plusLabel, compact ? styles.plusLabelCompact : null]}>
                +++
              </Text>
            </Animated.View>
          ) : null}
          <View
            style={[
              styles.avatarSquare,
              compact ? styles.avatarSquareCompact : null,
              styles.avatarRestBorder,
            ]}
          >
            <View style={styles.avatarCrop}>
              <RankingsAvatarNative
                photoURL={photoURL}
                label={displayName}
                size={avatarSize}
                square
              />
            </View>
          </View>
        </View>

        <View style={styles.mainCol}>
          {listMetaAboveName ? listMetaNode : null}
          <View style={styles.nameRow}>
            <Text
              style={[
                styles.name,
                {
                  fontSize: nameFontSize,
                  letterSpacing: 0.4,
                  fontFamily: nameJa
                    ? rankingNameFont(displayName)
                    : "Oxanium_600SemiBold",
                  fontWeight: nameJa ? "700" : "600",
                  textTransform: nameJa ? "none" : "uppercase",
                },
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {nameExtra != null
              ? nameExtra
              : (
                  <>
                    {isPro ? (
                      <ProCyberBadgeNative
                        compact
                        emphasized={bare || compact}
                      />
                    ) : null}
                  </>
                )}
          </View>
          {listMetaAboveName ? null : listMetaNode}
        </View>

        {prizeKind && !bare ? (
          <Image
            source={PRIZE_IMG[prizeKind]}
            style={styles.prizeThumb}
            resizeMode="cover"
            accessibilityLabel={PRIZE_A11Y[prizeKind]}
          />
        ) : null}

        <View
          style={[styles.scoreCol, scoreInline ? styles.scoreColInline : null]}
        >
          {scoreInline ? (
            <View style={styles.scoreInlineRow}>
              {scoreSlot ?? (
                <CyberRankingScoreNative
                  rank={rank}
                  metric={metric}
                  counted={counted}
                  plainWhite={plainWhiteScore}
                  compact={compact}
                  scoreInline
                />
              )}
              <Text
                style={[
                  styles.metricTag,
                  styles.metricTagInline,
                  {
                    fontSize: tagFontSize,
                    fontFamily: rankingTagFont(metricTag),
                  },
                ]}
                numberOfLines={1}
              >
                {metricTag}
              </Text>
            </View>
          ) : (
            <>
              {scoreSlot ?? (
                <CyberRankingScoreNative
                  rank={rank}
                  metric={metric}
                  counted={counted}
                  plainWhite={plainWhiteScore}
                  compact={compact}
                />
              )}
              <Text
                style={[
                  styles.metricTag,
                  {
                    fontSize: tagFontSize,
                    fontFamily: rankingTagFont(metricTag),
                  },
                ]}
                numberOfLines={1}
              >
                {metricTag}
              </Text>
            </>
          )}
          {dayDeltaText ? (
            <Text style={[styles.dayDelta, { fontSize: dayDeltaFontSize }]}>
              {dayDeltaText}
            </Text>
          ) : null}
        </View>
      </View>
      {bare ? null : (
        <View style={[styles.bottomBorder, elevateContent ? styles.contentAboveFx : null]} />
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        unstable_pressDelay={0}
        accessibilityRole="button"
        style={({ pressed }) => [pressed ? styles.rowPressed : null]}
      >
        {body}
      </Pressable>
    );
  }
  return body;
}

const styles = StyleSheet.create({
  article: {
    position: "relative",
    minHeight: 72,
    overflow: "hidden",
    marginBottom: 3,
  },
  articleCompact: {
    minHeight: 56,
  },
  articleBare: {
    marginBottom: 0,
    overflow: "visible",
  },
  contentAboveFx: {
    zIndex: 10,
  },
  medalFrame: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 6,
    borderWidth: 1.5,
  },
  rowPressed: {
    opacity: 0.96,
    transform: [{ scale: 0.99 }],
  },
  rowInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    zIndex: 1,
  },
  rowInnerCompact: {
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  rowInnerFirst: {
    zIndex: 10,
    /** 王冠を absolute にした分の上余白 — 順位とアバター中心を揃えたまま確保 */
    paddingTop: 22,
  },
  rowInnerFirstCompact: {
    paddingTop: 18,
  },
  rankCol: {
    width: 52,
    minHeight: 44,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  rankColCompact: {
    minHeight: 36,
  },
  rankColWithOverline: {
    height: undefined,
    minHeight: 44,
    gap: 6,
  },
  /** 順位は左寄せ。枠に食い込まないよう少し内側 */
  rankColFlushLeft: {
    alignItems: "flex-start",
    marginLeft: 6,
  },
  rankOverline: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 6.5,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontFamily: METRIC_FONT,
    textAlign: "center",
    marginBottom: 2,
  },
  rankOverlineFlush: {
    textAlign: "left",
    alignSelf: "flex-start",
  },
  rankTotal: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.4,
    fontFamily: METRIC_FONT,
    fontVariant: ["tabular-nums"],
    marginTop: -2,
  },
  avatarCol: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatarColCompact: {
    width: 36,
    height: 36,
  },
  crownRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
  },
  crownOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: "100%",
    marginBottom: 2,
    zIndex: 3,
  },
  plusLabel: {
    color: "#E8C56A",
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 1.2,
    fontFamily: METRIC_FONT,
  },
  plusLabelCompact: {
    fontSize: 6,
  },
  avatarSquare: {
    width: 44,
    height: 44,
    borderRadius: 4,
    borderWidth: 1,
    overflow: "visible",
  },
  avatarSquareCompact: {
    width: 36,
    height: 36,
  },
  avatarCrop: {
    width: "100%",
    height: "100%",
    borderRadius: 3,
    overflow: "hidden",
  },
  avatarRestBorder: {
    borderColor: "rgba(255,255,255,0.12)",
  },
  mainCol: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
  },
  name: {
    flexShrink: 1,
    color: CYBER_LIST_CYAN,
    fontWeight: "700",
    transform: [{ skewX: "-6deg" }],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    minWidth: 0,
  },
  flag: {
    width: 21,
    height: 14,
    borderRadius: 1,
    opacity: 0.8,
  },
  volText: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    fontFamily: METRIC_FONT,
  },
  avgText: {
    flexShrink: 1,
    color: "rgba(0,245,255,0.88)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    fontFamily: METRIC_FONT,
  },
  prizeThumb: {
    width: 32,
    height: 32,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "#0a0a10",
  },
  scoreCol: {
    alignItems: "flex-end",
    justifyContent: "center",
    minWidth: 72,
    paddingLeft: 4,
    paddingTop: 1,
    overflow: "visible",
  },
  scoreColInline: {
    minWidth: 88,
  },
  scoreInlineRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
  },
  scoreMainSkew: {
    transform: [{ skewX: "-6deg" }],
  },
  scoreMain: {
    fontWeight: "700",
    includeFontPadding: false,
  },
  metricTag: {
    marginTop: 4,
    color: CYBER_LIST_MAGENTA,
    fontWeight: "700",
    letterSpacing: 2,
    lineHeight: 14,
    includeFontPadding: false,
    textTransform: "uppercase",
  },
  metricTagInline: {
    marginTop: 0,
    letterSpacing: 1.4,
    lineHeight: 12,
  },
  dayDelta: {
    marginTop: 2,
    color: "#FFD65A",
    fontWeight: "800",
    lineHeight: 14,
    includeFontPadding: false,
    fontFamily: METRIC_FONT,
  },
  bottomBorder: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
});
