/**
 * Web `ResultCard` mobile dense 相当。リザルト一覧・プロフィール Result Drop 共用。
 */
import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
} from "react-native-reanimated";
import type { Language } from "../../../../../lib/i18n/language";
import { t as i18nT } from "../../../../../lib/i18n/t";
import { L, resolveLocalizedLang } from "../../../../../lib/i18n/localize";
import { resultWinStreakBadgeLabel } from "../../../../../lib/result/resultWinStreakBadgeLabel";
import { resolvePostListLeague } from "../../../../../lib/leagues";
import { resolveResultBadgeDisplay } from "../../../../../lib/result/resultBadge";
import { isResultPostLiveGame, isResultPostMatchStarted } from "../../../../../lib/result/resultLiveGame";
import { resolvePkScoreFromResultPost } from "../../../../../lib/games/pkScore";
import { getTeamAlias, splitTeamNameByLeague } from "../../utils/teamName";
import { auth } from "../../lib/firebase";
import { useResultCardLiveScore } from "../../../../../lib/result/useResultCardLiveScore";
import { useMatchScoreDisplayPrefsNative } from "../games/useMatchScoreDisplayPrefsNative";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import DeferredJerseyMarkNative from "../games/DeferredJerseyMarkNative";
import CountryFlagNative from "../games/CountryFlagNative";
import {
  isWcKnockoutGame,
  WcGroupStandingRecordLineNative,
  resolveWcGroupStageStandingForKnockoutDisplay,
  resolveWcResultCardGroupStanding,
  resolveWcGroupCodeLabel,
  WcMatchGoalScorersColumnNative,
  WcTeamFlagWithMetaNative,
  WcTeamNameMobileNative,
  WcGoalScorerResultRowNative,
  useWcGoalScorerResultNative,
  resolveWcMatchGoalScorersForDisplay,
  type WcGoalScorerPostLike,
} from "../games/legacyWcNativeShims";
import {
  MATCH_CARD_DISPLAY_FONT,
  MATCH_CARD_SCORE_FONT,
} from "../games/matchCardTypography";
import { resolveTeamJerseyPalette, resolveTeamPrimaryColor } from "../games/teamColors";
import { toCompactTeamName } from "../games/gameCardDisplayUtils";
import MatchPkResultLineNative from "../games/MatchPkResultLineNative";
import { useTeamRecordLineNative } from "../games/useTeamRecordLineNative";
import CornerMenuClusterNative from "../../ui/CornerMenuClusterNative";
import CyberChamferButtonNative from "../../ui/CyberChamferButtonNative";
import ShareBrandFrameSealNative from "../share/ShareBrandFrameSealNative";
import {
  captureViewAsPngNative,
  SHARE_CAPTURE_BG,
  shareImageUriNative,
} from "../share/shareImageNative";
import { cyberAlert } from "../../components/cyberAlert";
import { registerTutorialTarget, notifyTutorialTargetsChanged } from "../tutorial/tutorialMeasureNative";
import type { PostWithMillis } from "./nativeResultModel";
import { canDismissResultListPostNow } from "./nativeResultModel";
import ResultGlassShellNative from "./ResultGlassShellNative";
import MatchListLineFrameNative, {
  resultOutcomeLineFramePaint,
} from "../games/MatchListLineFrameNative";
import { roundLabelFromPost } from "../../../../../lib/result/buildResultCardFace";
import ResultHitCyberFrameNative from "./ResultHitCyberFrameNative";
import ResultPerfectCyberFrameNative from "./ResultPerfectCyberFrameNative";
import ResultStreakCyberFrameNative from "./ResultStreakCyberFrameNative";
import ResultMatchScoreLineNative from "./ResultMatchScoreLineNative";
import NbaTopScorerResultRowNative from "./NbaTopScorerResultRowNative";
import { resolveNbaTopScorerResultInfo } from "../../../../../lib/result/resolveNbaTopScorerResult";
import ResultOutcomeBadgesNative from "./ResultOutcomeBadgesNative";
import ResultStatRatingBarNative from "./ResultStatRatingBarNative";
import { RESULT_CYBER_FRAME_STROKE_WIDTH } from "./resultCyberFrameNativeMetrics";
import {
  DISPLAY_FONT,
  MOBILE_RESULT_CARD_GAP,
  MOBILE_RESULT_CARD_MAX_W,
  MOBILE_RESULT_JERSEY_SIZE,
  MOBILE_RESULT_JERSEY_WIDTH_SCALE,
  MOBILE_RESULT_MATCH_SIDE_SCORE_PAD,
  MOBILE_RESULT_STAT_LABEL_W,
  MOBILE_RESULT_STAT_ROW_GAP,
  MOBILE_RESULT_STAT_VALUE_W,
  NUMERIC_FONT,
  resultCardShellNative,
} from "./resultMobileUiNative";
import {
  RESULT_CARD_STAGGER_MS,
  useResultPostCardEntrance,
  type ResultStatRowEntranceMeta,
} from "./useResultHomeEntrance";
import { buildResultCardFaceModel } from "../../../../../lib/result/buildResultCardFace";
import { normalizeNbaTopScorerPick } from "../../../../../lib/nba/topScorer";
import { peekGameDocCacheForResult } from "../../../../../lib/result/resultDetailFirestoreCache";
import {
  ResultCardDesignFaceNative,
} from "./ResultCardDesignPreviewScreenNative";
import { useResultFaceMatchEntrance } from "./useResultFaceMatchEntrance";

/** MatchListLineFrame（非 flush）の上マージン = 子の上端から線枠上辺まで */
const RESULT_FRAME_EDGE_OFFSET = 14;
/** 上辺左のラウンドラベルと重ならない幅 */
const RESULT_SHARE_LOGO_W = 112;

const JERSEY_SIZE_RESULT = MOBILE_RESULT_JERSEY_SIZE;
const JERSEY_SIZE_RESULT_COMPACT = 40;
const JERSEY_WIDTH_SCALE = MOBILE_RESULT_JERSEY_WIDTH_SCALE;
const NUMERIC_FONT_FAMILY = NUMERIC_FONT;
const DISPLAY_FONT_FAMILY = DISPLAY_FONT;

const AnimatedResultCardPressable = Animated.createAnimatedComponent(Pressable);

const LEAGUE_LABEL: Record<string, string> = {
  nba: "NBA",
  bj: "B1",
  pl: "PL",
  j1: "J1",
  wc: "WC",
};

const LEAGUE_PILL_BG: Record<string, string> = {
  nba: "#1D428A",
  bj: "#C8102E",
  pl: "#3A0CA3",
  j1: "#E10600",
  wc: "#56042C",
};

function toNumber(v: unknown, fallback = 0) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const t = v.trim();
    if (t !== "") {
      const n = Number(t);
      if (Number.isFinite(n)) return n;
    }
  }
  return fallback;
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function toInt(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}

function isYellow10pt(v: unknown): boolean {
  const n = toNumber(v, NaN);
  return Number.isFinite(n) && n >= 7;
}

function isRedUpset(v: unknown): boolean {
  const n = toNumber(v, NaN);
  return Number.isFinite(n) && n > 0;
}

type StreakBadge = { label: string; tone: "silver" | "platinum" | "gold" };

function getStreakBadge(
  activeWinStreak: unknown,
  language: string | null | undefined
): StreakBadge | null {
  const v =
    typeof activeWinStreak === "number" && Number.isFinite(activeWinStreak)
      ? Math.floor(activeWinStreak)
      : 0;
  const label = resultWinStreakBadgeLabel(language, v);
  if (!label) return null;
  if (v >= 10) return { label, tone: "gold" };
  if (v >= 7) return { label, tone: "platinum" };
  return { label, tone: "silver" };
}

type ResultBadge = "hit" | "perfect" | "upset" | "miss" | "streak" | null;

function getMobileTeamName(
  league: "nba" | "bj" | "j1" | "pl" | "wc",
  rawName: string,
  l1: string,
  l2?: string
): string {
  if (league === "nba") return l2 || rawName;
  if (league === "pl") return getTeamAlias(rawName) ?? rawName;
  if (league === "wc") return rawName.trim().toUpperCase();
  return [l1, l2].filter(Boolean).join(" ");
}

function ResultPostCardNativeInner({
  post,
  language,
  nowMs,
  viewerUid,
  listEnterIndex,
  entranceEnabled,
  siblingOverlayOpen,
  onOpenDetail,
  onRequestDeleteConfirm,
  onRequestPredictEdit,
  pkScore: pkScoreProp = null,
  gameMarket = null,
  gameRoundMeta = null,
  compactSpacing = false,
  compactFace = false,
  spotlightPlayId = 0,
  tutorialTargetId,
}: {
  post: PostWithMillis;
  language: import("../../../../../lib/i18n/language").Language;
  nowMs: number;
  viewerUid: string | null;
  /** 一覧入場のスタッガー（試合一覧と同じ「浮き出し」入場） */
  listEnterIndex: number;
  /** 結果タブ初回表示のみ入場アニメを有効化 */
  entranceEnabled: boolean;
  /** 詳細オーバーレイ表示中は一覧の Skia FX を止めて GPU 負荷を下げる */
  siblingOverlayOpen?: boolean;
  onOpenDetail: (id: string) => void;
  /** Web 同様：カスタム削除確認モーダルを開く */
  onRequestDeleteConfirm?: (post: PostWithMillis) => void;
  /** Web `onRequestPredictEdit`（未接続時はペンを出さない） */
  onRequestPredictEdit?: (post: PostWithMillis) => void;
  /** プロフィール等 — カード下マージンを抑える */
  compactSpacing?: boolean;
  /** カード面の余白・文字を一段詰める（リザルト一覧・プロフィール Result Drop） */
  compactFace?: boolean;
  /** 0 より大きいと、今日の最初へ着地したカードを一度光らせる */
  spotlightPlayId?: number;
  pkScore?: { home: number; away: number } | null;
  /** games.marketBias / market 補完（marketMeta 未埋め込みの投稿向け） */
  gameMarket?: { homeRate: number; awayRate: number } | null;
  /** games.roundLabel / playoffRound 補完（旧投稿の MATCH 落ち向け） */
  gameRoundMeta?: {
    roundLabel?: string | null;
    playoffRound?: string | null;
    seasonRound?: string | number | null;
    seasonPhase?: string | null;
  } | null;
  /** チュートリアル穴測定（外枠マージンを含めないカード実寸） */
  tutorialTargetId?: string;
}) {
  const loc = resolveLocalizedLang(language);
  const resultCopy = i18nT(loc).results;
  const [cornerFabOpen, setCornerFabOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const captureRef = useRef<View>(null);

  useEffect(() => {
    if (!tutorialTargetId) return;
    return registerTutorialTarget(tutorialTargetId, () =>
      new Promise((resolve) => {
        const node = captureRef.current;
        if (!node) {
          resolve(null);
          return;
        }
        node.measureInWindow((x, y, width, height) => {
          if (width < 1 || height < 1) {
            resolve(null);
            return;
          }
          resolve({ x, y, width, height });
        });
      })
    );
  }, [tutorialTargetId]);
  const reduceMotionList = useReducedMotion() ?? false;
  const pauseListFx = Boolean(siblingOverlayOpen);

  const postStatus = typeof post.status === "string" ? post.status : "";
  const startAtMs =
    typeof post.startAtMillis === "number" && Number.isFinite(post.startAtMillis)
      ? post.startAtMillis
      : null;
  /** Web `ResultCard` の `isMatchStarted` と同じ */
  const isMatchStarted = isResultPostMatchStarted(
    { status: postStatus, startAtMillis: startAtMs },
    nowMs
  );

  const authorUid =
    typeof post.authorUid === "string" && post.authorUid.length > 0 ? post.authorUid : null;
  const callViewerUid = viewerUid ?? auth.currentUser?.uid ?? null;
  const othersCall = authorUid != null && authorUid !== callViewerUid;
  const gameId =
    typeof post.gameId === "string" && post.gameId.length > 0 ? post.gameId : null;
  const hasCornerTrash =
    Boolean(onRequestDeleteConfirm) && canDismissResultListPostNow(post, nowMs);
  const isPredictionFinalized = postStatus === "final";
  const hasCornerEdit = Boolean(
    viewerUid &&
      authorUid === viewerUid &&
      gameId &&
      !isPredictionFinalized &&
      onRequestPredictEdit
  );
  /** 共有は自分の投稿だけ（他人のカードにはメニューごと出さない）。編集・削除は条件付き */
  const showCornerControl = !othersCall;

  useEffect(() => {
    if (isMatchStarted || isPredictionFinalized) {
      if (!hasCornerTrash && !hasCornerEdit) setCornerFabOpen(false);
    }
  }, [
    isMatchStarted,
    isPredictionFinalized,
    hasCornerTrash,
    hasCornerEdit,
  ]);

  /** Web ResultCard の isLiveGame と同じ：開始〜確定まで LIVE */
  const showLiveMark = isResultPostLiveGame(
    { status: postStatus, startAtMillis: startAtMs },
    nowMs
  );

  const requestDeletePost = useCallback(() => {
    if (!onRequestDeleteConfirm) return;
    if (!canDismissResultListPostNow(post, Date.now())) return;
    setCornerFabOpen(false);
    onRequestDeleteConfirm(post);
  }, [onRequestDeleteConfirm, post]);

  const requestPredictEdit = useCallback(() => {
    if (!onRequestPredictEdit || !gameId) return;
    setCornerFabOpen(false);
    onRequestPredictEdit(post);
  }, [gameId, onRequestPredictEdit, post]);

  const leagueKey = resolvePostListLeague({
    league: post.league,
    gameId: post.gameId,
  });
  const pillText = LEAGUE_LABEL[leagueKey] ?? leagueKey.toUpperCase();
  const isWcCard = leagueKey === "wc";
  const { prefs: scorePrefs } = useMatchScoreDisplayPrefsNative(callViewerUid);
  const liveScore = useResultCardLiveScore({
    gameId,
    isNba: leagueKey === "nba",
    live: showLiveMark,
    showLiveScore: scorePrefs.showLiveScore,
    apiBaseUrl: getUniterzApiBaseUrl(),
    paused: pauseListFx,
  });
  const postStageMeta = post as PostWithMillis & {
    wcStage?: string | null;
    roundLabel?: string | null;
    knockout?: boolean | null;
  };
  const isWcKnockout =
    isWcCard &&
    isWcKnockoutGame({
      league: post.league,
      wcStage: postStageMeta.wcStage,
      roundLabel: postStageMeta.roundLabel,
      knockout: postStageMeta.knockout,
    });
  const isBasketballCard = leagueKey === "nba" || leagueKey === "bj";
  const listScoreDensity = isBasketballCard ? "listBasketball" : "list";
  const jerseySizeWc = compactFace ? JERSEY_SIZE_RESULT_COMPACT : JERSEY_SIZE_RESULT;
  const home = post.home as { name?: string; teamId?: string } | undefined;
  const away = post.away as { name?: string; teamId?: string } | undefined;
  const homeRecordLine = useTeamRecordLineNative(
    isWcCard ? home?.teamId : null,
    leagueKey
  );
  const awayRecordLine = useTeamRecordLineNative(
    isWcCard ? away?.teamId : null,
    leagueKey
  );
  const homeGroupStanding = useMemo(() => {
    if (!isWcCard) return null;
    return isWcKnockout
      ? resolveWcGroupStageStandingForKnockoutDisplay(home?.teamId, homeRecordLine)
      : resolveWcResultCardGroupStanding(home?.teamId, homeRecordLine);
  }, [isWcCard, isWcKnockout, home?.teamId, homeRecordLine]);
  const awayGroupStanding = useMemo(() => {
    if (!isWcCard) return null;
    return isWcKnockout
      ? resolveWcGroupStageStandingForKnockoutDisplay(away?.teamId, awayRecordLine)
      : resolveWcResultCardGroupStanding(away?.teamId, awayRecordLine);
  }, [isWcCard, isWcKnockout, away?.teamId, awayRecordLine]);
  const wcGroupCodeLabel = useMemo(
    () =>
      isWcCard
        ? resolveWcGroupCodeLabel(home?.teamId, away?.teamId)
        : null,
    [isWcCard, home?.teamId, away?.teamId]
  );
  const pred = post.prediction as
    | { score?: { home?: number; away?: number }; winner?: string }
    | undefined;
  const result = post.result as { home?: number; away?: number } | null | undefined;
  const stats = post.stats as Record<string, unknown> | undefined;
  const hadUpsetGame = Boolean(stats?.hadUpsetGame);

  const homeFallback = "#0ea5e9";
  const awayFallback = "#f43f5e";
  const homeColor = resolveTeamPrimaryColor(post.league, home, homeFallback);
  const awayColor = resolveTeamPrimaryColor(post.league, away, awayFallback);
  const homeJersey = resolveTeamJerseyPalette(post.league, home, homeColor);
  const awayJersey = resolveTeamJerseyPalette(post.league, away, awayColor);

  const [homeL1, homeL2] = splitTeamNameByLeague(leagueKey, home?.name ?? "");
  const [awayL1, awayL2] = splitTeamNameByLeague(leagueKey, away?.name ?? "");
  const homeName = getMobileTeamName(leagueKey, home?.name ?? "", homeL1, homeL2);
  const awayName = getMobileTeamName(leagueKey, away?.name ?? "", awayL1, awayL2);
  const homeCompact = isWcCard
    ? toCompactTeamName(leagueKey, home?.name ?? "")
    : homeName;
  const awayCompact = isWcCard
    ? toCompactTeamName(leagueKey, away?.name ?? "")
    : awayName;

  const ph = pred?.score?.home;
  const pa = pred?.score?.away;
  const hasPredictedScore = typeof ph === "number" && typeof pa === "number";

  const rh = result?.home;
  const ra = result?.away;
  const hasFinal = typeof rh === "number" && typeof ra === "number";
  const pkScore =
    pkScoreProp ?? resolvePkScoreFromResultPost(post as Record<string, unknown>);

  const wcMatchGoalScorers = useMemo(() => {
    if (!isWcCard || !hasFinal) return [];
    return resolveWcMatchGoalScorersForDisplay({
      league: "wc",
      isFinal: true,
      matchGoalScorersRaw: (post as { matchGoalScorers?: unknown }).matchGoalScorers,
      homeTeamId: home?.teamId,
      awayTeamId: away?.teamId,
    });
  }, [isWcCard, hasFinal, post, home?.teamId, away?.teamId]);

  const wcGoalScorer = useWcGoalScorerResultNative(post as WcGoalScorerPostLike);
  const nbaTopScorer = useMemo(
    () => resolveNbaTopScorerResultInfo(post as Parameters<typeof resolveNbaTopScorerResultInfo>[0]),
    [post]
  );

  const activeWinStreak =
    toInt((stats?.pointsV3Detail as { activeWinStreak?: number } | undefined)?.activeWinStreak) ??
    0;
  const streakBadge = getStreakBadge(activeWinStreak, loc);
  const {
    frameBadge: badge,
    outcomeBadge,
    showStreakBadge,
    stackBadges,
  } = resolveResultBadgeDisplay({
    stats,
    prediction: pred,
    result,
    upsetHit: Boolean(stats?.upsetHit),
    isWin:
      stats?.isWin === true ? true : stats?.isWin === false ? false : undefined,
    activeWinStreak,
  });

  const statRows = useMemo(() => {
    const upsetPoints = toNumber(stats?.upsetPoints, 0);
    const pointsV3 = toNumber(stats?.pointsV3, 0);
    return [
      {
        key: "upsetPoints" as const,
        label: resultCopy.upsetPointsLabel,
        value: upsetPoints,
        barMax: 10,
        format: (v: number) =>
          hadUpsetGame ? `${(Math.round(v * 10) / 10).toFixed(1)}` : "--",
      },
      {
        key: "pointsV3" as const,
        label: resultCopy.totalPointsLabel,
        value: pointsV3,
        barMax: 10,
        format: (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)}`,
      },
    ];
  }, [stats, resultCopy.upsetPointsLabel, resultCopy.totalPointsLabel, hadUpsetGame]);

  const statRowEntranceMeta = useMemo((): [
    ResultStatRowEntranceMeta,
    ResultStatRowEntranceMeta,
    ResultStatRowEntranceMeta,
  ] => {
    const metas = statRows.map((row) => {
      const cap = row.barMax;
      const ratio =
        row.key === "upsetPoints" && !hadUpsetGame
          ? 0
          : cap > 0
            ? clamp01(row.value / cap)
            : 0;
      return { skipBarGrow: ratio === 0 };
    });
    while (metas.length < 3) metas.push({ skipBarGrow: true });
    return metas.slice(0, 3) as [
      ResultStatRowEntranceMeta,
      ResultStatRowEntranceMeta,
      ResultStatRowEntranceMeta,
    ];
  }, [statRows, hadUpsetGame]);

  const entrance = useResultPostCardEntrance({
    rowIndex: listEnterIndex,
    /** チュートリアル穴は Reanimated の scaleY と測位が食い違うので入場モーションを切る */
    entranceEnabled: entranceEnabled && !pauseListFx,
    reduceMotion: reduceMotionList,
    badge,
    hasFinalScore: hasFinal,
    statRowMeta: statRowEntranceMeta,
  });
  const faceMotion = useResultFaceMatchEntrance({
    enabled: !reduceMotionList && entranceEnabled && !pauseListFx,
    drawDelayMs: listEnterIndex * RESULT_CARD_STAGGER_MS,
  });
  const detailSpinePressStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.pressed.value, [0, 1], [0.88, 1]),
    transform: [
      {
        translateX: interpolate(entrance.pressed.value, [0, 1], [0, 2]),
      },
    ],
  }));

  const frameStyle =
    badge === "upset"
      ? styles.cardFrameUpset
      : badge === "streak" && activeWinStreak >= 10
        ? styles.cardFrameStreakGold
        : badge === "streak" && activeWinStreak >= 7
          ? styles.cardFrameStreakPlatinum
          : badge === "streak"
            ? styles.cardFrameStreakSilver
            : badge === "perfect"
              ? styles.cardFramePerfect
            : badge === "hit"
              ? styles.cardFrameHit
              : badge === "miss"
                ? styles.cardFrameMiss
                : null;

  const shellOverflowStyle =
    cornerFabOpen && showCornerControl ? styles.cardShellOverflowVisible : null;

  const shellBorderColor =
    typeof (frameStyle as ViewStyle | null)?.borderColor === "string"
      ? ((frameStyle as ViewStyle).borderColor as string)
      : "rgba(255,255,255,0.10)";
  const shellStrokeWidth =
    badge === "hit" ||
    badge === "perfect" ||
    badge === "upset" ||
    badge === "streak"
      ? RESULT_CYBER_FRAME_STROKE_WIDTH
      : 1;
  const shellShadowStyle: ViewStyle | null = frameStyle
    ? {
        shadowColor: (frameStyle as ViewStyle).shadowColor,
        shadowOpacity: (frameStyle as ViewStyle).shadowOpacity,
        shadowRadius: (frameStyle as ViewStyle).shadowRadius,
        elevation: (frameStyle as ViewStyle).elevation,
      }
    : null;
  const roundLabel = roundLabelFromPost(
    post as unknown as Record<string, unknown>,
    gameRoundMeta
  );
  const lineFramePaint = resultOutcomeLineFramePaint(
    badge === "streak" ? "streak" : badge
  );

  const nbaScorerPick = useMemo(
    () =>
      leagueKey === "nba"
        ? normalizeNbaTopScorerPick(
            (post.prediction as { goalScorer?: unknown } | undefined)?.goalScorer
          )
        : null,
    [leagueKey, post.prediction]
  );
  // 一覧は matchup-detail を叩かない。game キャッシュがあれば名前・PICK UP を補完。
  const gameFromCache = useMemo(
    () =>
      peekGameDocCacheForResult(
        typeof post.gameId === "string" ? post.gameId : null
      ),
    [post.gameId]
  );
  const scorerFromGame = useMemo(() => {
    if (!nbaScorerPick || nbaScorerPick.name || !gameFromCache) return null;
    return {
      topScorerCandidates: gameFromCache.topScorerCandidates,
      leadingScorers: gameFromCache.leadingScorers,
    };
  }, [nbaScorerPick, gameFromCache]);

  const faceModel = useMemo(
    () =>
      buildResultCardFaceModel(
        {
          ...(post as Record<string, unknown>),
          id: post.id,
        },
        {
          ...(gameMarket
            ? {
                market: {
                  homeRate: gameMarket.homeRate,
                  awayRate: gameMarket.awayRate,
                },
              }
            : {}),
          gameMeta: {
            ...(gameRoundMeta ?? {}),
            ...(gameFromCache
              ? {
                  isPickup: gameFromCache.isPickup,
                  pickupWeekKey: gameFromCache.pickupWeekKey,
                }
              : {}),
          },
          ...(scorerFromGame?.topScorerCandidates
            ? { topScorerCandidates: scorerFromGame.topScorerCandidates }
            : {}),
          ...(scorerFromGame?.leadingScorers
            ? { leadingScorers: scorerFromGame.leadingScorers }
            : {}),
        }
      ),
    [post, gameMarket, gameRoundMeta, gameFromCache, scorerFromGame]
  );

  const waitNextPaint = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });

  const requestShare = useCallback(async () => {
    if (sharing) return;
    setCornerFabOpen(false);
    setSharing(true);
    try {
      await waitNextPaint();
      const uri = await captureViewAsPngNative(captureRef);
      const result = await shareImageUriNative(uri);
      if (result === "failed") {
        cyberAlert("", resultCopy.shareResultCardFailed);
      }
    } catch {
      cyberAlert("", resultCopy.shareResultCardFailed);
    } finally {
      setSharing(false);
    }
  }, [resultCopy.shareResultCardFailed, sharing]);

  const cornerCluster = showCornerControl ? (
        <View style={styles.leftActionCluster} pointerEvents="box-none">
          <CornerMenuClusterNative
            open={cornerFabOpen}
            onToggle={() => setCornerFabOpen((v) => !v)}
            menuLabel={resultCopy.openActions}
            horizontalFlyout="right"
            size="xs"
            dim={26}
            menuFrameWhite
            sideFlyout={
              <>
                <CyberChamferButtonNative
                  size="xs"
                  dim={26}
                  embedded
                  variant="share"
                  onPress={() => void requestShare()}
                  accessibilityLabel={resultCopy.shareMyResult}
                  disabled={sharing}
                />
                {hasCornerEdit ? (
                  <CyberChamferButtonNative
                    size="xs"
                    dim={26}
                    embedded
                    variant="edit"
                    onPress={requestPredictEdit}
                    accessibilityLabel={resultCopy.editPredictionAriaLabel}
                  />
                ) : null}
                {/* 左下に置くので下には開かない（次のカードに重なる） */}
                {hasCornerTrash ? (
                  <CyberChamferButtonNative
                    size="xs"
                    dim={26}
                    embedded
                    variant="delete"
                    onPress={requestDeletePost}
                    accessibilityLabel={resultCopy.removeFromList}
                  />
                ) : null}
              </>
            }
          />
        </View>
      ) : null;

  /** 新カード面（WC 以外）。判定前も含む */
  if (!isWcCard) {
    return (
      <View
        collapsable={false}
        onLayout={
          tutorialTargetId
            ? () => notifyTutorialTargetsChanged()
            : undefined
        }
        style={[
          styles.listRowOuter,
          compactSpacing ? styles.cardOuterCompact : styles.cardOuter,
        ]}
      >
      <Animated.View
        style={[styles.cardPressBleed, entrance.cardShellMotionStyle]}
      >
        <AnimatedResultCardPressable
          collapsable={false}
          delayPressIn={0}
          accessibilityRole="button"
          accessibilityLabel={L(loc, {
            ja: "リザルト詳細を開く",
            en: "Open result detail",
            ko: "결과 상세 열기",
            zh: "打开结果详情",
            es: "Abrir detalle del resultado",
            pt: "Abrir detalhe do resultado",
            fr: "Ouvrir le détail du résultat",
          })}
          style={styles.resultCardPressable}
          onPressIn={() => {
            entrance.pressed.value = reduceMotionList
              ? 1
              : withTiming(1, { duration: 90 });
          }}
          onPressOut={() => {
            entrance.pressed.value = reduceMotionList
              ? 0
              : withTiming(0, { duration: 160 });
          }}
          onPress={() => {
            if (cornerFabOpen) {
              setCornerFabOpen(false);
              return;
            }
            onOpenDetail(post.id);
          }}
        >
          <View style={styles.cardCaptureWrap}>
            <View
              ref={captureRef}
              collapsable={false}
              style={sharing ? styles.captureSurface : undefined}
              onLayout={
                tutorialTargetId
                  ? () => notifyTutorialTargetsChanged()
                  : undefined
              }
            >
              <ShareBrandFrameSealNative
                visible={sharing}
                align="end"
                edgeOffset={RESULT_FRAME_EDGE_OFFSET}
                logoWidth={RESULT_SHARE_LOGO_W}
              >
                <ResultCardDesignFaceNative
                  language={language}
                  face={faceModel}
                  frameGlow
                  showDetailTab={!sharing}
                  pickup={faceModel.isPickup}
                  live={showLiveMark && !pauseListFx && !sharing}
                  liveScore={liveScore}
                  deferJerseys
                  animateDraw={!reduceMotionList && entranceEnabled && !pauseListFx && !sharing}
                  drawDelayMs={listEnterIndex * RESULT_CARD_STAGGER_MS}
                  motion={faceMotion}
                  detailSpineStyle={detailSpinePressStyle}
                  topLabelAlign={sharing ? "start" : "center"}
                  compact={compactFace && !sharing}
                  othersCall={othersCall}
                  flashPlayId={spotlightPlayId}
                />
              </ShareBrandFrameSealNative>
            </View>
            {cornerCluster}
          </View>
        </AnimatedResultCardPressable>
      </Animated.View>
      </View>
    );
  }

  return (
    <View
      collapsable={false}
      onLayout={
        tutorialTargetId
          ? () => notifyTutorialTargetsChanged()
          : undefined
      }
      style={[
        styles.listRowOuter,
        compactSpacing ? styles.cardOuterCompact : styles.cardOuter,
      ]}
    >
    <Animated.View style={[styles.cardPressBleed, entrance.cardShellMotionStyle]}>
      <AnimatedResultCardPressable
        collapsable={false}
        delayPressIn={0}
        style={styles.resultCardPressable}
        onPressIn={() => {
          entrance.pressed.value = reduceMotionList
            ? 1
            : withTiming(1, { duration: 90 });
        }}
        onPressOut={() => {
          entrance.pressed.value = reduceMotionList
            ? 0
            : withTiming(0, { duration: 160 });
        }}
        onPress={() => {
          /** Web：FAB 外タップでメニューを閉じる（詳細は閉じた後のタップで） */
          if (cornerFabOpen) {
            setCornerFabOpen(false);
            return;
          }
          onOpenDetail(post.id);
        }}
      >
      <View style={styles.cardCaptureWrap}>
      <View
        ref={captureRef}
        collapsable={false}
        style={sharing ? styles.captureSurface : undefined}
      >
      <ShareBrandFrameSealNative
        visible={sharing}
        align="end"
        edgeOffset={RESULT_FRAME_EDGE_OFFSET}
        logoWidth={RESULT_SHARE_LOGO_W}
      >
      <MatchListLineFrameNative
        topLabel={roundLabel}
        topLabelAlign={sharing ? "start" : "center"}
        paint={lineFramePaint}
        animateDraw={!reduceMotionList && entranceEnabled && !pauseListFx}
        drawDelayMs={listEnterIndex * RESULT_CARD_STAGGER_MS}
        flashPlayId={spotlightPlayId}
      >
      <ResultGlassShellNative
        borderColor={shellBorderColor}
        strokeWidth={0}
        shellStyle={[styles.cardShell, shellShadowStyle]}
        overflowVisible={
          Boolean(shellOverflowStyle) || shellStrokeWidth > 1
        }
      >
        {(leagueKey !== "nba" && leagueKey !== "wc") ? (
        <View style={styles.cardBadgeOverlay} pointerEvents="none">
          <Animated.View style={[styles.cardBadgeLeague, entrance.subBadgesStyle]}>
            <View
              style={[
                styles.leaguePill,
                { backgroundColor: LEAGUE_PILL_BG[leagueKey] ?? "#334155" },
              ]}
            >
              <Text style={styles.leaguePillText}>{pillText}</Text>
            </View>
          </Animated.View>
        </View>
        ) : null}
        <Animated.View
          style={[styles.cardBadgeOutcomeAbsolute, entrance.hitMissBadgeStyle]}
          pointerEvents="none"
        >
          <ResultOutcomeBadgesNative
            badge={badge}
            outcomeBadge={outcomeBadge}
            showStreakBadge={showStreakBadge}
            stackBadges={stackBadges}
            streakBadge={streakBadge}
            activeWinStreak={activeWinStreak}
            showLiveMark={showLiveMark && !pauseListFx}
            hitBadgeSubtle
          />
        </Animated.View>
        <Animated.View style={[resultCardShellNative.body, entrance.cardBodyGateStyle]}>
          <View style={[styles.cardContent, compactFace && styles.cardContentCompact]}>
          <View style={[styles.matchArea, compactFace && styles.matchAreaCompact]}>
            <View style={styles.matchGrid}>
              <View style={[styles.sideCol, styles.sideColHome]}>
                <Animated.View
                  style={[
                    entrance.homeJerseyMarkStyle,
                    isWcCard ? styles.wcTeamStack : styles.flagStack,
                  ]}
                >
                  {isWcCard ? (
                    <WcTeamFlagWithMetaNative teamId={home?.teamId} knockout={isWcKnockout}>
                      <CountryFlagNative teamId={home?.teamId} variant="result" />
                    </WcTeamFlagWithMetaNative>
                  ) : (
                    <View
                      style={{ transform: [{ scaleX: JERSEY_WIDTH_SCALE }] }}
                    >
                      <DeferredJerseyMarkNative
                        accent={homeJersey.primary}
                        accentEnd={homeJersey.secondary}
                        size={jerseySizeWc}
                        density="coarse"
                      />
                    </View>
                  )}
                </Animated.View>
                <Animated.View style={entrance.homeTeamLabelStyle}>
                  {isWcCard ? (
                    <WcTeamNameMobileNative
                      name={homeCompact}
                      fit
                      containerStyle={styles.teamNameWcWrap}
                      style={[styles.teamName, styles.teamNameWc]}
                    />
                  ) : (
                    <Text style={styles.teamName} numberOfLines={1}>
                      {homeName}
                    </Text>
                  )}
                </Animated.View>
                {isWcCard && homeGroupStanding ? (
                  <WcGroupStandingRecordLineNative
                    standing={homeGroupStanding}
                    language={language}
                    textStyle={styles.teamRecordText}
                  />
                ) : null}
                {wcMatchGoalScorers.length > 0 ? (
                  <WcMatchGoalScorersColumnNative
                    scorers={wcMatchGoalScorers}
                    side="home"
                  />
                ) : null}
              </View>
              <View style={[styles.sideCol, styles.sideColAway]}>
                <Animated.View
                  style={[
                    entrance.awayJerseyMarkStyle,
                    isWcCard ? styles.wcTeamStack : styles.flagStack,
                  ]}
                >
                  {isWcCard ? (
                    <WcTeamFlagWithMetaNative teamId={away?.teamId} knockout={isWcKnockout}>
                      <CountryFlagNative teamId={away?.teamId} variant="result" />
                    </WcTeamFlagWithMetaNative>
                  ) : (
                    <View
                      style={{ transform: [{ scaleX: JERSEY_WIDTH_SCALE }] }}
                    >
                      <DeferredJerseyMarkNative
                        accent={awayJersey.primary}
                        accentEnd={awayJersey.secondary}
                        size={jerseySizeWc}
                        density="coarse"
                      />
                    </View>
                  )}
                </Animated.View>
                <Animated.View style={entrance.awayTeamLabelStyle}>
                  {isWcCard ? (
                    <WcTeamNameMobileNative
                      name={awayCompact}
                      fit
                      containerStyle={styles.teamNameWcWrap}
                      style={[styles.teamName, styles.teamNameWc]}
                    />
                  ) : (
                    <Text style={styles.teamName} numberOfLines={1}>
                      {awayName}
                    </Text>
                  )}
                </Animated.View>
                {isWcCard && awayGroupStanding ? (
                  <WcGroupStandingRecordLineNative
                    standing={awayGroupStanding}
                    language={language}
                    textStyle={styles.teamRecordText}
                  />
                ) : null}
                {wcMatchGoalScorers.length > 0 ? (
                  <WcMatchGoalScorersColumnNative
                    scorers={wcMatchGoalScorers}
                    side="away"
                  />
                ) : null}
              </View>
            </View>
            <View style={styles.centerScoreOverlay} pointerEvents="none">
              {wcGroupCodeLabel ? (
                <Text style={styles.groupCodeLabel} numberOfLines={1}>
                  {wcGroupCodeLabel}
                </Text>
              ) : null}
              <Animated.View style={entrance.predictedScoreStyle}>
                {hasPredictedScore ? (
                  <ResultMatchScoreLineNative
                    home={ph}
                    away={pa}
                    variant="predicted"
                    density={listScoreDensity}
                  />
                ) : (
                  <Text
                    style={[
                      styles.predictedScoreFallback,
                      isBasketballCard && styles.predictedScoreFallbackBasketball,
                    ]}
                  >
                    — – —
                  </Text>
                )}
              </Animated.View>
              {hasFinal ? (
                <Animated.View style={[entrance.finalScoreStyle, styles.finalScoreWrap]}>
                  <ResultMatchScoreLineNative
                    home={rh}
                    away={ra}
                    variant="final"
                    density={listScoreDensity}
                  />
                  {pkScore ? (
                    <MatchPkResultLineNative
                      pkScore={pkScore}
                      density="card"
                      wc={isWcCard}
                    />
                  ) : null}
                </Animated.View>
              ) : null}
            </View>
          </View>

          <View style={[styles.divider, compactFace && styles.dividerCompact]} />
          <View style={[styles.statBlock, compactFace && styles.statBlockCompact]}>
            {wcGoalScorer ? (
              <WcGoalScorerResultRowNative
                label={resultCopy.wcGoalScorerLabel}
                info={wcGoalScorer}
              />
            ) : null}
            {nbaTopScorer ? (
              <NbaTopScorerResultRowNative
                label={resultCopy.nbaTopScorerResultLabel}
                info={nbaTopScorer}
                compact
                homeTeamId={home?.teamId}
                awayTeamId={away?.teamId}
              />
            ) : null}
            {statRows.map((row, rowIndex) => {
              const cap = row.barMax;
              const ratio =
                row.key === "upsetPoints" && !hadUpsetGame
                  ? 0
                  : cap > 0
                    ? clamp01(row.value / cap)
                    : 0;
              const display = row.format(row.value);
              const valueStyle =
                row.key === "upsetPoints"
                  ? hadUpsetGame && isRedUpset(stats?.upsetPoints)
                    ? styles.statValueRed
                    : styles.statValueWhite
                  : isYellow10pt(stats?.pointsV3)
                    ? styles.statValueYellow
                    : styles.statValueWhite;
              const ri = rowIndex as 0 | 1 | 2;
              return (
                <View key={row.key} style={[styles.statRow, compactFace && styles.statRowCompact]}>
                  <Text style={styles.statLabel} numberOfLines={1}>
                    {row.label}
                  </Text>
                  <Animated.View
                    style={[styles.statBarRevealSlot, entrance.statBarSlotStyles[ri]]}
                  >
                    <ResultStatRatingBarNative ratio={ratio} size="sm" metricKey={row.key} />
                  </Animated.View>
                  <Animated.View style={entrance.statValueStyles[ri]}>
                    <Text style={[styles.statValue, valueStyle]}>{display}</Text>
                  </Animated.View>
                </View>
              );
            })}
          </View>
          </View>
        </Animated.View>
        {!pauseListFx && badge === "hit" ? (
          <ResultHitCyberFrameNative effectsActive={!pauseListFx} />
        ) : null}
        {!pauseListFx && badge === "perfect" ? (
          <ResultPerfectCyberFrameNative effectsActive={!pauseListFx} />
        ) : null}
        {!pauseListFx && badge === "streak" ? (
          <ResultStreakCyberFrameNative
            activeWinStreak={activeWinStreak}
            effectsActive={!pauseListFx}
          />
        ) : null}
      </ResultGlassShellNative>
      </MatchListLineFrameNative>
      </ShareBrandFrameSealNative>
      </View>

      {cornerCluster}
      </View>
      </AnimatedResultCardPressable>
    </Animated.View>
    </View>
  );
}

function clockSensitiveKey(
  post: PostWithMillis,
  nowMs: number
): string {
  const status = typeof post.status === "string" ? post.status : "";
  if (status === "final") return "final";
  return [
    isResultPostMatchStarted(
      {
        status,
        startAtMillis:
          typeof post.startAtMillis === "number" ? post.startAtMillis : null,
      },
      nowMs
    )
      ? "1"
      : "0",
    isResultPostLiveGame(
      {
        status,
        startAtMillis:
          typeof post.startAtMillis === "number" ? post.startAtMillis : null,
      },
      nowMs
    )
      ? "1"
      : "0",
    canDismissResultListPostNow(post, nowMs) ? "1" : "0",
  ].join("|");
}

const ResultPostCardNative = memo(
  ResultPostCardNativeInner,
  (prev, next) => {
    if (prev.post !== next.post) return false;
    if (prev.language !== next.language) return false;
    if (prev.viewerUid !== next.viewerUid) return false;
    if (prev.listEnterIndex !== next.listEnterIndex) return false;
    if (prev.entranceEnabled !== next.entranceEnabled) return false;
    if (prev.siblingOverlayOpen !== next.siblingOverlayOpen) return false;
    if (prev.compactSpacing !== next.compactSpacing) return false;
    if (prev.compactFace !== next.compactFace) return false;
    if ((prev.spotlightPlayId ?? 0) !== (next.spotlightPlayId ?? 0)) return false;
    if (prev.tutorialTargetId !== next.tutorialTargetId) return false;
    if (prev.pkScore !== next.pkScore) return false;
    if (prev.gameMarket !== next.gameMarket) return false;
    if (prev.gameRoundMeta !== next.gameRoundMeta) return false;
    if (prev.onOpenDetail !== next.onOpenDetail) return false;
    if (prev.onRequestDeleteConfirm !== next.onRequestDeleteConfirm) return false;
    if (prev.onRequestPredictEdit !== next.onRequestPredictEdit) return false;
    if (prev.nowMs !== next.nowMs) {
      if (
        clockSensitiveKey(prev.post, prev.nowMs) !==
        clockSensitiveKey(next.post, next.nowMs)
      ) {
        return false;
      }
    }
    return true;
  }
);

export default ResultPostCardNative;

const styles = StyleSheet.create({
  listRowOuter: {
    width: "100%",
    overflow: "visible",
  },
  cardOuter: {
    marginBottom: MOBILE_RESULT_CARD_GAP,
    maxWidth: MOBILE_RESULT_CARD_MAX_W,
    alignSelf: "center",
    width: "100%",
  },
  resultCardPressable: {
    flexShrink: 0,
    position: "relative",
    overflow: "visible",
  },
  /**
   * 押下の scale はレイアウト枠で子を切る。
   * 左辺 PICK UP（translateX -8）を枠の中に収めて切らない。
   */
  cardPressBleed: {
    marginLeft: -14,
    paddingLeft: 14,
    overflow: "visible",
  },
  cardShell: {
    position: "relative",
    overflow: "hidden",
    flexShrink: 0,
  },
  /** Web モバイル `ResultCard` の contentPad（px-2 pb-2 pt-9） */
  cardPressableBody: {
    position: "relative",
    zIndex: 1,
    paddingHorizontal: 8,
    paddingTop: 36,
    paddingBottom: 8,
  },
  /** Web モバイル：左上リーグ */
  cardBadgeOverlay: {
    position: "absolute",
    left: 0,
    top: 6,
    zIndex: 22,
    paddingLeft: 8,
  },
  cardBadgeLeague: {
    maxWidth: 160,
  },
  /** Web `absolute top-1.5 right-11` — HIT 等（メニューと分離） */
  cardBadgeOutcomeAbsolute: {
    position: "absolute",
    top: 6,
    right: 8,
    zIndex: 22,
    maxWidth: "68%",
    alignItems: "flex-end",
  },
  /** メニュー展開でフライアウトがはみ出すときのクリップ解除（Web と同様） */
  cardShellOverflowVisible: {
    overflow: "visible",
  },
  cardCaptureWrap: {
    position: "relative",
    overflow: "visible",
  },
  /**
   * 共有キャプチャ時 — 透明を白落ちさせない。
   * 左の縦ラベルと上辺ラベルは枠の外にはみ出すので、余白がないと PNG で切れる。
   */
  captureSurface: {
    backgroundColor: SHARE_CAPTURE_BG,
    paddingTop: 6,
    paddingBottom: 10,
    paddingLeft: 14,
    paddingRight: 8,
  },
  /** 左上：線枠内側。フライアウトは右へ展開 */
  /** 左上は連勝タグがあるので左下（右下の DETAIL と同じ高さ） */
  leftActionCluster: {
    position: "absolute",
    bottom: 8,
    left: 10,
    zIndex: 60,
    overflow: "visible",
  },
  cardFrameUpset: {
    borderColor: "rgba(254,226,226,0.95)",
    shadowColor: "rgba(248,113,113,1)",
    shadowOpacity: 0.7,
    shadowRadius: 18,
  },
  cardFrameStreakSilver: {
    borderColor: "rgba(248,250,252,0.92)",
    shadowColor: "rgba(226,232,240,1)",
    shadowOpacity: 0.62,
    shadowRadius: 18,
  },
  cardFrameStreakPlatinum: {
    borderColor: "rgba(207,250,254,0.95)",
    shadowColor: "rgba(34,211,238,1)",
    shadowOpacity: 0.7,
    shadowRadius: 20,
  },
  cardFrameStreakGold: {
    borderColor: "rgba(254,243,199,0.95)",
    shadowColor: "rgba(251,191,36,1)",
    shadowOpacity: 0.72,
    shadowRadius: 22,
  },
  cardFrameHit: {
    borderColor: "rgba(254,243,199,0.92)",
    shadowColor: "rgba(251,191,36,1)",
    shadowOpacity: 0.72,
    shadowRadius: 18,
  },
  cardFramePerfect: {
    borderColor: "rgba(237,233,254,0.95)",
    shadowColor: "rgba(167,139,250,1)",
    shadowOpacity: 0.7,
    shadowRadius: 18,
  },
  cardFrameMiss: {
    borderColor: "rgba(107,114,128,0.55)",
    shadowColor: "rgba(100,116,139,0.35)",
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  cardContent: {
    position: "relative",
    zIndex: 2,
    paddingTop: 0,
  },
  /** リーグ略称スロット（Web `ResultLeagueBadge` compact） */
  leagueLabelSlot: {
    marginTop: 0,
    marginLeft: 0,
  },
  leaguePill: {
    marginTop: 0,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  leaguePillText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fff",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontFamily: MATCH_CARD_DISPLAY_FONT,
  },
  matchArea: {
    position: "relative",
    marginTop: 0,
    minHeight: 88,
  },
  matchAreaCompact: {
    minHeight: 72,
  },
  cardContentCompact: {
    paddingTop: 0,
  },
  dividerCompact: {
    marginTop: 4,
  },
  statBlockCompact: {
    marginTop: 2,
    gap: 4,
  },
  statRowCompact: {
    paddingVertical: 0,
  },
  matchGrid: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  sideCol: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  flagStack: {
    alignItems: "center",
  },
  sideColHome: {
    paddingTop: 0,
    paddingRight: MOBILE_RESULT_MATCH_SIDE_SCORE_PAD,
  },
  sideColAway: {
    paddingTop: 0,
    paddingLeft: MOBILE_RESULT_MATCH_SIDE_SCORE_PAD,
  },
  wcTeamStack: {
    alignItems: "center",
    width: 88,
  },
  centerScoreOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 14,
    alignItems: "center",
    zIndex: 10,
    maxWidth: "100%",
    paddingHorizontal: 4,
  },
  teamName: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(248,250,252,0.95)",
    letterSpacing: 0.6,
    fontFamily: "Oxanium_600SemiBold",
    textAlign: "center",
    width: "100%",
    textTransform: "uppercase",
    includeFontPadding: false,
    transform: [{ skewX: "-6deg" }],
  },
  teamRecordText: {
    marginTop: 2,
    fontSize: 10,
    letterSpacing: 0.4,
    color: "rgba(248,250,252,0.6)",
    textAlign: "center",
  },
  teamNameWcWrap: {
    width: 88,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  teamNameWc: {
    width: 88,
    maxWidth: 88,
    alignSelf: "center",
    fontSize: 13,
    lineHeight: 15,
    paddingTop: 0,
    letterSpacing: 0.35,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  predictedScoreFallback: {
    fontSize: 30,
    lineHeight: 32,
    fontWeight: "700",
    color: "rgba(255,255,255,0.85)",
    fontFamily: MATCH_CARD_SCORE_FONT,
    textAlign: "center",
  },
  predictedScoreFallbackBasketball: {
    fontSize: 20,
    lineHeight: 22,
    letterSpacing: -0.5,
  },
  finalScoreWrap: {
    marginTop: 3,
  },
  groupCodeLabel: {
    marginBottom: 6,
    maxWidth: "100%",
    fontSize: 18,
    lineHeight: 18,
    fontFamily: DISPLAY_FONT_FAMILY,
    letterSpacing: 5,
    color: "#FFFFFF",
    textAlign: "center",
    textTransform: "uppercase",
  },
  divider: {
    marginTop: 6,
    marginBottom: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.14)",
  },
  statBlock: {
    marginTop: 4,
    gap: 6,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: MOBILE_RESULT_STAT_ROW_GAP,
    paddingVertical: 2,
  },
  /** Skia バーを左基点で scaleX 表示（親の overflow でクリップ） */
  statBarRevealSlot: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    alignItems: "flex-start",
  },
  statLabel: {
    width: MOBILE_RESULT_STAT_LABEL_W,
    flexShrink: 0,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
  },
  statValue: {
    width: MOBILE_RESULT_STAT_VALUE_W,
    flexShrink: 0,
    textAlign: "right",
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "700",
    fontFamily: NUMERIC_FONT_FAMILY,
    fontVariant: ["tabular-nums"],
  },
  statValueWhite: {
    color: "rgba(255,255,255,0.95)",
  },
  statValueYellow: {
    color: "rgba(253,224,71,0.95)",
  },
  statValueRed: {
    color: "rgba(248,113,113,0.95)",
  },

  cardOuterCompact: {
    marginBottom: 0,
    maxWidth: MOBILE_RESULT_CARD_MAX_W,
    alignSelf: "center",
    width: "100%",
  },
});
