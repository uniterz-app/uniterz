import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from "react";
import { openProSubscribeNative } from "../../navigation/navigationRef";
import { cyberAlert } from "../../components/cyberAlert";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { GamesStackParamList } from "../../navigation/types";
import { GestureDetector } from "react-native-gesture-handler";
import FirstRunSetupModalNative from "../auth/FirstRunSetupModalNative";
import {
  clearFirstRunSetupPendingNative,
  readFirstRunSetupPendingNative,
} from "../auth/firstRunSetupNative";
import { markPushPermissionPrimerDismissedNative } from "../../notifications/pushPermissionPrimerNative";
import { registerNativePushTokenFlow } from "../../notifications/registerPushTokenNative";
import {
  AppState,
  InteractionManager,
  Platform, Pressable, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ListRenderItemInfo,
} from "react-native";
import { SkeletonScanNative } from "../../components/SkeletonScanNative";
import Animated, {
  FadeIn,
  FadeOut,
  useReducedMotion,
} from "react-native-reanimated";
import { useBottomTabBarInsets } from "../../navigation/useBottomTabBarInsets";
import { doc, getDoc } from "firebase/firestore";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { nativeBlurViewExtraProps } from "../../ui/nativeBlurProps";
import { colors, radius, spacing, typography } from "../../theme/tokens";
import { toDateKeyInTimeZone } from "../../utils/date";
import {
  parseDateKeyInTimeZone,
  shiftCalendarMonthStart,
} from "../../../../../lib/time/zonedTime";
import { fetchMonthHasGames } from "../../../../../lib/games/fetchMonthHasGames";
import {
  adjacentMonthsHaveGameDays,
  firstGameDayKeyInMonth,
} from "../../../../../lib/games/gameDayIndex";
import { useGameDayIndex } from "../../../../../lib/games/useGameDayIndex";
import { useTeamGameDayKeys } from "../../../../../lib/games/useTeamGameDayKeys";
import { favoriteTeamGamesFirst } from "../../../../../lib/games/favoriteTeamGamesFirst";
import { getTeamPrimaryColor } from "../../../../../lib/team-colors";
import { useMyNbaFavoritesNative } from "../profile/useMyNbaFavoritesNative";
import { useGameDayCounts } from "../../../../../lib/games/useGameDayCounts";
import { GAME_SCHEDULE_SEASON } from "../../../../../lib/games/gameScheduleSeason";
import {
  fetchNearestGameDayToLocalDay,
  pickNearestDateKey,
} from "../../../../../lib/games/fetchNextGameDayAfter";
import {
  clearScheduleMyPostsAbsent,
  mergeScheduleMyPostsCache,
  missingScheduleMyPostGameIds,
  peekScheduleMyPosts,
  unknownScheduleMyPostGameIds,
  type ScheduleMyPostsMap,
} from "../../../../../lib/games/scheduleMyPostsCache";
import { useScheduleMyPostsPersistNative } from "./useScheduleMyPostsPersistNative";
import { isLocalOnlyScheduleGameId } from "../../../../../lib/games/localOnlyScheduleGameId";
import {
  resolveGameLiveMeta,
  resolveGameScore,
  resolveGameStartAt,
  resolveGameStatus,
  resolveGameTeamName,
  resolvePkScore,
} from "@uniterz/shared";
import { splitTeamNameByLeague, getTeamAlias } from "../../utils/teamName";
import {
  compactNbaCardNickname,
  NBA_TEAM_NAME_BY_ID,
} from "../../../../../lib/nba-team-names";
import { auth, db } from "../../lib/firebase";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import { useNativeUserLanguageFromAuth } from "../../hooks/useNativeUserLanguage";
import {
  type NativeGameRow,
  type SupportedLeague,
  gameCountsByDateKeyFromRows,
  useTodayGames,
} from "./useTodayGames";
import {
  resolveTeamJerseyPalette,
  resolveMatchupUiAccents,
  resolveTeamPrimaryColor,
} from "./teamColors";
import PredictModal, {
  type PredictModalMatchPreview,
  type PredictModalScheduleMeta,
  type PredictModalWcGoalScorer,
  type PredictToolsTab,
} from "./PredictModal";
import { useNativeUserPlan } from "../../hooks/useNativeUserPlan";
import ResultFeedBannerNative from "../ads/ResultFeedBannerNative";
import {
  RESULT_FEED_ADS_ENABLED,
  shouldInsertResultFeedAdAfter,
} from "../ads/resultFeedAdPlacementNative";
import { buildPredictModalMergedFinalPreview } from "./buildPredictModalMergedFinal";
import {
  createPredictionPostApi,
  createPredictionPostsBatchApi,
  getUniterzApiBaseUrl,
  PredictionApiError,
  updatePredictionPostApi,
} from "./submitPredictionApi";
import { fetchMyPostsForGameIdsNative } from "../../lib/myPostsApiNative";
import PredictNextGameNativeModal from "./PredictNextGameNativeModal";
import PostPredictSponsorModalNative from "./predict/PostPredictSponsorModalNative";
import PredictOverlaySubmitButtonNative from "./PredictOverlaySubmitButtonNative";
import {
  CyberSlantedTabBarNative,
  CyberSlantedTabNative,
} from "../rankings/CyberSlantedTabNative";
import CyberHelpMarkNative from "../../ui/CyberHelpMarkNative";
import { CyberHelpOverlayNative } from "../../ui/CyberSubpageShellNative";
import {
  batchPredictRowFromGame,
  buildBatchPredictItems,
  keepSingleBatchGameDay,
} from "../../../../../lib/predict/batchPredict";
import { batchPredictCopy } from "../../../../../lib/predict/batchPredictCopy";
import { nbaAskCopy } from "../../../../../lib/nba/ask/nbaAskCopy";
import BatchDayEntryNative, {
  type BatchDayEntryRow,
} from "./BatchDayEntryNative";
import { isNbaPickupGame } from "../../../../../lib/nba/isPickupGame";
import { fetchLeagueTeamStats } from "../../../../../lib/nba/leagueTeamStats/fetchLeagueTeamStatsClient";
import {
  broadcastDeckTitleForNextModal,
  scoreboardTeamLabelForNextModal,
} from "./predictNextGameModalLabels";
import {
  isPlayoffStyleGameCard,
  parseSeriesStandingFromRaw,
} from "../../../../../lib/games/playoffSeriesUi";
import GameDetailModal from "./GameDetailModal";
import ResultDetailScreen from "../results/ResultDetailScreen";
import {
  readEditModeHintShown,
  writeEditModeHintShown,
} from "./predictEditModeHintPrefs";
import {
  readPredictNextGameModalSkip,
  writePredictNextGameModalSkip,
} from "./predictNextGameModalPrefs";
import { scheduleAfterPredictModalDismissed } from "./scheduleAfterPredictModalDismissed";
import { useTrackViewNative } from "../../analytics/useTrackViewNative";
import { predictAnalyticsPath } from "../../analytics/appAnalyticsNative";
import { requestPushPermissionPrimerAfterPredict } from "../../notifications/requestPushPermissionPrimerNative";
import {
  GameCardListEmpty,
  GameCardListRow,
  type GameCardListProps,
} from "./GameCardList";
import { WowDevGamesListInsertNative } from "./predict/WowDevListInsertNative";
import {
  ScrollVisibilityProvider,
  useScrollVisibilityOnScroll,
} from "./ScrollVisibilityNative";
import { resolveTutorialPickupGameId } from "../../../../../lib/tutorial/tutorialPickupGame";
import TutorialLiveCoachNative from "../tutorial/TutorialLiveCoachNative";
import TutorialWelcomeWorldCameraNative from "../tutorial/TutorialWelcomeWorldCameraNative";
import TutorialLiveHostNative from "../tutorial/TutorialLiveHostNative";
import { scheduleAndroidOwnProfileTabWarm } from "../profile/scheduleAndroidOwnProfileTabWarm";
import { markGamesFirstPaintReady } from "../../bootstrap/gamesFirstPaintGateNative";
import { registerTutorialScrollHost } from "../tutorial/tutorialMeasureNative";
import {
  clearTutorialLivePickNative,
} from "../tutorial/tutorialLivePickNative";
import {
  fetchAppTutorialSeenNative,
  markAppTutorialSeenNative,
  readAppTutorialSeenNative,
} from "../tutorial/tutorialSeenNative";
import {
  markTutorialPageTipSeenNative,
  readTutorialPageTipSeenNative,
} from "../tutorial/tutorialPageTipsNative";
import { tutorialSkipConfirmProps } from "../../../../../lib/tutorial/tutorialSkipConfirmProps";
import {
  getTutorialLivePhaseNativeMemory,
  readTutorialLivePhaseNative,
  subscribeTutorialLivePhaseNative,
  writeTutorialLivePhaseNative,
  type TutorialLivePhase,
} from "../tutorial/tutorialLivePhaseNative";
import FirstPostUnitModalNative from "../tutorial/FirstPostUnitModalNative";
import {
  markFirstPostUnitPendingNative,
  takeFirstPostUnitPendingNative,
} from "../tutorial/firstPostUnitNative";
import {
  hasProPickFirstFreeNoticeSeenNative,
  markProPickFirstFreeNoticeSeenNative,
} from "./predict/proPickFirstFreeNoticeNative";
import { requestProPickUnlock } from "../../../../../lib/nba/predict/proPickUnlockApi";
import { markProPickUnlockConfirmed } from "./predict/proPickAdSessionNative";
import { subscribeTutorialRestartNative, consumeTutorialRestartTokenNative, subscribeTutorialClearedNative, requestTutorialClearedNative } from "../tutorial/tutorialRestartEventsNative";
import { setTutorialHorizonSubstepNative } from "../tutorial/tutorialHorizonSubstepNative";
import {
  hydrateTutorialLiveTrackNative,
  setTutorialLiveTrackNative,
} from "../tutorial/tutorialLiveTrackNative";
import { setTutorialWelcomeHandoffNative } from "../tutorial/tutorialWelcomeHandoffNative";
import { tutorialSelectPredictToolsTab } from "../tutorial/tutorialPredictToolsBridgeNative";
import { TUTORIAL_NBA_GAME_ID } from "../../../../../lib/tutorial/tutorialNbaRawGame";
import { setTutorialWelcomeChromeHidden, setTutorialWelcomeBrandHidden } from "../../../../../lib/tutorial/tutorialWelcomeChrome";
import { setTutorialRestartCover } from "../../../../../lib/tutorial/tutorialRestartCover";
import { getTutorialWelcomeIntroSession } from "../../../../../lib/tutorial/tutorialWelcomeSkipIntro";
import type { TutorialWelcomeFlyDest } from "../../../../../lib/tutorial/tutorialMotion";
import { tutorialWelcomeBriefingProps } from "../../../../../lib/tutorial/tutorialWelcomeAudience";
import {
  getTutorialWelcomeAudienceNativeMemory,
  setTutorialWelcomeAudienceNative,
  type TutorialWelcomeAudience,
} from "../tutorial/tutorialWelcomeAudienceNative";
import {
  TUTORIAL_GAMES_FIRST_SUBSTEP,
  isTutorialGamesSubstep,
  isTutorialOnGamesHome,
  nextTutorialGamesSubstep,
} from "../../../../../lib/tutorial/tutorialGamesSubsteps";
import { t as i18nT } from "../../../../../lib/i18n/t";
import {
  DATE_LOCALE,
  normalizeLanguage,
  type Language,
} from "../../../../../lib/i18n/language";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { MainTabParamList } from "../../navigation/types";
import {
  resolveNativeSeriesLabel,
  resolveNativeSeriesPair,
} from "./resolveNativeSeriesStanding";
import { getGamesTexts, toNativeGamesLanguage } from "./gamesI18n";
import {
  parsePreferredLeague,
  preferredLeagueToGamesLeague,
} from "../../../../../lib/user/preferredLeague";
import {
  normalizeWcGoalScorerPick,
  isWcGoalScorerPickValidForPredictedScore,
  resolveWcBroadcastLabels,
  isWcKnockoutGame,
  getWcSquadPlayer,
  WC_DEFAULT_SEASON,
  type GoalScorerPick as WcGoalScorerPick,
} from "./legacyWcNativeShims";
import {
  normalizeNbaTopScorerPick,
  type NbaTopScorerPick,
} from "../../../../../lib/nba/topScorer";
import {
  buildClientPredictionPayload,
  validateClientPrediction,
  type ClientPredictionValidationCode,
} from "../../../../../lib/predict/clientPredictionSubmit";
import { findNextUnpredictedScheduledGameInList } from "../../../../../lib/games/nextPredictGame";
import { useSeasonPredictPending } from "../../../../../lib/predict/useSeasonPredictPending";
import { isPreseasonPredictNoticeTarget } from "../../../../../lib/predict/preseasonPredictNotice";
import PreseasonPredictNoticeModalNative, {
  readPreseasonPredictNoticeSeenNative,
  writePreseasonPredictNoticeSeenNative,
} from "./PreseasonPredictNoticeModalNative";
import { SEASON_PREDICT_INVITE_DELAY_MS } from "../../../../../lib/predict/seasonPredictInvite";
import { isSeasonPredictLastCallWindow } from "../../../../../lib/predict/seasonPredictLastCall";
import {
  claimLaunchPromptSlot,
  releaseLaunchPromptSlot,
  subscribeLaunchPromptSlotFree,
} from "../../../../../lib/launch/launchPromptSlot";
import DayCompleteInviteModalNative, {
  readDayCompleteInviteSeenNative,
  writeDayCompleteInviteSeenNative,
} from "../referral/DayCompleteInviteModalNative";
import ProLeagueUpsellModalNative, {
  readProLeagueUpsellDueNative,
  writeProLeagueUpsellShownNative,
} from "./ProLeagueUpsellModalNative";
import SeasonPredictInviteModalNative, {
  readSeasonPredictInviteSeenNative,
  readSeasonPredictLastCallSeenNative,
  writeSeasonPredictInviteSeenNative,
  writeSeasonPredictLastCallSeenNative,
} from "./SeasonPredictInviteModalNative";
import { invalidateResultPostsListCache } from "../../../../../lib/result/resultPostsListCache";
import { subscribeScheduleMyPostDeleted } from "../../../../../lib/games/scheduleMyPostSyncEvents";
import { resolveGameMarketBiasDisplay, readGamePredictorCount } from "../../../../../lib/predict/gameMarketDistribution";
import {
  marginPickPercents,
  readMarginPickCounts,
} from "../../../../../lib/predict/marginPickCounts";
import type { GameCardCenterBlock } from "./gameCardCenterTypes";
import { formatTeamRecordForCard } from "./teamRecordDisplay";
import { useTeamRecordMap } from "./useTeamRecordMap";
import GamesRightEdgeTabsNative from "./GamesRightEdgeTabsNative";
import NbaStatsWindowCoachNative from "./stats/NbaStatsWindowCoachNative";
import ProfileBackEdgeHandleNative from "../profile/ProfileBackEdgeHandleNative";
import { useTodayUniterzUnreadNative } from "./stats/useTodayUniterzUnreadNative";
import { TODAY_UNITERZ_POLL_MS } from "../../../../../lib/rankings/dailyScoreLeaders/todayUniterzUnread";
import { useTradeBuzzUnreadNative } from "./predict/buzz/useTradeBuzzUnreadNative";
import { fetchPublicGameDoc } from "../../../../../lib/games/fetchPublicGameDoc";
import UniterzBrandShelfNative from "../UniterzBrandShelfNative";
import GamesHeaderFilterButtonNative from "./GamesHeaderFilterButtonNative";
import GamesCalendarSheetNative from "./GamesCalendarSheetNative";
import GamesSeasonPredictHeaderButtonsNative from "./GamesSeasonPredictHeaderButtonsNative";
import {
  GAMES_HEADER_CONTROL_HEIGHT,
  LEAGUE_HEADER_LABEL,
  MOBILE_GAMES_CARD_MAX_WIDTH,
} from "./gamesMobileLayout";
import {
  liveMarkPillCyberBase,
  liveMarkTextCyberBase,
} from "../../ui/liveMarkCyberStyles";
import { useGamesPageSwipe } from "./useGamesPageSwipe";
import GamesDateNavigatorNative from "./GamesDateNavigatorNative";
import { RankingsPageTitleCyberNative } from "../rankings/RankingsPageTitleCyberNative";
import {
  gamesLeagueTitleEntering,
  gamesTopBarFilterEntering,
  useGamesListShellIntro,
} from "./gamesPageMotion";
import {
  MATCH_CARD_DISPLAY_FONT,
  MATCH_CARD_METRIC_FONT,
  MATCH_CARD_SCORE_FONT,
} from "./matchCardTypography";
import { gameCardListStyles } from "./gameCardListStyles";
import { useMatchScoreDisplayPrefsNative } from "./useMatchScoreDisplayPrefsNative";
import type { MatchScoreDisplayPrefs } from "../../../../../lib/games/matchScoreDisplayPrefs";
import { displayNbaRoundLabel } from "../../../../../lib/games/displayNbaRoundLabel";

function formatKickoffTime(
  startAt: Date | null,
  timeZone: string
): string {
  if (!startAt) return "--:--";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(startAt);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
}

/** Web `MatchCard` の `fmtKickoffDateTime` 相当 */
function formatKickoffDateTime(
  startAt: Date | null,
  language: Language | string,
  timeZone: string
): string {
  if (!startAt) return "--:--";
  const locale = DATE_LOCALE[normalizeLanguage(language) ?? "en"];
  return startAt.toLocaleString(locale, {
    timeZone,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function resolveFinalMetaOt(raw: Record<string, unknown>): boolean {
  const fm = raw.finalMeta as { ot?: boolean } | undefined;
  return Boolean(fm?.ot);
}

/** Web `MatchCardMobile` の isLive：公式 LIVE またはキックオフ経過後の予熱 */
function isEffectiveLive(game: Record<string, unknown>): boolean {
  const status = resolveGameStatus(game);
  if (status === "live") return true;
  if (status !== "scheduled") return false;
  const startAt = resolveGameStartAt(game);
  return startAt != null && Date.now() >= startAt.getTime();
}

/**
 * 試合カード中央：終了はスコア、ライブは LIVE ＋スコア（取得済みのとき）、それ以外はキックオフ。
 * スコアは設定（ライブ既定 OFF / 終了既定 ON）で隠せる。
 */
function getGameCardCenterBlock(
  game: Record<string, unknown>,
  language: Language | string,
  timeZone: string,
  scorePrefs: MatchScoreDisplayPrefs
): GameCardCenterBlock {
  const texts = getGamesTexts(language);
  const status = resolveGameStatus(game);
  const score = resolveGameScore(game);
  const startAt = resolveGameStartAt(game);
  const liveUi = isEffectiveLive(game);
  if (status === "final" && score) {
    const ot = resolveFinalMetaOt(game);
    const sub = `${texts.final}${ot ? " (OT)" : ""}`;
    if (!scorePrefs.showFinalScore) {
      return { variant: "time", time: sub, finalLabel: true };
    }
    const pkScore = resolvePkScore(game);
    return {
      variant: "score",
      home: score.home,
      away: score.away,
      subLine: sub,
      pkScore,
    };
  }
  if (liveUi) {
    // ライブスコア非表示時は試合時間も出さず LIVE のみ
    if (!scorePrefs.showLiveScore) {
      return { variant: "liveMark", subLine: null, score: null };
    }
    const meta = resolveGameLiveMeta(game);
    const subLine =
      meta?.period || meta?.runningTime
        ? `${meta?.period ?? ""}${meta?.runningTime ? ` ${meta.runningTime}` : ""}`.trim()
        : null;
    return {
      variant: "liveMark",
      subLine: subLine || null,
      score: score ? { home: score.home, away: score.away } : null,
    };
  }
  return {
    variant: "time",
    time: formatKickoffTime(startAt, timeZone),
  };
}

function renderCenterText(
  game: Record<string, unknown>,
  language: Language | string,
  timeZone: string,
  scorePrefs: MatchScoreDisplayPrefs
): string {
  const b = getGameCardCenterBlock(game, language, timeZone, scorePrefs);
  if (b.variant === "score") {
    return `${b.home} – ${b.away}`;
  }
  if (b.variant === "liveMark") {
    return getGamesTexts(language).live;
  }
  return b.time;
}

function isSoccerLeague(leagueRaw: unknown): boolean {
  const league = String(leagueRaw ?? "").toLowerCase();
  return league === "pl" || league === "j1" || league === "wc";
}

function renderStatusLabel(
  game: Record<string, unknown>,
  language: Language | string
): string {
  const texts = getGamesTexts(language);
  const status = resolveGameStatus(game);
  if (status === "final") return texts.final;
  /** API が scheduled のままでもキックオフ後はライブ扱い（Web `isMatchStartedForPredict` と同趣旨） */
  if (status === "live" || isEffectiveLive(game)) {
    return texts.live;
  }
  return texts.scheduled;
}

function renderWinnerLabel(
  winner: "home" | "away" | "draw",
  leagueRaw: unknown
): string {
  if (winner === "home") return "HOME";
  if (winner === "away") return "AWAY";
  if (isSoccerLeague(leagueRaw)) return "DRAW";
  return "DRAW";
}


function parseTimestampLike(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    const d = (value as { toDate: () => Date }).toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  if (typeof value === "number" || typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function formatDateTimeJst(value: unknown): string {
  const date = parseTimestampLike(value);
  if (!date) return "-";
  return date.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
}

function toCompactTeamName(
  leagueRaw: unknown,
  rawName: string
): string {
  const league = String(leagueRaw ?? "").toLowerCase();
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
  const toUnifiedLabel = (value: string) => normalize(value).toLocaleUpperCase("en-US");
  if (league === "pl") return toUnifiedLabel(getTeamAlias(rawName) ?? rawName);
  if (league === "nba") {
    return toUnifiedLabel(compactNbaCardNickname(normalize(rawName)));
  }
  if (league === "bj" || league === "j1") {
    const [line1, line2] = splitTeamNameByLeague(
      league as "nba" | "bj" | "j1",
      rawName
    );
    return toUnifiedLabel(`${line1} ${line2}`.trim());
  }
  return toUnifiedLabel(rawName);
}

function formatCountdownLabel(startAt: Date, nowMs: number): string {
  const diffMs = startAt.getTime() - nowMs;
  if (diffMs <= 0) return "まもなく開始";
  const totalSec = Math.floor(diffMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}時間${m}分${s}秒`;
  if (m > 0) return `${m}分${s}秒`;
  return `${s}秒`;
}

const LEAGUE_OPTIONS: Array<{ id: SupportedLeague; label: string }> = [
  { id: "nba", label: "NBA" },
];
const LEAGUE_LINE_COLOR: Record<SupportedLeague, string> = {
  nba: "rgba(255,255,255,0.32)",
  wc: "rgba(255,255,255,0.32)",
  bj: "rgba(255,255,255,0.32)",
  j1: "rgba(255,255,255,0.32)",
  pl: "rgba(255,255,255,0.32)",
};
const SKELETON_ROWS = [0, 1, 2];
const DISPLAY_FONT_FAMILY = Platform.select({
  ios: "BebasNeue_400Regular",
  android: "BebasNeue_400Regular",
  default: "BebasNeue_400Regular",
});
const NUMERIC_FONT_FAMILY = Platform.select({
  ios: "Oxanium_600SemiBold",
  android: "Oxanium_600SemiBold",
  default: "Oxanium_600SemiBold",
});
function draftStorageKey(userId: string, gameId: string): string {
  return `predictDraft:${userId}:${gameId}`;
}

function clientPredictionErrorBody(
  t: ReturnType<typeof getGamesTexts>,
  code: ClientPredictionValidationCode
): string {
  switch (code) {
    case "winner_required":
      return t.predictionNeedsWinnerScoreBody;
    case "invalid_score":
      return t.invalidScoreBody;
    case "draw_not_allowed":
      return t.invalidDrawLeagueBody;
    case "home_win_score":
    case "knockout_home_advance":
      return t.invalidHomeWinBody;
    case "away_win_score":
    case "knockout_away_advance":
      return t.invalidAwayWinBody;
    case "draw_requires_equal":
      return t.invalidDrawScoreBody;
    case "knockout_draw_not_allowed":
    case "knockout_pk_winner_required":
      return t.knockoutPkWinnerRequiredBody;
    default:
      return t.predictionNeedsWinnerScoreBody;
  }
}

/**
 * モバイルWeb `findNextUnpredictedScheduledGameInList` 相当：同一リーグ・scheduled ・未予想（Free は PICK UP のみ）
 */
function findNextUnpredictedGame(
  currentGameId: string,
  currentLeague: string,
  games: Array<Record<string, unknown>>,
  predictedIds: Set<string>,
  pickupOnly: boolean
): Record<string, unknown> | null {
  const nextId = findNextUnpredictedScheduledGameInList(
    games,
    currentGameId,
    currentLeague,
    predictedIds,
    pickupOnly
  );
  if (!nextId) return null;
  return games.find((g) => String(g.id ?? "") === nextId) ?? null;
}

const SEASON_INVITE_SLOT_ID = "season-predict-invite";
const POST_PROMPT_SLOT_ID = "post-predict-prompt";
type PostPrompt = "invite" | "pro";
function isGameStarted(game: Record<string, unknown>): boolean {
  const status = resolveGameStatus(game);
  if (status === "live" || status === "final") return true;
  const startAt = resolveGameStartAt(game);
  if (!startAt) return false;
  return Date.now() >= startAt.getTime();
}

function resolveLeagueColor(leagueRaw: unknown): string {
  const league = String(leagueRaw ?? "").toLowerCase() as SupportedLeague;
  if (league in LEAGUE_LINE_COLOR) {
    return LEAGUE_LINE_COLOR[league];
  }
  return "rgba(255,255,255,0.32)";
}

function startOfLocalDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(base: Date, offset: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d;
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** 日付切替の最初の描画で、キャッシュ済みの予想済み ID を state より先に使う */
function predictedIdsForVisibleGames(
  uid: string | undefined,
  gameIdSet: Set<string>,
  stateIds: Set<string>
): Set<string> {
  const ids = new Set<string>();
  if (uid && gameIdSet.size > 0) {
    const peeked = peekScheduleMyPosts(uid, [...gameIdSet]);
    for (const gid of Object.keys(peeked)) ids.add(gid);
  }
  for (const gid of stateIds) {
    if (gameIdSet.has(gid)) ids.add(gid);
  }
  return ids;
}

export default function GamesHomeScreen({
  bottomReserveY = 0,
  routeParams,
}: {
  /** フローティング下部ナビと被らないよう確保する余白（App.tsx から注入） */
  bottomReserveY?: number;
  routeParams?: GamesStackParamList["GamesHome"];
}) {
  const navigation = useNavigation<NativeStackNavigationProp<GamesStackParamList>>();
  const tabNavigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const isFocused = useIsFocused();
  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;
  const { unread: todayUniterzUnread } = useTodayUniterzUnreadNative(TODAY_UNITERZ_POLL_MS);
  const { unread: tradeBuzzUnread } = useTradeBuzzUnreadNative();
  const { topContentPadY } = useBottomTabBarInsets();
  const { fUser, status: authStatus } = useFirebaseUser();
  const { isPro: isProUser, loading: planLoading } = useNativeUserPlan(fUser?.uid);
  const seasonPredictPending = useSeasonPredictPending(db, fUser?.uid);
  const [preseasonNoticeGame, setPreseasonNoticeGame] = useState<Record<
    string,
    unknown
  > | null>(null);
  const { prefs: scorePrefs } = useMatchScoreDisplayPrefsNative(fUser?.uid);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const mainScrollRef = useRef<FlatList<Record<string, unknown>> | null>(null);
  const mainScrollYRef = useRef(0);
  const didInitPreferredLeagueRef = useRef(false);
  /**
   * リーグは実質 NBA 固定（wc は後段で寄せる）。
   * false 始まりだと Android で Firestore getDoc 待ちのあいだスケルトンが伸びる。
   */
  const [preferredLeagueReady, setPreferredLeagueReady] = useState(true);
  const skipAutoAdvanceRef = useRef(false);
  const tutorialNearestFetchRef = useRef<number | null>(null);
  const suppressAutoAdvanceForTodayRef = useRef(false);
  const [selectedGame, setSelectedGame] = useState<Record<string, unknown> | null>(
    null
  );
  const [isPredictModalOpen, setIsPredictModalOpen] = useState(false);
  /** 送信成功で閉じるときだけ退場アニメ完了まで Modal を残す */
  const [predictModalHideAnimated, setPredictModalHideAnimated] =
    useState(false);
  /** 終了＋予想済みは現行リザルト詳細（新カード面）を開く */
  const [resultDetailPostId, setResultDetailPostId] = useState<string | null>(
    null
  );
  const [tutorialPhase, setTutorialPhase] =
    useState<TutorialLivePhase | null>(() => getTutorialLivePhaseNativeMemory());
  const [tutorialUserScrollEnabled, setTutorialUserScrollEnabled] = useState(true);
  const [welcomeWorldFly, setWelcomeWorldFly] = useState(false);
  const welcomeFlyDestRef = useRef<TutorialWelcomeFlyDest>("full");
  const [welcomeFlyDest, setWelcomeFlyDest] = useState<
    TutorialWelcomeFlyDest | null
  >(null);
  const [welcomeHandoff, setWelcomeHandoff] = useState<"profile" | null>(null);
  /** サイドメニュー再開で集合入場を載せ替えるための世代 */
  const [welcomeIntroSession, setWelcomeIntroSession] = useState(
    getTutorialWelcomeIntroSession
  );
  const [welcomeAudience, setWelcomeAudience] =
    useState<TutorialWelcomeAudience>(getTutorialWelcomeAudienceNativeMemory);
  const welcomeResting =
    tutorialPhase === "welcome" &&
    welcomeHandoff !== "profile" &&
    !welcomeWorldFly;
  /** welcome 世界にコーチを出す期間（カメラ遠景 + オーバーレイ） */
  const welcomeBrandInWorld =
    tutorialPhase === "welcome" && welcomeHandoff !== "profile";
  /** 試合タブ上の案内（welcome + 試合サブステップ）。他タブ以降は TutorialLiveHost 側 */
  const tutorialActive = isTutorialOnGamesHome(tutorialPhase);
  /**
   * 試合タブ上のチュートリアル中だけブランド棚を世界カメラ内へ。
   * 他タブへ出る / チュートリアル終了で外側の固定棚に戻す（着地での載せ替えはしない）。
   */
  const brandShelfInCamera = tutorialActive;

  useEffect(() => {
    if (tutorialPhase !== "welcome") {
      setWelcomeWorldFly(false);
      setWelcomeFlyDest(null);
    }
  }, [tutorialPhase]);

  useLayoutEffect(() => {
    const inWorld = tutorialPhase === "welcome" && welcomeHandoff !== "profile";
    /** 飛行中もナビは出さない。着地（welcome 終了）でフェードイン */
    setTutorialWelcomeChromeHidden(inWorld);
    if (inWorld && isFocused) setTutorialRestartCover(false);
    return () => setTutorialWelcomeChromeHidden(false);
  }, [tutorialPhase, welcomeHandoff, isFocused]);

  useEffect(() => {
    if (!tutorialActive || isPredictModalOpen) return;
    return registerTutorialScrollHost({
      getOffsetY: () => mainScrollYRef.current,
      setScrollEnabled: setTutorialUserScrollEnabled,
      scrollBy: (dy, animated) => {
        const y = Math.max(0, mainScrollYRef.current + dy);
        mainScrollYRef.current = y;
        mainScrollRef.current?.scrollToOffset({ offset: y, animated });
      },
      getViewportInWindow: () =>
        new Promise((resolve) => {
          const node = mainScrollRef.current;
          if (!node) {
            resolve(null);
            return;
          }
          const measureTarget =
            (
              node as unknown as {
                getNativeScrollRef?: () => View | null;
                measureInWindow?: (
                  cb: (x: number, y: number, w: number, h: number) => void
                ) => void;
              }
            ).getNativeScrollRef?.() ?? node;
          const measure = (
            measureTarget as {
              measureInWindow?: (
                cb: (x: number, y: number, w: number, h: number) => void
              ) => void;
            }
          ).measureInWindow;
          if (!measure) {
            resolve(null);
            return;
          }
          measure.call(measureTarget, (_x: number, y: number, _w: number, h: number) => {
            resolve(h > 32 ? { y, height: h } : null);
          });
        }),
    });
  }, [tutorialActive, isPredictModalOpen]);

  /** リザルトからの深リンク: 予想済みでも最初からスコア入力を出す */
  const [expandScoreFormWhenEditing, setExpandScoreFormWhenEditing] = useState(false);
  const predictDeepLinkProcessingRef = useRef<string | null>(null);
  /** 予想 STATS → チーム詳細 → BACK でオーバーレイを再開 */
  const reopenPredictAfterTeamDetailRef = useRef(false);
  const pendingPredictGameRef = useRef<Record<string, unknown> | null>(null);
  const pendingPredictNbaToolsTabRef = useRef<
    "insight" | "injuries" | "stats" | "roster"
  >("stats");
  /** 試合終了・未投稿で開くモバイル Web オーバーレイ相当（スコア入力なし） */
  /** Web `PredictionFormV2` overlay：開始済みかつ自分の投稿なし → スコア入力・送信ブロックを出さない */
  const [predictSpectatorStartedNoPost, setPredictSpectatorStartedNoPost] =
    useState(false);
  /** 新規投稿直後：Web の PredictNextGameModal 相当 */
  const [nextGameAfterPost, setNextGameAfterPost] = useState<Record<
    string,
    unknown
  > | null>(null);
  /** 「投稿完了」の OK のあとに出す案内（初めてその日の予想を全部終えた → 招待 / ピックアップ以外 → Pro） */
  const [postPromptWanted, setPostPromptWanted] = useState<PostPrompt | null>(
    null
  );
  const [postPromptOpen, setPostPromptOpen] = useState<PostPrompt | null>(null);
  /** 新規登録後の最初の予想の直後に出す UNIT 案内 */
  const [firstPostUnitOpen, setFirstPostUnitOpen] = useState(false);
  /** __DEV__ のみ。新規予想の直後にスポンサー案内を挟む（本番には出さない） */
  const [sponsorAfterPostOpen, setSponsorAfterPostOpen] = useState(false);
  const afterSponsorContinueRef = useRef<(() => void) | null>(null);
  /** 予想ページを開いたときの PRO PICK 初回無料案内 */
  const [proPickFirstFreeNotice, setProPickFirstFreeNotice] = useState<
    Record<string, unknown> | null
  >(null);
  const [firstFreeOfferReady, setFirstFreeOfferReady] = useState(false);
  /** 送信直後の「次の試合」から開いたときは案内を出さない */
  const skipFirstFreeNoticeRef = useRef(false);
  const onFirstFreeOffer = useCallback((available: boolean) => {
    setFirstFreeOfferReady(available);
  }, []);
  /** 起動時モーダル（Unit 獲得・スクワッド等）と重ねないための枠の空き通知 */
  const [launchSlotTick, setLaunchSlotTick] = useState(0);
  useEffect(() => {
    const unsubscribe = subscribeLaunchPromptSlotFree(() =>
      setLaunchSlotTick((n) => n + 1)
    );
    return () => {
      unsubscribe();
      releaseLaunchPromptSlot(SEASON_INVITE_SLOT_ID);
      releaseLaunchPromptSlot(POST_PROMPT_SLOT_ID);
    };
  }, []);
  const [winner, setWinner] = useState<"home" | "away" | "draw" | null>(null);
  const [pkWinner, setPkWinner] = useState<"home" | "away" | null>(null);
  const [predictToolsTab, setPredictToolsTab] = useState<PredictToolsTab>(null);
  const [scoreHome, setScoreHome] = useState("");
  const [scoreAway, setScoreAway] = useState("");
  const [goalScorerPick, setGoalScorerPick] = useState<
    WcGoalScorerPick | NbaTopScorerPick | null
  >(null);
  const [predictSubmitting, setPredictSubmitting] = useState(false);
  const [predictedGameIds, setPredictedGameIds] = useState<Set<string>>(new Set());
  const [myPostIdByGameId, setMyPostIdByGameId] = useState<Record<string, string>>({});
  const [myPredictionByGameId, setMyPredictionByGameId] = useState<
    Record<
      string,
      {
        winner: "home" | "away" | "draw";
        score: { home: number; away: number };
        comment: string;
        updatedAt?: unknown;
        goalScorer?: unknown;
        postStats?: Record<string, unknown> | null;
      }
    >
  >({});
  const [myPredictionsReloadNonce, setMyPredictionsReloadNonce] = useState(0);
  const [batchMode, setBatchMode] = useState(false);
  const [batchHelpOpen, setBatchHelpOpen] = useState(false);
  const batchHeaderOpened = useRef(false);
  if (batchMode) batchHeaderOpened.current = true;
  const [batchPickupOnly, setBatchPickupOnly] = useState(false);
  const [teamPpg, setTeamPpg] = useState<Record<string, number>>({});
  const [batchScores, setBatchScores] = useState<
    Record<string, { home: string; away: string }>
  >({});
  const [batchScorers, setBatchScorers] = useState<
    Record<string, NbaTopScorerPick>
  >({});
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const batchModeRef = useRef(false);
  const [userDisplayName, setUserDisplayName] = useState("");
  const { language, timeZone: dayTimeZone } = useNativeUserLanguageFromAuth();
  const gamesLanguage = useMemo(() => toNativeGamesLanguage(language), [language]);
  /** ロード完了直後の日付チップのみ入場アニメ（窓移動での再マウント連打を防ぐ） */
  const [dayStripEntranceEnabled, setDayStripEntranceEnabled] = useState(true);
  const {
    loading,
    error,
    games: dayGames,
    windowGameIds,
    peerGamesForSeries,
    dateKeysWithGames,
    hasWindowData,
    selectedDate,
    setSelectedDate,
    selectedLeague,
    setSelectedLeague,
    goPrevDay,
    goNextDay,
    pullRefresh,
  } = useTodayGames({ enabled: true, timeZone: dayTimeZone });
  const { favorites: nbaFavorites } = useMyNbaFavoritesNative();
  const favoriteTeamId =
    selectedLeague === "nba" ? nbaFavorites.favoriteNbaTeamId : null;
  const games = useMemo(
    () => favoriteTeamGamesFirst(dayGames, favoriteTeamId),
    [dayGames, favoriteTeamId]
  );
  const favoriteTeamDayKeys = useTeamGameDayKeys({
    league: selectedLeague,
    season: GAME_SCHEDULE_SEASON,
    teamId: favoriteTeamId,
    timeZone: dayTimeZone,
    apiBaseUrl: getUniterzApiBaseUrl(),
  });
  const favoriteTeamColor = favoriteTeamId
    ? getTeamPrimaryColor("nba", favoriteTeamId)
    : null;
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const onPullRefresh = useCallback(async () => {
    setPullRefreshing(true);
    try {
      /** 一瞬で消えるとスピナーがチラつくため最低表示時間を取る */
      await Promise.all([
        pullRefresh(),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    } finally {
      setPullRefreshing(false);
    }
  }, [pullRefresh]);
  const reduceMotion = useReducedMotion() ?? false;
  const batchListGames = useMemo(() => {
    if (!batchMode || !batchPickupOnly) return games;
    return games.filter((game) =>
      isNbaPickupGame(game as { isPickup?: unknown; pickupWeekKey?: unknown })
    );
  }, [games, batchMode, batchPickupOnly]);
  /** その日のまとめて入力できる試合（PICK UP 絞り込み前）。ボタンの出し分けに使う */
  const batchDayRows = useMemo(() => {
    const dayKey = toDateKeyInTimeZone(selectedDate, dayTimeZone);
    const out = [];
    for (const g of games) {
      const id = String(g.id ?? "");
      if (!id || predictedGameIds.has(id) || isGameStarted(g)) continue;
      const start = resolveGameStartAt(g);
      if (!start || toDateKeyInTimeZone(start, dayTimeZone) !== dayKey) continue;
      const row = batchPredictRowFromGame(g);
      if (!row) continue;
      out.push({
        row: {
          ...row,
          homeLabel: toCompactTeamName(
            g.league,
            resolveGameTeamName(g.home, g.homeTeamName, row.homeLabel)
          ),
          awayLabel: toCompactTeamName(
            g.league,
            resolveGameTeamName(g.away, g.awayTeamName, row.awayLabel)
          ),
        },
        startAtMs: start.getTime(),
      });
    }
    return keepSingleBatchGameDay(out, (r) => ({
      league: r.row.league,
      startAtMs: r.startAtMs,
    })).map((r) => r.row);
  }, [games, predictedGameIds, selectedDate, dayTimeZone]);
  /** 提出対象は画面に出ているカードだけ（PICK UP で隠した試合は出さない） */
  const batchPredictRows = useMemo(() => {
    const shown = new Set(batchListGames.map((game) => String(game.id ?? "")));
    return batchDayRows.filter((row) => shown.has(row.gameId));
  }, [batchDayRows, batchListGames]);
  const batchCopy = useMemo(() => batchPredictCopy(language), [language]);
  const batchEntryRows = useMemo((): BatchDayEntryRow[] => {
    const byId = new Map(
      batchListGames.map((game) => [String(game.id ?? ""), game])
    );
    return batchPredictRows.map((row) => {
      const game = byId.get(row.gameId);
      const homeTeamId =
        (game?.home as { teamId?: string } | undefined)?.teamId ??
        (game?.homeTeamId as string | undefined) ??
        "";
      const awayTeamId =
        (game?.away as { teamId?: string } | undefined)?.teamId ??
        (game?.awayTeamId as string | undefined) ??
        "";
      return {
        ...row,
        homeTeamId,
        awayTeamId,
        homePpg: homeTeamId ? teamPpg[homeTeamId] : undefined,
        awayPpg: awayTeamId ? teamPpg[awayTeamId] : undefined,
        startLabel: game
          ? formatKickoffTime(resolveGameStartAt(game), dayTimeZone)
          : undefined,
        overrideCandidates: game?.topScorerCandidates,
        marginPercentsBySide: game
          ? {
              home: marginPickPercents(
                readMarginPickCounts(game as Record<string, unknown>),
                "home"
              ),
              away: marginPickPercents(
                readMarginPickCounts(game as Record<string, unknown>),
                "away"
              ),
            }
          : null,
      };
    });
  }, [batchListGames, batchPredictRows, teamPpg, dayTimeZone]);
  const batchBuilt = useMemo(
    () => buildBatchPredictItems(batchPredictRows, batchScores, batchScorers),
    [batchPredictRows, batchScores, batchScorers]
  );
  const batchReady = batchBuilt.items.length >= 2;

  useEffect(() => {
    if (selectedLeague !== "nba") return;
    let cancelled = false;
    fetchLeagueTeamStats({
      apiBaseUrl: getUniterzApiBaseUrl(),
      // 今季スナップショットが空なら公開 API が前期を返す
      season: null,
    })
      .then((payload) => {
        if (cancelled) return;
        const next: Record<string, number> = {};
        for (const row of payload.bundle.season) {
          if (!row.teamId || !(row.ppg > 0)) continue;
          next[row.teamId] = Math.round(row.ppg);
        }
        setTeamPpg(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedLeague]);

  function setBatchSide(gameId: string, side: "home" | "away", value: string) {
    setBatchScores((prev) => ({
      ...prev,
      [gameId]: {
        home: side === "home" ? value : (prev[gameId]?.home ?? ""),
        away: side === "away" ? value : (prev[gameId]?.away ?? ""),
      },
    }));
  }

  function setBatchScorer(gameId: string, pick: NbaTopScorerPick | null) {
    setBatchScorers((prev) => {
      if (!pick) {
        if (!prev[gameId]) return prev;
        const next = { ...prev };
        delete next[gameId];
        return next;
      }
      return { ...prev, [gameId]: pick };
    });
  }

  async function submitBatch() {
    if (!isProUser) return;
    if (!batchReady) {
      setBatchMessage(batchCopy.needTwo);
      return;
    }
    setBatchBusy(true);
    setBatchMessage(batchBuilt.skippedTieIds.length > 0 ? batchCopy.tie : null);
    try {
      const result = await createPredictionPostsBatchApi(
        batchBuilt.items.map((item) => ({
          gameId: item.gameId,
          winner: item.prediction.winner,
          scoreHome: item.prediction.score.home,
          scoreAway: item.prediction.score.away,
          goalScorer: item.prediction.goalScorer ?? null,
        }))
      );
      if (result.okIds.length === 0) {
        setBatchMessage(batchCopy.failed);
        return;
      }
      setPredictedGameIds((prev) => {
        const next = new Set(prev);
        for (const id of result.okIds) next.add(id);
        return next;
      });
      setMyPredictionsReloadNonce((n) => n + 1);
      setBatchScores((prev) => {
        const next = { ...prev };
        for (const id of result.okIds) delete next[id];
        return next;
      });
      setBatchScorers((prev) => {
        const next = { ...prev };
        for (const id of result.okIds) delete next[id];
        return next;
      });
      setBatchMessage(batchCopy.done(result.submitted));
      if (
        result.okIds.length === batchBuilt.items.length &&
        batchBuilt.skippedTieIds.length === 0
      ) {
        setBatchMode(false);
        setBatchPickupOnly(false);
      }
    } catch {
      setBatchMessage(batchCopy.failed);
    } finally {
      setBatchBusy(false);
    }
  }
  const showInitialSkeleton =
    (!preferredLeagueReady || loading) && !hasWindowData;

  /**
   * Android: Games 初回が落ち着いたら lazy ProfileTab を裏マウント＋データ warm。
   * ナビ「マイページ」初回を、他人プロフィール（push）に近い体感へ寄せる。
   */
  useEffect(() => {
    if (showInitialSkeleton) return;
    markGamesFirstPaintReady();
    return scheduleAndroidOwnProfileTabWarm({
      uid: fUser?.uid,
      tabNavigation,
    });
  }, [showInitialSkeleton, fUser?.uid, tabNavigation]);

  /** シーズン全試合日（取得前・失敗時は取得済み窓の試合日） */
  const seasonGameDayKeys = useGameDayIndex({
    league: selectedLeague,
    season: GAME_SCHEDULE_SEASON,
    timeZone: dayTimeZone,
    apiBaseUrl: getUniterzApiBaseUrl(),
  });
  const dateKeysForDayStrip = seasonGameDayKeys ?? dateKeysWithGames;
  const seasonGameCountByKey = useGameDayCounts({
    league: selectedLeague,
    season: GAME_SCHEDULE_SEASON,
    timeZone: dayTimeZone,
    apiBaseUrl: getUniterzApiBaseUrl(),
    enabled: calendarOpen,
  });
  const gameCountByKey = useMemo(() => {
    if (!calendarOpen) return null;
    if (seasonGameCountByKey) return seasonGameCountByKey;
    return gameCountsByDateKeyFromRows(peerGamesForSeries, dayTimeZone);
  }, [calendarOpen, seasonGameCountByKey, peerGamesForSeries, dayTimeZone]);
  const leagueHeaderLabel = LEAGUE_HEADER_LABEL.nba;

  /** 新規登録直後: 通知・スコア表示の確認 → 閉じてからチュートリアル */
  const [firstRunSetupGate, setFirstRunSetupGate] = useState<
    "checking" | "open" | "done"
  >("checking");
  useEffect(() => {
    const uid = fUser?.uid;
    if (!uid || authStatus === "loading") return;
    let cancelled = false;
    void readFirstRunSetupPendingNative(uid).then((pending) => {
      if (!cancelled) setFirstRunSetupGate(pending ? "open" : "done");
    });
    return () => {
      cancelled = true;
    };
  }, [fUser?.uid, authStatus]);

  const handleFirstRunSetupStart = useCallback(
    ({ notify }: { notify: boolean }) => {
      const uid = fUser?.uid;
      if (uid) {
        void clearFirstRunSetupPendingNative(uid);
        // 新規登録の初期設定を終えた人。最初の予想で UNIT の案内を出す
        void markFirstPostUnitPendingNative(uid);
        // ここで聞いたので初回予想後のプリマーは出さない
        void markPushPermissionPrimerDismissedNative(uid);
      }
      if (!notify) {
        setFirstRunSetupGate("done");
        return;
      }
      // Modal が閉じきってから OS ダイアログ → その後チュートリアル
      setFirstRunSetupGate("checking");
      InteractionManager.runAfterInteractions(() => {
        setTimeout(() => {
          void registerNativePushTokenFlow().finally(() =>
            setFirstRunSetupGate("done")
          );
        }, 320);
      });
    },
    [fUser?.uid]
  );

  /** 下の初回チュートリアル開始判定が終わったか（シーズン予想案内の待ち合わせ用） */
  const [gamesTutorialChecked, setGamesTutorialChecked] = useState(false);

  /** 初回: welcome 選択画面は出さず、試合カード → ピックアップ説明のみ（他タブは各ページ初訪問時） */
  useEffect(() => {
    setGamesTutorialChecked(false);
  }, [fUser?.uid]);

  useEffect(() => {
    const uid = fUser?.uid;
    if (!uid || authStatus === "loading") return;
    if (firstRunSetupGate !== "done") return;
    let cancelled = false;
    const markChecked = () => {
      if (!cancelled) setGamesTutorialChecked(true);
    };
    void (async () => {
      const localSeen = await readAppTutorialSeenNative(uid);
      if (cancelled) return;
      if (localSeen) return markChecked();
      if (await readTutorialPageTipSeenNative(uid, "games")) return markChecked();
      const seen = await fetchAppTutorialSeenNative(uid);
      if (cancelled) return;
      if (seen) return markChecked();
      if (await readTutorialPageTipSeenNative(uid, "games")) return markChecked();
      const existing = await readTutorialLivePhaseNative();
      if (
        existing === "rankings" ||
        existing === "groups" ||
        existing === "profile" ||
        existing === "horizon"
      ) {
        return markChecked();
      }
      const start: TutorialLivePhase = isTutorialGamesSubstep(existing)
        ? existing
        : TUTORIAL_GAMES_FIRST_SUBSTEP;
      setTutorialLiveTrackNative("full");
      await writeTutorialLivePhaseNative(start);
      if (!cancelled) setTutorialPhase(start);
      markChecked();
    })();
    return () => {
      cancelled = true;
    };
  }, [fUser?.uid, authStatus, setSelectedLeague, firstRunSetupGate]);

  const enterWelcomeUi = useCallback(() => {
    setIsPredictModalOpen(false);
    setSelectedGame(null);
    setExpandScoreFormWhenEditing(false);
    setPredictSpectatorStartedNoPost(false);
    setWelcomeWorldFly(false);
    setWelcomeFlyDest(null);
    setWelcomeHandoff(null);
    setTutorialWelcomeHandoffNative(null);
    setTutorialPhase("welcome");
    setTutorialLiveTrackNative(null);
    setWelcomeAudience(getTutorialWelcomeAudienceNativeMemory());
    setWelcomeIntroSession(getTutorialWelcomeIntroSession());
  }, []);

  /** サイドメニュー再開は welcome 選択画面を挟まず、試合タブのヒント先頭から */
  const applyTutorialRestart = useCallback(() => {
    setIsPredictModalOpen(false);
    setSelectedGame(null);
    setExpandScoreFormWhenEditing(false);
    setPredictSpectatorStartedNoPost(false);
    setWelcomeHandoff(null);
    setTutorialWelcomeHandoffNative(null);
    setTutorialLiveTrackNative("full");
    setTutorialPhase(TUTORIAL_GAMES_FIRST_SUBSTEP);
    void writeTutorialLivePhaseNative(TUTORIAL_GAMES_FIRST_SUBSTEP);
  }, []);

  /** DEV「チュートリアル再開」— 表に出ているときだけ welcome へ（裏で集合を始めない） */
  useEffect(() => {
    return subscribeTutorialRestartNative(() => {
      if (!isFocusedRef.current) return;
      applyTutorialRestart();
    });
  }, [applyTutorialRestart]);

  /** サイドメニュー再開: 試合タブが表になるまで集合入場を始めない */
  useEffect(() => {
    return subscribeTutorialLivePhaseNative((phase) => {
      if (phase === "welcome") {
        if (!isFocusedRef.current) return;
        enterWelcomeUi();
        return;
      }
      setTutorialPhase(phase);
    });
  }, [enterWelcomeUi]);

  /** 他タブで完了・スキップしたとき、モック試合を即消す */
  useEffect(() => {
    return subscribeTutorialClearedNative(() => {
      setIsPredictModalOpen(false);
      setSelectedGame(null);
      setExpandScoreFormWhenEditing(false);
      setPredictSpectatorStartedNoPost(false);
      setTutorialPhase(null);
      setTutorialHorizonSubstepNative(0);
    });
  }, []);

  /** ルート params 経由の再開（lazy タブでもマウント時に届く） */
  useEffect(() => {
    const at = routeParams?.restartTutorialAt;
    if (!at) return;
    applyTutorialRestart();
    navigation.setParams({ restartTutorialAt: undefined });
  }, [routeParams?.restartTutorialAt, applyTutorialRestart, navigation]);

  /** 試合タブ上のチュートリアル中だけ外側棚を隠す。他タブへ blur したら cleanup で戻る */
  useFocusEffect(
    useCallback(() => {
      setTutorialWelcomeBrandHidden(brandShelfInCamera);
      return () => setTutorialWelcomeBrandHidden(false);
    }, [brandShelfInCamera])
  );

  /** DEV「チュートリアル再開」など、他画面からフェーズが書き込まれた場合に同期 */
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        const restartAt = await consumeTutorialRestartTokenNative();
        if (cancelled) return;
        if (restartAt != null) {
          applyTutorialRestart();
          return;
        }
        const phase = await readTutorialLivePhaseNative();
        await hydrateTutorialLiveTrackNative();
        if (cancelled) return;
        if (phase && phase !== "done") {
          setTutorialPhase(phase);
        } else {
          /** 完了後も Games に results などが残るとモック試合が出続ける */
          setTutorialPhase(null);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [applyTutorialRestart])
  );

  const setTutorialPhaseAndStore = useCallback(
    (next: TutorialLivePhase | null) => {
      void writeTutorialLivePhaseNative(next);
      setTutorialPhase(next && next !== "done" ? next : null);
    },
    []
  );

  const completeTutorialFully = useCallback(() => {
    const uid = fUser?.uid ?? null;
    void markAppTutorialSeenNative(uid);
    void writeTutorialLivePhaseNative(null);
    setTutorialLiveTrackNative(null);
    setTutorialWelcomeHandoffNative(null);
    setTutorialWelcomeAudienceNative(null);
    void clearTutorialLivePickNative();
    setTutorialPhase(null);
    requestTutorialClearedNative();
  }, [fUser?.uid]);

  const tutorialCopy = useMemo(
    () => i18nT(normalizeLanguage(language) ?? "en"),
    [language]
  );
  const skipConfirm = tutorialSkipConfirmProps(tutorialCopy.tutorial);
  const welcomeBriefing = tutorialWelcomeBriefingProps(
    tutorialCopy.tutorial.practice,
    welcomeAudience
  );

  useEffect(() => {
    if (didInitPreferredLeagueRef.current || authStatus === "loading") return;
    const uid = fUser?.uid ?? null;
    if (!uid) {
      didInitPreferredLeagueRef.current = true;
      setPreferredLeagueReady(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, "users", uid));
        if (cancelled) return;
        const row = snap.exists()
          ? (snap.data() as {
              preferredLeague?: unknown;
              displayName?: unknown;
            })
          : undefined;
        const preferred = parsePreferredLeague(row?.preferredLeague ?? null);
        if (preferred) {
          setSelectedLeague(preferredLeagueToGamesLeague(preferred));
        }
        const name =
          typeof row?.displayName === "string" ? row.displayName.trim() : "";
        setUserDisplayName(name || (fUser?.displayName ?? ""));
      } catch {
        // Web と同じく、取得できない場合は画面既定のリーグを使う。
        if (!cancelled) {
          setUserDisplayName(fUser?.displayName ?? "");
        }
      } finally {
        if (!cancelled) {
          didInitPreferredLeagueRef.current = true;
          setPreferredLeagueReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authStatus, fUser?.uid, fUser?.displayName, setSelectedLeague]);

  /** 旧 preferredLeague=wc / 保存状態が残っていても NBA に寄せる */
  useEffect(() => {
    if (selectedLeague === "wc") setSelectedLeague("nba");
  }, [selectedLeague, setSelectedLeague]);

  const teamRecordById = useTeamRecordMap(games, selectedLeague);
  const formatSideRecord = useCallback(
    (side: unknown, leagueRaw?: unknown, seasonPhase?: unknown) =>
      formatTeamRecordForCard(
        side,
        teamRecordById,
        leagueRaw ?? selectedLeague,
        seasonPhase
      ),
    [teamRecordById, selectedLeague]
  );
  const resolveSeriesLabelForList = useCallback(
    (game: Record<string, unknown>) =>
      resolveNativeSeriesLabel(game, peerGamesForSeries),
    [peerGamesForSeries]
  );
  const resolveSeriesPairForList = useCallback(
    (game: Record<string, unknown>) =>
      resolveNativeSeriesPair(game, peerGamesForSeries),
    [peerGamesForSeries]
  );
  /** 予想モーダル先頭：試合カード相当（予想する押下後も最上段に留める） */
  const predictModalMatchPreview = useMemo((): PredictModalMatchPreview | null => {
    if (!selectedGame) return null;
    const g = selectedGame;
    const homeName = resolveGameTeamName(g.home, g.homeTeamName, "HOME");
    const awayName = resolveGameTeamName(g.away, g.awayTeamName, "AWAY");
    const homeCompact = toCompactTeamName(g.league, homeName);
    const awayCompact = toCompactTeamName(g.league, awayName);
    const homeRecord = scorePrefs.showTeamRecord
      ? formatSideRecord(g.home, g.league, g.seasonPhase)
      : null;
    const awayRecord = scorePrefs.showTeamRecord
      ? formatSideRecord(g.away, g.league, g.seasonPhase)
      : null;
    const centerBlock = getGameCardCenterBlock(g, language, dayTimeZone, scorePrefs);
    const seriesLabel = resolveNativeSeriesLabel(g, peerGamesForSeries);
    const seriesPair = resolveNativeSeriesPair(g, peerGamesForSeries);
    const roundLabelRaw = g.roundLabel;
    const roundLabel =
      displayNbaRoundLabel(
        typeof roundLabelRaw === "string" && roundLabelRaw.trim()
          ? roundLabelRaw.trim()
          : "",
        language !== "en"
      ) || null;
    const homePalette = resolveTeamJerseyPalette(g.league, g.home, "#ff6b8a");
    const awayPalette = resolveTeamJerseyPalette(g.league, g.away, "#5aa4ff");
    return {
      roundLabel,
      homeCompact,
      awayCompact,
      homeRecord,
      awayRecord,
      centerBlock,
      seriesLabel,
      seriesPair,
      homePalette,
      awayPalette,
      leagueRaw: g.league,
      homeSide: g.home,
      awaySide: g.away,
      knockout: isWcKnockoutGame({
        league: g.league,
        knockout: g.knockout === true ? true : g.knockout === false ? false : null,
        roundLabel,
        wcStage: typeof g.wcStage === "string" ? g.wcStage : null,
      }),
      season: typeof g.season === "string" ? g.season : WC_DEFAULT_SEASON,
      pickup: isNbaPickupGame(
        g as { isPickup?: unknown; pickupWeekKey?: unknown }
      ),
    };
  }, [selectedGame, language, formatSideRecord, peerGamesForSeries, scorePrefs]);
  const formatGameDateMs = useCallback(
    (ms: number) =>
      new Date(ms).toLocaleString(
        DATE_LOCALE[normalizeLanguage(language) ?? "en"],
        {
          timeZone: dayTimeZone,
        }
      ),
    [language]
  );
  const predictModalData = useMemo(() => {
    if (!selectedGame || !selectedGame.id) return null;
    const row: NativeGameRow = {
      ...selectedGame,
      id: String(selectedGame.id),
    } as NativeGameRow;
    return {
      gameId: String(selectedGame.id),
      league: selectedLeague,
      language: gamesLanguage,
      subjectGame: row,
      peerGames: peerGamesForSeries,
      formatGameDateMs,
      isSoccerLeague: isSoccerLeague(selectedLeague),
    };
  }, [selectedGame, selectedLeague, gamesLanguage, peerGamesForSeries, formatGameDateMs]);
  /**
   * 「今日」は起動時に固定せず、フォアグラウンドに戻ったときと、ローカル 0 時を過ぎたときに取り直す
   * （開いたまま日付をまたいでも、今日の試合・日付ストリップが古いままにならない）
   */
  const [todayStartMs, setTodayStartMs] = useState(() => startOfLocalDay(new Date()).getTime());
  useEffect(() => {
    const refresh = () => {
      const next = startOfLocalDay(new Date()).getTime();
      setTodayStartMs((prev) => (prev === next ? prev : next));
    };
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    const nextMidnight = startOfLocalDay(new Date()).getTime() + 24 * 60 * 60 * 1000;
    const timer = setTimeout(refresh, Math.max(1000, nextMidnight - Date.now() + 1000));
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [todayStartMs]);
  const today = useMemo(() => new Date(todayStartMs), [todayStartMs]);
  const mainScrollContentStyle = useMemo(
    () => [
      styles.mainScrollContent,
      /** listContent より後に当てる想定。上余白は固定ヘッダー側で取る。末尾カード余白 */
      {
        marginTop: 0,
        paddingTop: 0,
        paddingBottom: spacing.xl + bottomReserveY + (batchMode && isProUser ? 148 : 0),
      },
    ],
    [bottomReserveY, batchMode, isProUser]
  );
  const screenShellStyle = useMemo(
    () => [styles.card, { paddingTop: 0, flex: 1, zIndex: 1 }],
    []
  );
  /** Web `gameDaysForStrip` 相当: 取得窓の試合日をそのまま出す（月で切らない） */
  const dayStripDates = useMemo(() => {
    const parsed = dateKeysForDayStrip
      .map((key) => parseDateKeyInTimeZone(key, dayTimeZone))
      .filter((d): d is Date => d != null);
    if (parsed.length === 0) {
      return [startOfLocalDay(selectedDate)];
    }
    return parsed;
  }, [dateKeysForDayStrip, selectedDate]);

  const [adjacentMonthHasGames, setAdjacentMonthHasGames] = useState({
    prev: true,
    next: true,
    loading: true,
  });

  useEffect(() => {
    if (seasonGameDayKeys) {
      const adj = adjacentMonthsHaveGameDays(
        seasonGameDayKeys,
        selectedDate,
        dayTimeZone
      );
      setAdjacentMonthHasGames((s) =>
        !s.loading && s.prev === adj.prev && s.next === adj.next
          ? s
          : { ...adj, loading: false }
      );
      return;
    }
    let cancelled = false;
    setAdjacentMonthHasGames((s) => ({ ...s, loading: true }));
    const prevAnchor = shiftCalendarMonthStart(selectedDate, -1, dayTimeZone);
    const nextAnchor = shiftCalendarMonthStart(selectedDate, 1, dayTimeZone);
    void Promise.all([
      fetchMonthHasGames({
        league: selectedLeague,
        monthAnchor: prevAnchor,
        timeZone: dayTimeZone,
        apiBaseUrl: getUniterzApiBaseUrl(),
      }),
      fetchMonthHasGames({
        league: selectedLeague,
        monthAnchor: nextAnchor,
        timeZone: dayTimeZone,
        apiBaseUrl: getUniterzApiBaseUrl(),
      }),
    ])
      .then(([hasPrev, hasNext]) => {
        if (!cancelled) {
          setAdjacentMonthHasGames({
            prev: hasPrev,
            next: hasNext,
            loading: false,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdjacentMonthHasGames({ prev: true, next: true, loading: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedLeague, seasonGameDayKeys, dayTimeZone]);
  const selectedLeagueOption = useMemo(
    () => LEAGUE_OPTIONS.find((option) => option.id === selectedLeague) ?? LEAGUE_OPTIONS[0],
    [selectedLeague]
  );
  const selectedGameId = String(selectedGame?.id ?? "");
  const isEditingPrediction = Boolean(myPostIdByGameId[selectedGameId]);
  const isGameDetailModalVisible =
    selectedGame != null &&
    !isPredictModalOpen &&
    resultDetailPostId == null &&
    !reopenPredictAfterTeamDetailRef.current;

  useFocusEffect(
    useCallback(() => {
      if (!reopenPredictAfterTeamDetailRef.current) return;
      const game = pendingPredictGameRef.current;
      if (!game) {
        reopenPredictAfterTeamDetailRef.current = false;
        return;
      }
      pendingPredictGameRef.current = null;
      setPredictModalHideAnimated(false);
      setIsPredictModalOpen(true);
      setSelectedGame(game);
      const tab = pendingPredictNbaToolsTabRef.current;
      requestAnimationFrame(() => {
        reopenPredictAfterTeamDetailRef.current = false;
        tutorialSelectPredictToolsTab(tab);
      });
    }, [])
  );

  const gameIdSet = useMemo(
    () => new Set(games.map((g) => String(g.id ?? "")).filter(Boolean)),
    [games]
  );
  const gameIdsKey = useMemo(
    () => [...gameIdSet].sort().join(","),
    [gameIdSet]
  );
  const isSoccerPredict =
    String(selectedGame?.league ?? "").toLowerCase() === "pl" ||
    String(selectedGame?.league ?? "").toLowerCase() === "j1" ||
    String(selectedGame?.league ?? "").toLowerCase() === "wc";
  const isKnockoutPredict = selectedGame
    ? isWcKnockoutGame({
        league: selectedGame.league,
        knockout:
          selectedGame.knockout === true
            ? true
            : selectedGame.knockout === false
              ? false
              : null,
        roundLabel:
          typeof selectedGame.roundLabel === "string"
            ? selectedGame.roundLabel
            : null,
        wcStage:
          typeof selectedGame.wcStage === "string"
            ? selectedGame.wcStage
            : null,
      })
    : false;

  const predictModalHomeLabel = useMemo(() => {
    if (!selectedGame) return "";
    const homeName = resolveGameTeamName(
      selectedGame.home,
      selectedGame.homeTeamName,
      "HOME"
    );
    return toCompactTeamName(selectedGame.league, homeName);
  }, [selectedGame]);

  const predictModalAwayLabel = useMemo(() => {
    if (!selectedGame) return "";
    const awayName = resolveGameTeamName(
      selectedGame.away,
      selectedGame.awayTeamName,
      "AWAY"
    );
    return toCompactTeamName(selectedGame.league, awayName);
  }, [selectedGame]);

  useTrackViewNative(
    isPredictModalOpen ? "Predict" : null,
    predictAnalyticsPath(
      selectedGame?.id,
      predictModalAwayLabel,
      predictModalHomeLabel
    )
  );

  const nextGameAfterPostDisplay = useMemo(() => {
    if (!nextGameAfterPost) return null;
    const g = nextGameAfterPost;
    const homeN = resolveGameTeamName(g.home, g.homeTeamName, "HOME");
    const awayN = resolveGameTeamName(g.away, g.awayTeamName, "AWAY");
    const roundLabelRaw = g.roundLabel;
    const roundLabel = displayNbaRoundLabel(
      typeof roundLabelRaw === "string" && roundLabelRaw.trim()
        ? roundLabelRaw.trim()
        : ""
    ) || null;
    const seasonPhase = g.seasonPhase as
      | "preseason"
      | "regular"
      | "play_in"
      | "playoffs"
      | null
      | undefined;
    const seriesStanding = parseSeriesStandingFromRaw(g as Record<string, unknown>);
    const showSeriesRow =
      seriesStanding != null && isPlayoffStyleGameCard(seasonPhase, roundLabel);
    return {
      homeTitle: scoreboardTeamLabelForNextModal(g.league, homeN, language),
      awayTitle: scoreboardTeamLabelForNextModal(g.league, awayN, language),
      deckLabel: broadcastDeckTitleForNextModal(language, seasonPhase, roundLabel),
      kickoff: formatKickoffTime(resolveGameStartAt(g), dayTimeZone),
      homePalette: resolveTeamJerseyPalette(g.league, g.home, "#ff6b8a"),
      awayPalette: resolveTeamJerseyPalette(g.league, g.away, "#5aa4ff"),
      homeRecordLine: scorePrefs.showTeamRecord
        ? formatSideRecord(g.home, g.league, g.seasonPhase)
        : null,
      awayRecordLine: scorePrefs.showTeamRecord
        ? formatSideRecord(g.away, g.league, g.seasonPhase)
        : null,
      showSeriesRow,
      seriesHomeWins: showSeriesRow && seriesStanding ? seriesStanding.homeWins : null,
      seriesAwayWins: showSeriesRow && seriesStanding ? seriesStanding.awayWins : null,
    };
  }, [nextGameAfterPost, language, formatSideRecord, scorePrefs.showTeamRecord]);

  const firstFreeNoticeDisplay = useMemo(() => {
    if (!proPickFirstFreeNotice) return null;
    const g = proPickFirstFreeNotice;
    const homeId =
      typeof (g.home as { teamId?: unknown } | undefined)?.teamId === "string"
        ? String((g.home as { teamId: string }).teamId)
        : "";
    const awayId =
      typeof (g.away as { teamId?: unknown } | undefined)?.teamId === "string"
        ? String((g.away as { teamId: string }).teamId)
        : "";
    const homeN =
      NBA_TEAM_NAME_BY_ID[homeId] ||
      resolveGameTeamName(g.home, g.homeTeamName, "HOME");
    const awayN =
      NBA_TEAM_NAME_BY_ID[awayId] ||
      resolveGameTeamName(g.away, g.awayTeamName, "AWAY");
    return {
      homeTitle: scoreboardTeamLabelForNextModal(g.league, homeN, "en"),
      awayTitle: scoreboardTeamLabelForNextModal(g.league, awayN, "en"),
      kickoff: formatKickoffTime(resolveGameStartAt(g), dayTimeZone),
      homePalette: resolveTeamJerseyPalette(g.league, g.home, "#ff6b8a"),
      awayPalette: resolveTeamJerseyPalette(g.league, g.away, "#5aa4ff"),
    };
  }, [proPickFirstFreeNotice, dayTimeZone]);

  useEffect(() => {
    if (!isPredictModalOpen) {
      setProPickFirstFreeNotice(null);
    }
  }, [isPredictModalOpen]);

  useEffect(() => {
    if (!isPredictModalOpen || !selectedGame || !firstFreeOfferReady) return;
    if (proPickFirstFreeNotice) return;
    if (skipFirstFreeNoticeRef.current) {
      skipFirstFreeNoticeRef.current = false;
      return;
    }
    if (isProUser || tutorialActive) return;
    if (String(selectedGame.id ?? "") === TUTORIAL_NBA_GAME_ID) return;
    if (String(selectedGame.league ?? "").toLowerCase() !== "nba") return;
    if (String(selectedGame.seasonPhase ?? "") === "preseason") return;
    const uid = fUser?.uid;
    if (!uid) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        if (await hasProPickFirstFreeNoticeSeenNative(uid)) return;
        if (cancelled) return;
        setProPickFirstFreeNotice(selectedGame);
      })();
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isPredictModalOpen,
    selectedGame,
    firstFreeOfferReady,
    proPickFirstFreeNotice,
    isProUser,
    tutorialActive,
    fUser?.uid,
  ]);

  useEffect(() => {
    if (!isPredictModalOpen) return;
    if (scoreHome === "" || scoreAway === "") {
      setWinner(null);
      return;
    }
    const homeNum = Number(scoreHome);
    const awayNum = Number(scoreAway);
    if (
      !Number.isFinite(homeNum) ||
      !Number.isFinite(awayNum) ||
      homeNum < 0 ||
      awayNum < 0
    ) {
      setWinner(null);
      return;
    }
    if (homeNum > awayNum) {
      setWinner("home");
      return;
    }
    if (awayNum > homeNum) {
      setWinner("away");
      return;
    }
    if (isKnockoutPredict) {
      setWinner(pkWinner);
      return;
    }
    if (isSoccerPredict) {
      setWinner("draw");
      return;
    }
    setWinner(null);
  }, [
    isPredictModalOpen,
    scoreHome,
    scoreAway,
    isSoccerPredict,
    isKnockoutPredict,
    pkWinner,
  ]);

  useEffect(() => {
    if (!isPredictModalOpen || !selectedGame || !fUser?.uid) return;
    if (predictSpectatorStartedNoPost) return;
    const gameId = String(selectedGame.id ?? "");
    if (!gameId) return;
    if (myPostIdByGameId[gameId]) return;
    const key = draftStorageKey(fUser.uid, gameId);
    void AsyncStorage.setItem(
      key,
      JSON.stringify({
        winner,
        scoreHome,
        scoreAway,
      })
    );
  }, [
    isPredictModalOpen,
    predictSpectatorStartedNoPost,
    selectedGame,
    fUser?.uid,
    winner,
    scoreHome,
    scoreAway,
    myPostIdByGameId,
  ]);

  const predictedGameIdsForList = useMemo(
    () => predictedIdsForVisibleGames(fUser?.uid, gameIdSet, predictedGameIds),
    [fUser?.uid, gameIdSet, predictedGameIds]
  );
  const myPostsHydrated = useScheduleMyPostsPersistNative(fUser?.uid);
  /** 端末保存にも無く、予想の有無が分からない試合（保存分は先に塗って裏で取り直す） */
  const missingRemotePredictionIds = useMemo(() => {
    if (!fUser || gameIdSet.size === 0) return [];
    return unknownScheduleMyPostGameIds(fUser.uid, [...gameIdSet]).filter(
      (id) => !isLocalOnlyScheduleGameId(id)
    );
    // predictedGameIds: 取得が終わったら待ちを解く（無いと毎回タイマー満了まで隠れる）
  }, [fUser, gameIdSet, myPostsHydrated, predictedGameIds]);
  const [predictionWaitExpired, setPredictionWaitExpired] = useState(false);
  useEffect(() => {
    if (missingRemotePredictionIds.length === 0) {
      setPredictionWaitExpired(false);
      return;
    }
    /** 起動直後は Firestore の初回クエリが遅く、長く隠すと「初回が遅い」に直結する */
    const waitMs = 380;
    const t = setTimeout(() => setPredictionWaitExpired(true), waitMs);
    return () => clearTimeout(t);
  }, [missingRemotePredictionIds]);
  /**
   * 未取得の予想を青で先塗りしない。ただしチュートリアル中やプレビュー試合、
   * 0.38s 超過では一覧を隠さない（穴が測れず案内が中央モーダルのまま固まる）。
   * Android は Firestore が遅く一覧隠しが初回遅延に直結するため、待たずに出す。
   */
  const predictionPaintPending = Boolean(
    Platform.OS !== "android" &&
      !tutorialActive &&
      missingRemotePredictionIds.length > 0 &&
      !predictionWaitExpired
  );

  useEffect(() => {
    let alive = true;
    async function fetchPostsForGameIds(need: string[]): Promise<ScheduleMyPostsMap> {
      if (need.length === 0) return {};
      return fetchMyPostsForGameIdsNative(need);
    }
    async function loadMyPredictions() {
      if (!fUser) {
        setPredictedGameIds(new Set());
        setMyPostIdByGameId({});
        setMyPredictionByGameId({});
        return;
      }
      const gameIds = gameIdsKey ? gameIdsKey.split(",") : [];
      if (gameIds.length === 0) return;
      const localOnlyIds = gameIds.filter((id) => isLocalOnlyScheduleGameId(id));
      if (localOnlyIds.length > 0) {
        mergeScheduleMyPostsCache(fUser.uid, localOnlyIds, {});
      }
      try {
        // 予想保存後の再読込では absent を捨てて差分取得
        if (myPredictionsReloadNonce > 0) {
          clearScheduleMyPostsAbsent(
            fUser.uid,
            gameIds.filter((id) => !isLocalOnlyScheduleGameId(id))
          );
        }
        const applyMap = (found: ScheduleMyPostsMap) => {
          const ids = new Set<string>();
          const postMap: Record<string, string> = {};
          const predictionMap: Record<
            string,
            {
              winner: "home" | "away" | "draw";
              score: { home: number; away: number };
              comment: string;
              updatedAt?: unknown;
              goalScorer?: unknown;
              postStats?: Record<string, unknown> | null;
            }
          > = {};
          for (const [gameId, row] of Object.entries(found)) {
            if (!gameIdSet.has(gameId)) continue;
            ids.add(gameId);
            postMap[gameId] = row.postId;
            if (
              (row.winner === "home" ||
                row.winner === "away" ||
                row.winner === "draw") &&
              row.score
            ) {
              predictionMap[gameId] = {
                winner: row.winner,
                score: row.score,
                comment: row.comment ?? "",
                updatedAt: row.updatedAt ?? null,
                goalScorer: row.goalScorer ?? null,
                postStats: row.postStats ?? null,
              };
            }
          }
          setPredictedGameIds(ids);
          setMyPostIdByGameId(postMap);
          setMyPredictionByGameId(predictionMap);
        };

        applyMap(peekScheduleMyPosts(fUser.uid, gameIds));

        const needDay = missingScheduleMyPostGameIds(fUser.uid, gameIds).filter(
          (id) => !isLocalOnlyScheduleGameId(id)
        );
        if (needDay.length > 0) {
          const foundDay = await fetchPostsForGameIds(needDay);
          if (!alive) return;
          mergeScheduleMyPostsCache(fUser.uid, needDay, foundDay);
          applyMap(peekScheduleMyPosts(fUser.uid, gameIds));
        }

        const needWindow = missingScheduleMyPostGameIds(
          fUser.uid,
          windowGameIds
        ).filter((id) => !isLocalOnlyScheduleGameId(id));
        if (needWindow.length === 0) return;
        const foundWindow = await fetchPostsForGameIds(needWindow);
        if (!alive) return;
        mergeScheduleMyPostsCache(fUser.uid, needWindow, foundWindow);
        applyMap(peekScheduleMyPosts(fUser.uid, gameIds));
      } catch {
        if (!alive) return;
        const remoteIds = gameIds.filter((id) => !isLocalOnlyScheduleGameId(id));
        if (remoteIds.length > 0) {
          mergeScheduleMyPostsCache(fUser.uid, remoteIds, {});
        }
        setPredictedGameIds(new Set());
        setMyPostIdByGameId({});
        setMyPredictionByGameId({});
      }
    }
    if (myPostsHydrated) void loadMyPredictions();
    return () => {
      alive = false;
    };
  }, [fUser, gameIdsKey, gameIdSet, myPredictionsReloadNonce, windowGameIds, myPostsHydrated]);

  /** リザルトで投稿削除されたとき、一覧の「予想済み」を外す */
  useEffect(() => {
    return subscribeScheduleMyPostDeleted(({ gameId }) => {
      const gid = String(gameId ?? "").trim();
      if (!gid) return;
      setPredictedGameIds((prev) => {
        if (!prev.has(gid)) return prev;
        const next = new Set(prev);
        next.delete(gid);
        return next;
      });
      setMyPostIdByGameId((prev) => {
        if (!prev[gid]) return prev;
        const next = { ...prev };
        delete next[gid];
        return next;
      });
      setMyPredictionByGameId((prev) => {
        if (!prev[gid]) return prev;
        const next = { ...prev };
        delete next[gid];
        return next;
      });
    });
  }, []);

  const t = useMemo(() => getGamesTexts(gamesLanguage), [gamesLanguage]);

  const selectedDayKey = toDateKeyInTimeZone(selectedDate, dayTimeZone);
  batchModeRef.current = batchMode;

  useEffect(() => {
    if (planLoading || isProUser || !batchMode) return;
    setBatchMessage(null);
    setBatchPickupOnly(false);
    setBatchMode(false);
  }, [planLoading, isProUser, batchMode]);

  const prevSelectedDayKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevSelectedDayKeyRef.current;
    prevSelectedDayKeyRef.current = selectedDayKey;
    if (!prev || !selectedDayKey || prev === selectedDayKey) return;
    setBatchMessage(null);
    setBatchPickupOnly(false);
    setBatchMode(false);
  }, [selectedDayKey]);
  const { scheduleBlockKey, listShellIntro, richScheduleMotion } =
    useGamesListShellIntro({
      reduceMotion,
      league: selectedLeague,
      selectedDayKey,
      filterKey: "all",
      isLoading: showInitialSkeleton,
    });
  const cardListEntranceVariant: "full" | "light" =
    listShellIntro === "page" ? "full" : "light";
  const webGamesMotion = !reduceMotion;
  /** ヘッダー・日付ストリップはリーグ切替時のみ再入場（Web は filter 変更で topBar を再アニメしない） */
  const headerMotionKey = selectedLeague;

  /** フェッチでスケルトン→本表示になった直後だけチップ入場を付け、その後は日付窓がずれても再アニメしない */
  useEffect(() => {
    if (showInitialSkeleton) {
      setDayStripEntranceEnabled(true);
      return;
    }
    const t = setTimeout(() => setDayStripEntranceEnabled(false), 900);
    return () => clearTimeout(t);
  }, [showInitialSkeleton]);

  useEffect(() => {
    mainScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [selectedDate, selectedLeague]);

  /**
   * 今日がすべて終了なら翌日へ（手動で今日に戻した直後など、窓内再フェッチなしのケース）。
   * 初回は `useTodayGames` のフェッチ完了時に同一バッチで寄せるため、loading 中は動かさない。
   */
  useEffect(() => {
    if (loading) return;
    if (skipAutoAdvanceRef.current) {
      skipAutoAdvanceRef.current = false;
      return;
    }
    const isToday = isSameLocalDay(startOfLocalDay(selectedDate), today);
    if (!isToday) {
      suppressAutoAdvanceForTodayRef.current = false;
      return;
    }
    if (suppressAutoAdvanceForTodayRef.current) return;
    if (!games.length) return;
    const allFinished = games.every(
      (game) => resolveGameStatus(game as Record<string, unknown>) === "final"
    );
    if (!allFinished) {
      suppressAutoAdvanceForTodayRef.current = true;
      return;
    }
    const currentKey = toDateKeyInTimeZone(selectedDate, dayTimeZone);
    const nextKey = dateKeysForDayStrip.find((k) => k > currentKey);
    const nextDay = nextKey ? parseDateKeyInTimeZone(nextKey, dayTimeZone) : null;
    /** 試合なしの翌日へ送ると月頭の試合日に着地し直すため、次の試合日が分かるまで動かさない */
    if (!nextDay) return;
    setSelectedDate(nextDay);
  }, [loading, games, selectedDate, setSelectedDate, today, dateKeysForDayStrip, dayTimeZone]);

  /**
   * チュートリアルは専用試合を持たない。
   * 開始日（今日）に一番近い本番の試合日へ寄せ、その日のカードで案内する。
   */
  useEffect(() => {
    if (!tutorialActive) {
      tutorialNearestFetchRef.current = null;
      return;
    }
    const todayKey = toDateKeyInTimeZone(today, dayTimeZone);
    const current = toDateKeyInTimeZone(selectedDate, dayTimeZone);
    if (games.length === 0) {
      const memoryNearest = pickNearestDateKey(todayKey, dateKeysForDayStrip);
      if (memoryNearest && memoryNearest !== current) {
        const next = parseDateKeyInTimeZone(memoryNearest, dayTimeZone);
        if (next) setSelectedDate(next);
      }
    }
    if (tutorialNearestFetchRef.current === welcomeIntroSession) return;
    tutorialNearestFetchRef.current = welcomeIntroSession;

    let cancelled = false;
    void (async () => {
      try {
        const apiDay = await fetchNearestGameDayToLocalDay({
          league: selectedLeague,
          timeZone: dayTimeZone,
          day: today,
          apiBaseUrl: getUniterzApiBaseUrl(),
        });
        if (cancelled) return;
        const apiKey = apiDay
          ? toDateKeyInTimeZone(apiDay, dayTimeZone)
          : null;
        const nearest = pickNearestDateKey(todayKey, [
          ...dateKeysForDayStrip,
          ...(apiKey ? [apiKey] : []),
        ]);
        if (!nearest) return;
        const selectedKey = toDateKeyInTimeZone(selectedDate, dayTimeZone);
        if (nearest === selectedKey) return;
        const next = parseDateKeyInTimeZone(nearest, dayTimeZone);
        if (next) setSelectedDate(next);
      } catch {
        /* 最寄り探索失敗でも案内は続ける */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    tutorialActive,
    welcomeIntroSession,
    today,
    dateKeysForDayStrip,
    selectedDate,
    selectedLeague,
    games.length,
    setSelectedDate,
  ]);

  function leaveBatchForOtherDay(nextDate: Date) {
    if (!batchModeRef.current) return;
    const nextKey = toDateKeyInTimeZone(nextDate, dayTimeZone);
    if (!nextKey || nextKey === selectedDayKey) return;
    setBatchMessage(null);
    setBatchPickupOnly(false);
    setBatchMode(false);
  }

  function selectDateManually(nextDate: Date) {
    skipAutoAdvanceRef.current = true;
    suppressAutoAdvanceForTodayRef.current = true;
    leaveBatchForOtherDay(nextDate);
    setSelectedDate(nextDate);
  }

  function moveToTodayGameDay() {
    if (dayStripDates.length === 0) return;
    skipAutoAdvanceRef.current = true;
    suppressAutoAdvanceForTodayRef.current = true;
    const monthPrefix = toDateKeyInTimeZone(selectedDate, dayTimeZone).slice(0, 7);
    const sorted = [...dayStripDates].sort((a, b) => a.getTime() - b.getTime());
    const todayKey = toDateKeyInTimeZone(today, dayTimeZone);
    const inMonth = sorted.filter((d) =>
      toDateKeyInTimeZone(d, dayTimeZone).startsWith(monthPrefix)
    );
    const pick =
      inMonth.find((d) => toDateKeyInTimeZone(d, dayTimeZone) >= todayKey) ??
      inMonth[inMonth.length - 1];
    if (pick) {
      leaveBatchForOtherDay(pick);
      setSelectedDate(pick);
    }
  }

  function moveToAdjacentMonth(delta: -1 | 1) {
    skipAutoAdvanceRef.current = true;
    suppressAutoAdvanceForTodayRef.current = true;
    if (adjacentMonthHasGames.loading) return;
    const monthStart = shiftCalendarMonthStart(selectedDate, delta, dayTimeZone);
    const firstKey = seasonGameDayKeys
      ? firstGameDayKeyInMonth(seasonGameDayKeys, monthStart, dayTimeZone)
      : null;
    const firstDay = firstKey
      ? parseDateKeyInTimeZone(firstKey, dayTimeZone)
      : null;
    const landing = firstDay ?? monthStart;
    leaveBatchForOtherDay(landing);
    setSelectedDate(landing);
  }

  function goPrevMonth() {
    moveToAdjacentMonth(-1);
  }

  function goNextMonth() {
    moveToAdjacentMonth(1);
  }

  function goPrevGameDay() {
    skipAutoAdvanceRef.current = true;
    suppressAutoAdvanceForTodayRef.current = true;
    const keys = dateKeysForDayStrip;
    if (keys.length > 0) {
      const current = toDateKeyInTimeZone(selectedDate, dayTimeZone);
      const idx = keys.indexOf(current);
      if (idx > 0) {
        const next = parseDateKeyInTimeZone(keys[idx - 1]!, dayTimeZone)!;
        leaveBatchForOtherDay(next);
        setSelectedDate(next);
        return;
      }
      return;
    }
    goPrevDay();
  }

  function goNextGameDay() {
    skipAutoAdvanceRef.current = true;
    suppressAutoAdvanceForTodayRef.current = true;
    const keys = dateKeysForDayStrip;
    if (keys.length > 0) {
      const current = toDateKeyInTimeZone(selectedDate, dayTimeZone);
      const idx = keys.indexOf(current);
      if (idx >= 0 && idx < keys.length - 1) {
        const next = parseDateKeyInTimeZone(keys[idx + 1]!, dayTimeZone)!;
        leaveBatchForOtherDay(next);
        setSelectedDate(next);
        return;
      }
      return;
    }
    goNextDay();
  }

  const pageSwipeGesture = useGamesPageSwipe({
    onSwipeLeft: goNextGameDay,
    onSwipeRight: goPrevGameDay,
    enabled: !loading && !welcomeResting,
  });

  const predictOverlayMarketBar = useMemo(() => {
    if (!selectedGame?.id) return null;
    const g = selectedGame;
    const gameId = String(g.id);
    const homeName = resolveGameTeamName(g.home, g.homeTeamName, "HOME");
    const awayName = resolveGameTeamName(g.away, g.awayTeamName, "AWAY");
    const existingWinner = myPredictionByGameId[gameId]?.winner ?? null;
    const liveWinner = winner ?? existingWinner;
    const accents = resolveMatchupUiAccents(g.league, g.home, g.away);
    const predictionCount = (() => {
      const stored = readGamePredictorCount(g as Record<string, unknown>);
      const hasMine = Boolean(
        myPostIdByGameId[gameId] || myPredictionByGameId[gameId]
      );
      if (stored != null) return Math.max(stored, hasMine ? 1 : 0);
      return hasMine ? 1 : undefined;
    })();
    return {
      gameId,
      league: selectedLeague,
      status: resolveGameStatus(g),
      score: resolveGameScore(g),
      fallbackMarketBias: resolveGameMarketBiasDisplay(
        g as Record<string, unknown>,
        {
          userWinner:
            liveWinner === "home" ||
            liveWinner === "away" ||
            liveWinner === "draw"
              ? liveWinner
              : null,
          predictionCount: predictionCount ?? null,
        }
      ),
      homeColor: accents.homeAccent,
      awayColor: accents.awayAccent,
      homeLabel: toCompactTeamName(g.league, homeName),
      awayLabel: toCompactTeamName(g.league, awayName),
      compact: selectedLeague === "wc",
      userPredictionWinner: liveWinner,
      predictionCount,
    };
  }, [selectedGame, selectedLeague, winner, myPredictionByGameId, myPostIdByGameId]);

  const predictScheduleMeta = useMemo((): PredictModalScheduleMeta | null => {
    if (!selectedGame) return null;
    if (resolveGameStatus(selectedGame) !== "scheduled") return null;
    const startAt = resolveGameStartAt(selectedGame);
    const kickoffValue = formatKickoffDateTime(startAt, language, dayTimeZone);
    const gameId = String(selectedGame.id ?? "");
    const broadcastLabels =
      selectedLeague === "wc"
        ? resolveWcBroadcastLabels(gameId, selectedGame)
        : [];
    if (!startAt && broadcastLabels.length === 0) return null;
    return { kickoffValue, broadcastLabels };
  }, [selectedGame, selectedLeague, language]);

  const wcGoalScorerPreview = useMemo((): PredictModalWcGoalScorer | null => {
    if (!selectedGame || selectedLeague !== "wc") return null;
    const gameId = String(selectedGame.id ?? "");
    const homeSide = selectedGame.home as { teamId?: string } | undefined;
    const awaySide = selectedGame.away as { teamId?: string } | undefined;
    const homeTeamId = homeSide?.teamId;
    const awayTeamId = awaySide?.teamId;
    const homeRaw = scoreHome.trim();
    const awayRaw = scoreAway.trim();
    if (homeRaw === "" || awayRaw === "") return null;
    const score = { home: Number(homeRaw), away: Number(awayRaw) };
    if (
      !Number.isInteger(score.home) ||
      !Number.isInteger(score.away) ||
      score.home < 0 ||
      score.away < 0
    ) {
      return null;
    }
    const storedPick = myPredictionByGameId[gameId]?.goalScorer;
    const pick = normalizeWcGoalScorerPick(storedPick);
    if (
      !pick ||
      !isWcGoalScorerPickValidForPredictedScore(
        pick,
        score,
        homeTeamId,
        awayTeamId
      )
    ) {
      return null;
    }
    const playerName =
      getWcSquadPlayer(pick.teamId, pick.playerId)?.name ?? pick.playerId;
    return { playerName, teamId: pick.teamId };
  }, [selectedGame, selectedLeague, scoreHome, scoreAway, myPredictionByGameId]);

  const predictMergedFinalPreview = useMemo(() => {
    if (!selectedGame || selectedLeague === undefined) return null;
    if (resolveGameStatus(selectedGame) !== "final") return null;
    const gameId = String(selectedGame.id ?? "");
    const stored = myPredictionByGameId[gameId];
    if (!stored) return null;
    const finalScore = resolveGameScore(selectedGame);
    if (!finalScore) return null;
    const homeSide = selectedGame.home as { teamId?: string } | undefined;
    const awaySide = selectedGame.away as { teamId?: string } | undefined;
    return buildPredictModalMergedFinalPreview({
      league: selectedLeague,
      language: gamesLanguage,
      finalScore,
      predictedScore: stored.score,
      stats: stored.postStats ?? null,
      goalScorer: stored.goalScorer,
      homeTeamId: homeSide?.teamId ?? null,
      awayTeamId: awaySide?.teamId ?? null,
      finalOt: resolveFinalMetaOt(selectedGame),
      pkScore: resolvePkScore(selectedGame),
      topScorerCandidates: (selectedGame as { topScorerCandidates?: unknown })
        .topScorerCandidates,
      leadingScorers: (selectedGame as { leadingScorers?: unknown }).leadingScorers,
    });
  }, [selectedGame, selectedLeague, gamesLanguage, myPredictionByGameId]);

  type PredictModalEditBootstrap = {
    postId: string;
    seed?: {
      winner: "home" | "away" | "draw";
      scoreHome: number;
      scoreAway: number;
      goalScorer?: unknown;
    };
  };

  function proceedOpenPredictModal(
    sourceGame: Record<string, unknown>,
    editBootstrap?: PredictModalEditBootstrap
  ) {
    const gameId = String(sourceGame.id ?? "");
    if (editBootstrap?.postId) {
      setMyPostIdByGameId((prev) =>
        prev[gameId] === editBootstrap.postId
          ? prev
          : { ...prev, [gameId]: editBootstrap.postId }
      );
      setPredictedGameIds((prev) => {
        if (prev.has(gameId)) return prev;
        const next = new Set(prev);
        next.add(gameId);
        return next;
      });
      if (editBootstrap.seed) {
        setMyPredictionByGameId((prev) => ({
          ...prev,
          [gameId]: {
            winner: editBootstrap.seed!.winner,
            score: {
              home: editBootstrap.seed!.scoreHome,
              away: editBootstrap.seed!.scoreAway,
            },
            comment: prev[gameId]?.comment ?? "",
            updatedAt: prev[gameId]?.updatedAt,
            goalScorer: editBootstrap.seed!.goalScorer ?? prev[gameId]?.goalScorer,
            postStats: prev[gameId]?.postStats ?? null,
          },
        }));
      }
    }
    const peeked =
      fUser?.uid ? peekScheduleMyPosts(fUser.uid, [gameId])[gameId] : undefined;
    const existingPostId =
      editBootstrap?.postId ?? myPostIdByGameId[gameId] ?? peeked?.postId;
    if (existingPostId && !editBootstrap?.postId) {
      setMyPostIdByGameId((prev) =>
        prev[gameId] === existingPostId
          ? prev
          : { ...prev, [gameId]: existingPostId }
      );
      setPredictedGameIds((prev) => {
        if (prev.has(gameId)) return prev;
        const next = new Set(prev);
        next.add(gameId);
        return next;
      });
    }
    if (
      gameId !== TUTORIAL_NBA_GAME_ID &&
      resolveGameStatus(sourceGame) === "final" &&
      existingPostId
    ) {
      setIsPredictModalOpen(false);
      setSelectedGame(null);
      setResultDetailPostId(existingPostId);
      return;
    }
    const peekedPrediction =
      peeked &&
      (peeked.winner === "home" ||
        peeked.winner === "away" ||
        peeked.winner === "draw") &&
      peeked.score
        ? {
            winner: peeked.winner as "home" | "away" | "draw",
            score: peeked.score,
            comment: peeked.comment ?? "",
            goalScorer: peeked.goalScorer,
          }
        : undefined;
    const existingPrediction = editBootstrap?.seed
      ? {
          winner: editBootstrap.seed.winner,
          score: {
            home: editBootstrap.seed.scoreHome,
            away: editBootstrap.seed.scoreAway,
          },
          comment: "",
          goalScorer: editBootstrap.seed.goalScorer,
        }
      : myPredictionByGameId[gameId] ?? peekedPrediction;
    if (existingPrediction && !myPredictionByGameId[gameId]) {
      setMyPredictionByGameId((prev) => ({
        ...prev,
        [gameId]: {
          winner: existingPrediction.winner,
          score: existingPrediction.score,
          comment: existingPrediction.comment ?? prev[gameId]?.comment ?? "",
          updatedAt: prev[gameId]?.updatedAt,
          goalScorer: existingPrediction.goalScorer ?? prev[gameId]?.goalScorer,
          postStats: prev[gameId]?.postStats ?? null,
        },
      }));
    }
    const started = isGameStarted(sourceGame);
    /** Web 一覧カードの `onOpenPredict`：開始後・未投稿でもオーバーレイを開く（フォームだけ非表示） */
    const spectatorStartedNoPost = Boolean(started && !existingPostId);

    setPredictSpectatorStartedNoPost(spectatorStartedNoPost);
    setWinner(null);
    setPkWinner(null);
    setScoreHome("");
    setScoreAway("");
    setGoalScorerPick(null);
    setPredictToolsTab(null);
    setSelectedGame(sourceGame);
    setPredictModalHideAnimated(false);
    setIsPredictModalOpen(true);

    /** 編集モード初回ヒントはストレージ await で開幕をブロックしない（モーダル表示後に実行） */
    if (existingPostId) {
      void (async () => {
        try {
          const hintSeen = await readEditModeHintShown();
          if (!hintSeen) {
            cyberAlert(t.editModeTitle, t.editModeBody);
            await writeEditModeHintShown();
          }
        } catch {
          // ストレージ不可時は通知を省略（毎回出るよりマシ）
        }
      })();
    }

    if (spectatorStartedNoPost) return;

    if (!fUser?.uid) return;

    if (existingPrediction) {
      setWinner(existingPrediction.winner);
      setScoreHome(String(existingPrediction.score.home));
      setScoreAway(String(existingPrediction.score.away));
      if (
        existingPrediction.score.home === existingPrediction.score.away &&
        (existingPrediction.winner === "home" ||
          existingPrediction.winner === "away")
      ) {
        setPkWinner(existingPrediction.winner);
      } else {
        setPkWinner(null);
      }
      {
        const league = String(sourceGame.league ?? "").toLowerCase();
        setGoalScorerPick(
          league === "nba"
            ? normalizeNbaTopScorerPick(existingPrediction.goalScorer)
            : normalizeWcGoalScorerPick(existingPrediction.goalScorer)
        );
      }
      return;
    }

    void (async () => {
      const key = draftStorageKey(fUser.uid, gameId);
      const raw = await AsyncStorage.getItem(key);
      if (raw) {
        try {
          const draft = JSON.parse(raw) as {
            winner: "home" | "away" | "draw" | null;
            scoreHome: string;
            scoreAway: string;
          };
          setWinner(draft.winner ?? null);
          setScoreHome(draft.scoreHome ?? "");
          setScoreAway(draft.scoreAway ?? "");
        } catch {
          // ignore broken draft
        }
      }
    })();
  }

  async function openPredictModal(
    targetGame?: Record<string, unknown>,
    editBootstrap?: PredictModalEditBootstrap
  ) {
    const sourceGame = targetGame ?? selectedGame;
    if (!sourceGame) {
      setPredictSpectatorStartedNoPost(false);
      return;
    }

    const uid = fUser?.uid;
    if (
      uid &&
      !editBootstrap &&
      !tutorialActive &&
      !predictedGameIds.has(String(sourceGame.id ?? "")) &&
      isPreseasonPredictNoticeTarget({
        seasonPhase: sourceGame.seasonPhase,
        status: resolveGameStatus(sourceGame),
      }) &&
      !isGameStarted(sourceGame) &&
      !(await readPreseasonPredictNoticeSeenNative(uid))
    ) {
      setPreseasonNoticeGame(sourceGame);
      return;
    }

    proceedOpenPredictModal(sourceGame, editBootstrap);
  }

  function closePreseasonNotice() {
    setPreseasonNoticeGame(null);
  }

  function confirmPreseasonNotice() {
    const g = preseasonNoticeGame;
    const uid = fUser?.uid;
    if (uid) void writePreseasonPredictNoticeSeenNative(uid);
    setPreseasonNoticeGame(null);
    if (g) {
      scheduleAfterPredictModalDismissed(() => proceedOpenPredictModal(g));
    }
  }

  /** アワード/順位予想の戻る → 旧メニューフラグをクリア */
  useEffect(() => {
    if (!routeParams?.openMenu) return;
    navigation.setParams({ openMenu: undefined });
  }, [routeParams?.openMenu, navigation]);

  /** リザルト一覧などから `openPredictGameId` で予想モーダルを開く */
  useEffect(() => {
    const gameId = routeParams?.openPredictGameId?.trim();
    if (!gameId || authStatus !== "ready") return;
    if (predictDeepLinkProcessingRef.current === gameId) return;

    predictDeepLinkProcessingRef.current = gameId;
    let cancelled = false;

    void (async () => {
      try {
        const loaded = await fetchPublicGameDoc({
          gameId,
          view: "slim",
          includePeers: false,
          apiBaseUrl: getUniterzApiBaseUrl(),
        });
        if (cancelled) return;
        const postId = routeParams?.openPredictPostId?.trim();
        const seed = routeParams?.openPredictSeed;
        const expandScoreForm = routeParams?.expandScoreForm;
        const openPredictNbaToolsTab = routeParams?.openPredictNbaToolsTab;
        navigation.setParams({
          openPredictGameId: undefined,
          expandScoreForm: undefined,
          openPredictPostId: undefined,
          openPredictSeed: undefined,
          openPredictNbaToolsTab: undefined,
        });
        if (!loaded.exists || !loaded.game) return;
        const raw = loaded.game;
        if (expandScoreForm) {
          setExpandScoreFormWhenEditing(true);
        }
        const editBootstrap =
          postId != null && postId.length > 0
            ? {
                postId,
                seed:
                  seed &&
                  typeof seed.scoreHome === "number" &&
                  typeof seed.scoreAway === "number"
                    ? seed
                    : undefined,
              }
            : undefined;
        await openPredictModal(raw, editBootstrap);
        if (
          openPredictNbaToolsTab === "insight" ||
          openPredictNbaToolsTab === "injuries" ||
          openPredictNbaToolsTab === "stats" ||
          openPredictNbaToolsTab === "roster"
        ) {
          requestAnimationFrame(() => {
            tutorialSelectPredictToolsTab(openPredictNbaToolsTab);
          });
        }
      } finally {
        if (predictDeepLinkProcessingRef.current === gameId) {
          predictDeepLinkProcessingRef.current = null;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // openPredictModal は state 更新主体のため deps に含めない
    // eslint-disable-next-line react-hooks/exhaustive-deps -- routeParams の深リンクのみ
  }, [
    routeParams?.openPredictGameId,
    routeParams?.expandScoreForm,
    routeParams?.openPredictNbaToolsTab,
    authStatus,
    navigation,
  ]);

  async function handleNextGameModalYes(dontShowAgain: boolean) {
    if (dontShowAgain && fUser?.uid) await writePredictNextGameModalSkip(fUser.uid);
    const g = nextGameAfterPost;
    setNextGameAfterPost(null);
    if (g) {
      skipFirstFreeNoticeRef.current = true;
      requestAnimationFrame(() => {
        void openPredictModal(g);
      });
    }
  }

  async function handleNextGameModalNo(dontShowAgain: boolean) {
    if (dontShowAgain && fUser?.uid) await writePredictNextGameModalSkip(fUser.uid);
    setNextGameAfterPost(null);
  }

  async function handleProPickFirstFreeLater() {
    const uid = fUser?.uid;
    if (uid) await markProPickFirstFreeNoticeSeenNative(uid);
    setProPickFirstFreeNotice(null);
  }

  async function handleProPickFirstFreeOpen() {
    const game = proPickFirstFreeNotice;
    const uid = fUser?.uid;
    const openedId = String(game?.id ?? selectedGameId);
    setProPickFirstFreeNotice(null);
    if (uid) await markProPickFirstFreeNoticeSeenNative(uid);
    if (openedId) {
      const r = await requestProPickUnlock({
        apiBase: getUniterzApiBaseUrl(),
        gameId: openedId,
        adWatched: false,
      });
      if (r?.unlocked) markProPickUnlockConfirmed(openedId);
    }
    requestAnimationFrame(() => {
      tutorialSelectPredictToolsTab("insight");
    });
  }

  async function handleSubmitPrediction() {
    if (!selectedGame) {
      return;
    }
    const gameId = String(selectedGame.id ?? "");
    if (!fUser) {
      return;
    }
    if (scoreHome.trim() === "" || scoreAway.trim() === "") {
      cyberAlert(t.missingWinnerTitle, t.predictionNeedsScoresBody);
      return;
    }

    const homeNum = Number(scoreHome);
    const awayNum = Number(scoreAway);
    const league = selectedGame.league;
    /** 得点から勝者を補完（NBA で winner が一時的に null でも投稿できるように） */
    const winnerForSubmit =
      winner ??
      (Number.isFinite(homeNum) && Number.isFinite(awayNum)
        ? homeNum > awayNum
          ? "home"
          : awayNum > homeNum
            ? "away"
            : isSoccerPredict
              ? "draw"
              : isKnockoutPredict
                ? pkWinner
                : null
        : null);
    const validated = validateClientPrediction({
      winner: winnerForSubmit,
      scoreHome: homeNum,
      scoreAway: awayNum,
      league,
      knockout: isKnockoutPredict,
      pkWinner,
    });
    if (!validated.ok) {
      const body = clientPredictionErrorBody(t, validated.code);
      cyberAlert(t.invalidInputTitle, body);
      return;
    }

    if (!gameId) {
      cyberAlert(t.submitErrorTitle, t.submitNoGameIdBody);
      return;
    }

    /** チュートリアル用モック試合 — API を叩かず結果フェーズへ */
    if (isGameStarted(selectedGame)) {
      cyberAlert(t.submitLockedTitle, t.submitLockedBody);
      return;
    }

    if (!getUniterzApiBaseUrl()) {
      cyberAlert(t.apiBaseMissingTitle, t.apiBaseMissingBody);
      return;
    }

    setPredictSubmitting(true);
    try {
      const existingPostId = myPostIdByGameId[gameId];
      const isEditing = Boolean(existingPostId);
      const payload = buildClientPredictionPayload({
        validated: validated.value,
        league,
        goalScorerPick,
        homeTeamId: (selectedGame.home as { teamId?: string } | undefined)
          ?.teamId,
        awayTeamId: (selectedGame.away as { teamId?: string } | undefined)
          ?.teamId,
      });
      const goalScorer = payload.goalScorer ?? undefined;
      if (existingPostId) {
        await updatePredictionPostApi(existingPostId, {
          winner: payload.winner,
          scoreHome: payload.score.home,
          scoreAway: payload.score.away,
          goalScorer,
        });
      } else {
        try {
          await createPredictionPostApi({
            gameId,
            winner: payload.winner,
            scoreHome: payload.score.home,
            scoreAway: payload.score.away,
            goalScorer,
          });
        } catch (err) {
          if (
            err instanceof PredictionApiError &&
            err.code === "duplicate" &&
            err.existingPostId
          ) {
            await updatePredictionPostApi(err.existingPostId, {
              winner: payload.winner,
              scoreHome: payload.score.home,
              scoreAway: payload.score.away,
              goalScorer,
            });
          } else {
            throw err;
          }
        }
      }

      const currentLeague = String(selectedGame.league ?? "");
      const nextPredictedIds = new Set(predictedGameIds);
      nextPredictedIds.add(gameId);
      const nextGame =
        !isEditing
          ? findNextUnpredictedGame(
              gameId,
              currentLeague,
              games,
              nextPredictedIds,
              !isProUser
            )
          : null;
      const promptUid = fUser?.uid ?? null;
      const skipNextModal =
        !isEditing && promptUid != null
          ? await readPredictNextGameModalSkip(promptUid)
          : false;
      const countsForPostPrompt =
        !isEditing &&
        promptUid != null &&
        !tutorialActive &&
        gameId !== TUTORIAL_NBA_GAME_ID &&
        currentLeague.toLowerCase() === "nba" &&
        String(selectedGame.seasonPhase ?? "") !== "preseason";
      const submittedIsPickup = isNbaPickupGame(
        selectedGame as { isPickup?: unknown; pickupWeekKey?: unknown }
      );
      /** 今の投稿でその日（表示中の日・同リーグ）の予想対象が全部埋まった。無料はピックアップだけが対象 */
      const dayPredictionsComplete =
        countsForPostPrompt &&
        (isProUser || submittedIsPickup) &&
        !games.some((g) => {
          const id = String(g.id ?? "");
          if (!id || nextPredictedIds.has(id)) return false;
          if (String(g.league ?? "") !== currentLeague) return false;
          if (isGameStarted(g)) return false;
          if (
            !isProUser &&
            !isNbaPickupGame(
              g as { isPickup?: unknown; pickupWeekKey?: unknown }
            )
          ) {
            return false;
          }
          return true;
        });
      const inviteSeen =
        promptUid != null && countsForPostPrompt
          ? await readDayCompleteInviteSeenNative(promptUid)
          : true;
      const postPrompt: PostPrompt | null =
        dayPredictionsComplete && !inviteSeen
          ? "invite"
          : countsForPostPrompt &&
              inviteSeen &&
              !isProUser &&
              !submittedIsPickup &&
              promptUid != null &&
              (await readProLeagueUpsellDueNative(promptUid))
            ? "pro"
            : null;

      setPredictedGameIds(nextPredictedIds);
      setMyPredictionsReloadNonce((prev) => prev + 1);
      /** ヒント途中で予想したら試合タブのヒントは済み扱い（残すと他タブのヒントが止まる） */
      if (isTutorialGamesSubstep(tutorialPhase)) {
        void markTutorialPageTipSeenNative(fUser?.uid, "games");
        setTutorialPhaseAndStore(null);
      }
      if (fUser?.uid) {
        /** Result 一覧の短 TTL キャッシュを捨て、タブ再訪で新投稿が見えるようにする */
        invalidateResultPostsListCache(fUser.uid);
        await AsyncStorage.removeItem(draftStorageKey(fUser.uid, gameId));
      }

      setWinner(null);
      setPkWinner(null);
      setScoreHome("");
      setScoreAway("");
      setGoalScorerPick(null);
      setPredictToolsTab(null);
      setPredictModalHideAnimated(true);
      setIsPredictModalOpen(false);
      setSelectedGame(null);

      /** 新規登録の初期設定を終えた人の最初の投稿だけ、UNIT の案内を 1 回出す */
      const showFirstPostUnit =
        !isEditing &&
        !tutorialActive &&
        gameId !== TUTORIAL_NBA_GAME_ID &&
        fUser?.uid != null &&
        (await takeFirstPostUnitPendingNative(fUser.uid));
      scheduleAfterPredictModalDismissed(() => {
        const continueAfterPostUi = () => {
          if (showFirstPostUnit) {
            setFirstPostUnitOpen(true);
            return;
          }
          if (isEditing) {
            cyberAlert(t.updateDone, t.updateDoneOnly);
          } else if (nextGame && !skipNextModal) {
            setNextGameAfterPost(nextGame);
          } else if (postPrompt) {
            cyberAlert(t.postDone, t.postDoneOnly, [
              { text: "OK", onPress: () => setPostPromptWanted(postPrompt) },
            ]);
          } else {
            cyberAlert(t.postDone, t.postDoneOnly);
          }
        };

        /** DEV の掲載イメージ。新規1試合の送信直後。本番の予想完了には出さない。 */
        if (
          __DEV__ &&
          !isEditing &&
          !tutorialActive &&
          gameId !== TUTORIAL_NBA_GAME_ID
        ) {
          afterSponsorContinueRef.current = () => {
            if (showFirstPostUnit) {
              setFirstPostUnitOpen(true);
              return;
            }
            if (nextGame && !skipNextModal) {
              setNextGameAfterPost(nextGame);
              return;
            }
            if (postPrompt) setPostPromptWanted(postPrompt);
          };
          setSponsorAfterPostOpen(true);
          return;
        }

        // 新規投稿の直後だけ通知プリマー（編集・チュートリアルは出さない）
        if (
          !isEditing &&
          !tutorialActive &&
          gameId !== TUTORIAL_NBA_GAME_ID
        ) {
          requestPushPermissionPrimerAfterPredict(continueAfterPostUi);
          return;
        }
        continueAfterPostUi();
      });
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : t.postErrorBody;
      cyberAlert(t.postErrorTitle, msg);
    } finally {
      setPredictSubmitting(false);
    }
  }

  const openPredictModalRef = useRef(openPredictModal);
  openPredictModalRef.current = openPredictModal;
  const openPredictModalStable = useCallback((game: Record<string, unknown>) => {
    void openPredictModalRef.current(game);
  }, []);

  /**
   * シーズン予想の案内 — チュートリアル済み・他モーダルなしのときだけ 1 回。
   * 締切 24 時間前からは「もうした？」版を別に 1 回（この窓では通常版は出さない）。
   */
  const [seasonInviteOpen, setSeasonInviteOpen] = useState(false);
  const [seasonInviteLastCall, setSeasonInviteLastCall] = useState(false);
  const seasonInviteWanted =
    seasonPredictPending.awards || seasonPredictPending.standings;
  /** 投稿直後〜招待 / Pro 案内までの一連のモーダル中 */
  const postFlowModalActive =
    isPredictModalOpen ||
    nextGameAfterPost != null ||
    firstPostUnitOpen ||
    sponsorAfterPostOpen ||
    preseasonNoticeGame != null ||
    postPromptWanted != null ||
    postPromptOpen != null;
  const seasonInviteBlocked =
    !isFocused ||
    firstRunSetupGate !== "done" ||
    !gamesTutorialChecked ||
    tutorialActive ||
    postFlowModalActive ||
    isGameDetailModalVisible ||
    resultDetailPostId != null ||
    calendarOpen;
  useEffect(() => {
    const uid = fUser?.uid;
    if (!uid || !seasonInviteWanted || seasonInviteOpen || seasonInviteBlocked) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    void (async () => {
      const lastCall = isSeasonPredictLastCallWindow();
      const seen = lastCall
        ? await readSeasonPredictLastCallSeenNative(uid)
        : await readSeasonPredictInviteSeenNative(uid);
      if (seen || cancelled) return;
      timer = setTimeout(() => {
        if (cancelled) return;
        if (!claimLaunchPromptSlot(SEASON_INVITE_SLOT_ID)) return;
        void writeSeasonPredictInviteSeenNative(uid);
        if (lastCall) void writeSeasonPredictLastCallSeenNative(uid);
        setSeasonInviteLastCall(lastCall);
        setSeasonInviteOpen(true);
      }, SEASON_PREDICT_INVITE_DELAY_MS);
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [
    fUser?.uid,
    seasonInviteWanted,
    seasonInviteOpen,
    seasonInviteBlocked,
    launchSlotTick,
  ]);
  const closeSeasonInvite = useCallback(() => {
    setSeasonInviteOpen(false);
    releaseLaunchPromptSlot(SEASON_INVITE_SLOT_ID);
  }, []);

  /** 「投稿完了」の OK のあと — アラートが閉じ切ってから、起動時モーダルと重ねずに出す */
  const postPromptBlocked =
    !isFocused ||
    firstRunSetupGate !== "done" ||
    tutorialActive ||
    isPredictModalOpen ||
    nextGameAfterPost != null ||
    firstPostUnitOpen ||
    preseasonNoticeGame != null ||
    seasonInviteOpen ||
    isGameDetailModalVisible ||
    resultDetailPostId != null;
  useEffect(() => {
    const uid = fUser?.uid;
    if (!uid || !postPromptWanted || postPromptOpen || postPromptBlocked) {
      return;
    }
    let cancelled = false;
    const kind = postPromptWanted;
    const cancelSchedule = scheduleAfterPredictModalDismissed(() => {
      if (cancelled) return;
      if (!claimLaunchPromptSlot(POST_PROMPT_SLOT_ID)) return;
      if (kind === "invite") void writeDayCompleteInviteSeenNative(uid);
      else void writeProLeagueUpsellShownNative(uid);
      setPostPromptWanted(null);
      setPostPromptOpen(kind);
    });
    return () => {
      cancelled = true;
      cancelSchedule();
    };
  }, [
    fUser?.uid,
    postPromptWanted,
    postPromptOpen,
    postPromptBlocked,
    launchSlotTick,
  ]);
  const closePostPrompt = useCallback(() => {
    setPostPromptOpen(null);
    releaseLaunchPromptSlot(POST_PROMPT_SLOT_ID);
  }, []);

  const getGameCardCenterBlockForList = useCallback(
    (game: Record<string, unknown>) =>
      getGameCardCenterBlock(game, language, dayTimeZone, scorePrefs),
    [language, dayTimeZone, scorePrefs]
  );
  const cardListStyles = useMemo(
    () => ({ ...styles, ...gameCardListStyles }),
    []
  );
  const tutorialRegisterPickupLabel = tutorialPhase === "gamesPickup";

  const cardListProps: GameCardListProps = useMemo(
    () => ({
      games,
      enteringAnimationEnabled: webGamesMotion,
      entranceVariant: cardListEntranceVariant,
      predictedGameIds: predictedGameIdsForList,
      myPredictionByGameId,
      language,
      t,
      styles: cardListStyles,
      openPredictModal: openPredictModalStable,
      resolveGameTeamName,
      toCompactTeamName,
      isSoccerLeague,
      resolveGameStatus,
      isGameStarted,
      resolveLeagueColor,
      getGameCardCenterBlock: getGameCardCenterBlockForList,
      resolveSeriesLabel: resolveSeriesLabelForList,
      resolveSeriesPair: resolveSeriesPairForList,
      getTeamRecordLabel: formatSideRecord,
      hideTeamRecord: !scorePrefs.showTeamRecord,
      teamRecordById,
      resolveTeamJerseyPalette,
      tutorialRegisterMatchCard: tutorialPhase === "games",
      tutorialRegisterPickupLabel,
      shellVariant: "lineFrame",
      pickupMark: "left",
      batchEdit: null,
    }),
    [
      games,
      webGamesMotion,
      cardListEntranceVariant,
      predictedGameIdsForList,
      myPredictionByGameId,
      language,
      t,
      cardListStyles,
      openPredictModalStable,
      getGameCardCenterBlockForList,
      resolveSeriesLabelForList,
      resolveSeriesPairForList,
      formatSideRecord,
      scorePrefs.showTeamRecord,
      teamRecordById,
      tutorialPhase,
      tutorialRegisterPickupLabel,
    ]
  );

  return (
    <ScrollVisibilityProvider margin={360}>
    <View style={styles.screenRoot}>
      <View style={screenShellStyle}>
      <TutorialWelcomeWorldCameraNative
        active={welcomeBrandInWorld}
        flying={welcomeWorldFly}
        onFlyComplete={
          welcomeBrandInWorld
            ? () => {
                const dest = welcomeFlyDestRef.current;
                if (dest === "skip") {
                  completeTutorialFully();
                  return;
                }
                if (dest === "features") {
                  setTutorialLiveTrackNative("features");
                  setTutorialHorizonSubstepNative(0);
                  void (async () => {
                    await writeTutorialLivePhaseNative("horizon");
                    setTutorialPhase("horizon");
                    tabNavigation.navigate("ProfileTab", {
                      screen: "ProfileHome",
                      params: {},
                      pop: true,
                    });
                  })();
                  return;
                }
                setTutorialLiveTrackNative("full");
                setTutorialPhaseAndStore(TUTORIAL_GAMES_FIRST_SUBSTEP);
              }
            : undefined
        }
        overlay={
          welcomeBrandInWorld ? (
            welcomeFlyDest === "skip" ? (
              <View pointerEvents="none" />
            ) : (
              <TutorialLiveCoachNative
                key={`welcome-intro-${welcomeIntroSession}`}
                open
                embedInCamera
                title={welcomeBriefing.title}
                body={welcomeBriefing.body}
                skipLabel={tutorialCopy.tutorial.skip}
                nextLabel={welcomeBriefing.nextLabel}
                altNextLabel={welcomeBriefing.altNextLabel}
                visual="welcome"
                {...skipConfirm}
                onSkip={completeTutorialFully}
                onWelcomeFlyStart={(dest) => {
                  welcomeFlyDestRef.current = dest;
                  setWelcomeFlyDest(dest);
                  setWelcomeWorldFly(true);
                  if (dest === "features") setTutorialLiveTrackNative("features");
                }}
                onNext={() => {
                  setTutorialLiveTrackNative("full");
                  setTutorialPhaseAndStore(TUTORIAL_GAMES_FIRST_SUBSTEP);
                }}
                onAltNext={() => {
                  setTutorialLiveTrackNative("features");
                  setTutorialHorizonSubstepNative(0);
                  void (async () => {
                    await writeTutorialLivePhaseNative("horizon");
                    setTutorialPhase("horizon");
                    tabNavigation.navigate("ProfileTab", {
                      screen: "ProfileHome",
                      params: {},
                      pop: true,
                    });
                  })();
                }}
              />
            )
          ) : null
        }
      >
      <View style={styles.welcomeWorldColumn}>
      {brandShelfInCamera ? (
        <UniterzBrandShelfNative includeSafeAreaTop title="UNITERZ" />
      ) : null}
      <GestureDetector gesture={pageSwipeGesture}>
      <View style={styles.mainColumn}>
      {/* 引っ張って更新で動くのは日付ストリップより下だけにする */}
      <View style={[styles.gamesFixedHeader, { paddingTop: topContentPadY }]}>
      <View style={styles.gamesHeaderShell}>
        <View style={styles.gamesHeaderTitleRow}>
          <View style={styles.gamesHeaderSideLeft}>
            <Animated.View
              key={`predict-${headerMotionKey}`}
              entering={webGamesMotion ? gamesTopBarFilterEntering : undefined}
            >
              <GamesSeasonPredictHeaderButtonsNative
                onAwards={() =>
                  navigation.navigate("SeasonPredict", { mode: "awards" })
                }
                onStandings={() =>
                  navigation.navigate("SeasonPredict", { mode: "standings" })
                }
                awardsLabel={i18nT(normalizeLanguage(language) ?? "en").games.awardsPredict}
                standingsLabel={
                  i18nT(normalizeLanguage(language) ?? "en").games.standingsPredict
                }
                awardsPending={seasonPredictPending.awards}
                standingsPending={seasonPredictPending.standings}
              />
            </Animated.View>
          </View>
          <View style={styles.gamesHeaderTitleCenter} pointerEvents="none">
            <Animated.View
              key={`league-title-${headerMotionKey}`}
              entering={webGamesMotion ? gamesLeagueTitleEntering : undefined}
            >
              <RankingsPageTitleCyberNative title={leagueHeaderLabel} />
            </Animated.View>
          </View>
          <View style={styles.gamesHeaderSideRight}>
            <Animated.View
              key={`calendar-${headerMotionKey}`}
              entering={webGamesMotion ? gamesTopBarFilterEntering : undefined}
            >
              <GamesHeaderFilterButtonNative
                icon="calendar-month-outline"
                onPress={() => setCalendarOpen(true)}
                accessibilityLabel="calendar"
              />
            </Animated.View>
          </View>
        </View>
      {showInitialSkeleton ? (
        <View style={styles.dayStripSkeletonBlock}>
          <View style={styles.monthHeaderRow}>
            <SkeletonScanNative style={styles.dayStripSkeletonArrow} />
            <View style={styles.monthHeaderCenter}>
              <SkeletonScanNative style={styles.dayStripSkeletonMonthBar} />
            </View>
            <SkeletonScanNative style={styles.dayStripSkeletonArrow} />
          </View>
          <View style={styles.dayStripContent}>
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonScanNative key={i} style={styles.dayStripSkeletonChip} />
            ))}
          </View>
        </View>
      ) : (
        <GamesDateNavigatorNative
          dates={dayStripDates}
          selectedDate={selectedDate}
          timeZone={dayTimeZone}
          language={language}
          onSelectDate={selectDateManually}
          onPrevMonth={goPrevMonth}
          onNextMonth={goNextMonth}
          onMoveToToday={moveToTodayGameDay}
          canPrevMonth={!adjacentMonthHasGames.loading}
          canNextMonth={!adjacentMonthHasGames.loading}
          monthNavBusy={adjacentMonthHasGames.loading}
          entranceEnabled={dayStripEntranceEnabled}
          reduceMotion={reduceMotion}
          motionKey={headerMotionKey}
          markedKeys={favoriteTeamDayKeys}
          markColor={favoriteTeamColor}
        />
      )}
      </View>
      </View>
      <GamesMainScrollNative
        scrollRef={mainScrollRef}
        style={styles.mainScroll}
        contentContainerStyle={mainScrollContentStyle}
        scrollEnabled={!welcomeResting && tutorialUserScrollEnabled}
        refreshing={pullRefreshing}
        onRefresh={onPullRefresh}
        onScrollY={(y) => {
          mainScrollYRef.current = y;
        }}
        listHeader={
          <>
      {showInitialSkeleton || predictionPaintPending ? (
        <View style={styles.skeletonList}>
          {SKELETON_ROWS.map((row) => (
            <SkeletonScanNative key={row} style={styles.skeletonCard}>
              <View style={styles.skeletonTeamRow}>
                <View style={[styles.skeletonLine, styles.skeletonTeam]} />
                <View style={[styles.skeletonLine, styles.skeletonVs]} />
                <View style={[styles.skeletonLine, styles.skeletonTeam]} />
              </View>
              <View style={[styles.skeletonLine, styles.skeletonScore]} />
              <View style={[styles.skeletonLine, styles.skeletonMeta]} />
              <View style={[styles.skeletonLine, styles.skeletonMetaWide]} />
            </SkeletonScanNative>
          ))}
        </View>
      ) : null}
      {error ? (
        <Text style={styles.errorText}>
          {t.fetchError}: {error}
        </Text>
      ) : null}
      {batchDayRows.length >= 2 && fUser && !planLoading && !(batchMode && isProUser) ? (
          <Animated.View
            entering={
              reduceMotion || !batchHeaderOpened.current
                ? undefined
                : FadeIn.duration(200)
            }
            exiting={reduceMotion ? undefined : FadeOut.duration(160)}
          >
          <Pressable
            onPress={() => {
              if (!isProUser) {
                openProSubscribeNative();
                return;
              }
              setBatchMessage(null);
              setBatchMode(true);
            }}
            style={styles.batchEnter}
            accessibilityRole="button"
          >
            <Text style={styles.batchEnterLabel}>{batchCopy.enter}</Text>
            {!isProUser ? <Text style={styles.batchEnterPro}>PRO</Text> : null}
          </Pressable>
          </Animated.View>
      ) : null}
          </>
        }
        games={
          !showInitialSkeleton && !predictionPaintPending && !error
            ? games
            : []
        }
        showGameCards={
          !showInitialSkeleton && !predictionPaintPending && !error
        }
        cardListProps={cardListProps}
        showGameCardAds={
          RESULT_FEED_ADS_ENABLED && !planLoading && !isProUser
        }
      />
      </View>
      </GestureDetector>
      </View>
      </TutorialWelcomeWorldCameraNative>

      <FirstRunSetupModalNative
        open={firstRunSetupGate === "open"}
        uid={fUser?.uid ?? null}
        language={language}
        onStart={handleFirstRunSetupStart}
      />

      <GameDetailModal
        visible={isGameDetailModalVisible}
        selectedGame={selectedGame}
        myPostIdByGameId={myPostIdByGameId}
        myPredictionByGameId={myPredictionByGameId}
        renderWinnerLabel={renderWinnerLabel}
        formatDateTimeJst={formatDateTimeJst}
        toCompactTeamName={toCompactTeamName}
        resolveGameTeamName={resolveGameTeamName}
        resolveTeamPrimaryColor={resolveTeamPrimaryColor}
        renderCenterText={(game, lang) =>
          renderCenterText(game, lang, dayTimeZone, scorePrefs)
        }
        renderStatusLabel={renderStatusLabel}
        resolveGameStartAt={resolveGameStartAt}
        resolveGameStatus={resolveGameStatus}
        formatCountdownLabel={formatCountdownLabel}
        isGameStarted={isGameStarted}
        language={language === "ja" ? "ja" : "en"}
        t={t}
        openPredictModal={() => void openPredictModal()}
        onOpenCommunityPredictions={() => {
          const id = String(selectedGame?.id ?? "");
          if (!id) return;
          setSelectedGame(null);
          navigation.navigate("GamePredictions", { gameId: id });
        }}
        onClose={() => {
          setSelectedGame(null);
        }}
        styles={styles}
      />

      <PredictModal
        visible={isPredictModalOpen}
        matchPreview={predictModalMatchPreview}
        t={t}
        predictHomeTeamLabel={predictModalHomeLabel}
        predictAwayTeamLabel={predictModalAwayLabel}
        predictToolsTab={predictToolsTab}
        setPredictToolsTab={setPredictToolsTab}
        winner={winner}
        isSoccerPredict={isSoccerPredict}
        isKnockoutPredict={isKnockoutPredict}
        pkWinner={pkWinner}
        setPkWinner={setPkWinner}
        scoreAway={scoreAway}
        setScoreAway={setScoreAway}
        scoreHome={scoreHome}
        setScoreHome={setScoreHome}
        teamPpg={teamPpg}
        predictSubmitting={predictSubmitting}
        isEditingPrediction={isEditingPrediction}
        hideWithExitAnimation={predictModalHideAnimated}
        onSubmit={() => void handleSubmitPrediction()}
        onClose={() => {
          setIsPredictModalOpen(false);
          setExpandScoreFormWhenEditing(false);
          setPredictSpectatorStartedNoPost(false);
          setSelectedGame(null);
        }}
        onOpenTeamDetail={(teamId) => {
          reopenPredictAfterTeamDetailRef.current = true;
          pendingPredictNbaToolsTabRef.current = "stats";
          pendingPredictGameRef.current = selectedGame;
          setIsPredictModalOpen(false);
          setExpandScoreFormWhenEditing(false);
          setPredictSpectatorStartedNoPost(false);
          setSelectedGame(null);
          navigation.navigate("TeamDetailPreview", {
            teamId,
            returnToPredictOverlay: true,
            predictToolsTab: "stats",
          });
        }}
        onOpenPlayerDetail={(playerId, toolsTab) => {
          reopenPredictAfterTeamDetailRef.current = true;
          pendingPredictNbaToolsTabRef.current = toolsTab ?? "roster";
          pendingPredictGameRef.current = selectedGame;
          setIsPredictModalOpen(false);
          setExpandScoreFormWhenEditing(false);
          setPredictSpectatorStartedNoPost(false);
          setSelectedGame(null);
          navigation.navigate("PlayerDetailPreview", {
            playerId,
            returnToPredictOverlay: true,
            predictToolsTab: toolsTab ?? "roster",
          });
        }}
        onOpenProSubscribe={() => {
          setIsPredictModalOpen(false);
          setExpandScoreFormWhenEditing(false);
          setPredictSpectatorStartedNoPost(false);
          setSelectedGame(null);
          scheduleAfterPredictModalDismissed(() => {
            openProSubscribeNative();
          });
        }}
        spectatorStartedNoPost={
          predictSpectatorStartedNoPost ||
          (selectedGame != null &&
            isGameStarted(selectedGame) &&
            !isEditingPrediction)
        }
        predictionEditLockedAfterKickoff={
          selectedGame != null && isGameStarted(selectedGame)
        }
        expandScoreFormWhenEditing={expandScoreFormWhenEditing}
        predictData={predictModalData}
        overlayMarketBar={predictOverlayMarketBar}
        language={gamesLanguage}
        predictScheduleMeta={predictScheduleMeta}
        wcGoalScorerPreview={wcGoalScorerPreview}
        goalScorerPick={goalScorerPick}
        setGoalScorerPick={setGoalScorerPick}
        mergedFinalPreview={predictMergedFinalPreview}
        resultPostStats={
          selectedGameId
            ? myPredictionByGameId[selectedGameId]?.postStats ?? null
            : null
        }
        myPostId={selectedGameId ? myPostIdByGameId[selectedGameId] ?? null : null}
        isProUser={isProUser}
        onFirstFreeOffer={onFirstFreeOffer}
        firstFreeNoticeMatch={
          firstFreeNoticeDisplay && proPickFirstFreeNotice
            ? {
                ...firstFreeNoticeDisplay,
                leagueRaw: proPickFirstFreeNotice.league,
                homeSide: proPickFirstFreeNotice.home,
                awaySide: proPickFirstFreeNotice.away,
              }
            : null
        }
        onFirstFreeLater={() => void handleProPickFirstFreeLater()}
        onFirstFreeOpen={() => void handleProPickFirstFreeOpen()}
      />
      <ResultDetailScreen
        visible={resultDetailPostId != null}
        postId={resultDetailPostId}
        language={language === "ja" ? "ja" : "en"}
        sections="cardAndLiveStats"
        onClose={() => setResultDetailPostId(null)}
      />

      <TutorialLiveCoachNative
        open={isTutorialGamesSubstep(tutorialPhase)}
        title={
          tutorialPhase === "games"
            ? tutorialCopy.tutorial.practice.gamesTitle
            : tutorialCopy.tutorial.practice.gamesPickupTitle
        }
        body={
          tutorialPhase === "games"
            ? tutorialCopy.tutorial.practice.gamesBody
            : tutorialCopy.tutorial.practice.gamesPickupBody
        }
        skipLabel={tutorialCopy.tutorial.skip}
        nextLabel={
          tutorialPhase === "games"
            ? tutorialCopy.tutorial.next
            : tutorialCopy.common.ok
        }
        target={
          games.length === 0
            ? null
            : tutorialPhase === "games"
              ? "match-card"
              : "match-pickup-label"
        }
        /** 試合カードは囲まない（位置合わせにだけ使う） */
        showHoleRing={tutorialPhase !== "games"}
        visual={games.length === 0 ? "matchCard" : null}
        accentTone="feature"
        {...skipConfirm}
        onSkip={() => {
          void markTutorialPageTipSeenNative(fUser?.uid, "games");
          completeTutorialFully();
        }}
        onNext={() => {
          if (!isTutorialGamesSubstep(tutorialPhase)) return;
          const next = nextTutorialGamesSubstep(tutorialPhase);
          if (next) {
            setTutorialPhaseAndStore(next);
            return;
          }
          void markTutorialPageTipSeenNative(fUser?.uid, "games");
          setTutorialPhaseAndStore(null);
        }}
      />
      <SeasonPredictInviteModalNative
        open={seasonInviteOpen}
        lastCall={seasonInviteLastCall}
        language={language}
        awardsLabel={i18nT(normalizeLanguage(language) ?? "en").games.awardsPredict}
        standingsLabel={
          i18nT(normalizeLanguage(language) ?? "en").games.standingsPredict
        }
        awardsPending={seasonPredictPending.awards}
        standingsPending={seasonPredictPending.standings}
        onAwards={() => {
          closeSeasonInvite();
          scheduleAfterPredictModalDismissed(() =>
            navigation.navigate("SeasonPredict", { mode: "awards" })
          );
        }}
        onStandings={() => {
          closeSeasonInvite();
          scheduleAfterPredictModalDismissed(() =>
            navigation.navigate("SeasonPredict", { mode: "standings" })
          );
        }}
        onLater={closeSeasonInvite}
      />
      <FirstPostUnitModalNative
        visible={firstPostUnitOpen}
        language={language}
        onClose={() => setFirstPostUnitOpen(false)}
        onRankings={() => {
          setFirstPostUnitOpen(false);
          tabNavigation.navigate("RankingsTab", { screen: "RankingsHome" });
        }}
      />
      {__DEV__ ? (
        <PostPredictSponsorModalNative
          visible={sponsorAfterPostOpen}
          onCta={() => {
            afterSponsorContinueRef.current = null;
            setSponsorAfterPostOpen(false);
          }}
          onClose={() => {
            const next = afterSponsorContinueRef.current;
            afterSponsorContinueRef.current = null;
            setSponsorAfterPostOpen(false);
            next?.();
          }}
        />
      ) : null}
      <DayCompleteInviteModalNative
        visible={postPromptOpen === "invite"}
        language={language}
        onClose={closePostPrompt}
      />
      <ProLeagueUpsellModalNative
        visible={postPromptOpen === "pro"}
        language={language}
        onClose={closePostPrompt}
      />
      <PreseasonPredictNoticeModalNative
        open={preseasonNoticeGame != null}
        language={language}
        onClose={closePreseasonNotice}
        onConfirm={confirmPreseasonNotice}
      />
      {nextGameAfterPost && nextGameAfterPostDisplay ? (
        <PredictNextGameNativeModal
          visible
          title={t.nextGameModalTitle}
          sub={t.nextGameModalSub}
          deckLabel={nextGameAfterPostDisplay.deckLabel}
          skipLabel={t.nextGameModalSkip}
          primaryButtonLabel={t.nextGameModalYes}
          secondaryButtonLabel={t.nextGameModalNo}
          homeTitle={nextGameAfterPostDisplay.homeTitle}
          awayTitle={nextGameAfterPostDisplay.awayTitle}
          kickoff={nextGameAfterPostDisplay.kickoff}
          homePalette={nextGameAfterPostDisplay.homePalette}
          awayPalette={nextGameAfterPostDisplay.awayPalette}
          leagueRaw={nextGameAfterPost.league}
          homeSide={nextGameAfterPost.home}
          awaySide={nextGameAfterPost.away}
          homeRecordLine={nextGameAfterPostDisplay.homeRecordLine}
          awayRecordLine={nextGameAfterPostDisplay.awayRecordLine}
          showSeriesRow={nextGameAfterPostDisplay.showSeriesRow}
          seriesHomeWins={nextGameAfterPostDisplay.seriesHomeWins}
          seriesAwayWins={nextGameAfterPostDisplay.seriesAwayWins}
          onYes={(d) => void handleNextGameModalYes(d)}
          onNo={(d) => void handleNextGameModalNo(d)}
        />
      ) : null}
      {batchMode && isProUser ? (
        <View style={styles.batchPredictBackdrop}>
          <ScrollView
            style={styles.batchPredictScroll}
            contentContainerStyle={{
              paddingTop: topContentPadY + 8,
              paddingBottom: bottomReserveY + 24,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.batchPredictTabs}>
              <View style={styles.batchPredictTabsFill}>
                <CyberSlantedTabBarNative fill>
                  <CyberSlantedTabNative
                    label="ALL"
                    active={!batchPickupOnly}
                    compact
                    onPress={() => setBatchPickupOnly(false)}
                  />
                  <CyberSlantedTabNative
                    label="PICK UP"
                    active={batchPickupOnly}
                    compact
                    onPress={() => setBatchPickupOnly(true)}
                  />
                </CyberSlantedTabBarNative>
              </View>
              <Pressable
                onPress={() => setBatchHelpOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="説明"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.batchHelpBtn,
                  pressed ? styles.batchHelpBtnPressed : null,
                ]}
              >
                <CyberHelpMarkNative active={batchHelpOpen} />
              </Pressable>
            </View>
            <BatchDayEntryNative
              rows={batchEntryRows}
              scores={batchScores}
              onScore={setBatchSide}
              scorers={batchScorers}
              onScorer={setBatchScorer}
              tieLabel={batchCopy.tieShort}
              onOpenStats={(gameId) => {
                const game = games.find((item) => String(item.id ?? "") === gameId);
                if (game) void openPredictModal(game);
              }}
            />
            <View style={styles.batchPredictSubmit}>
              {batchMessage ? (
                <Text style={styles.batchPredictSubmitMessage}>{batchMessage}</Text>
              ) : null}
              <PredictOverlaySubmitButtonNative
                variant="cyber"
                enabled={batchReady && !batchBusy}
                onPress={() => void submitBatch()}
                label={batchCopy.submit(batchBuilt.items.length)}
                disabledLabel={batchCopy.open}
              />
            </View>
          </ScrollView>
          <CyberHelpOverlayNative
            open={batchHelpOpen}
            text={batchCopy.help}
            onClose={() => setBatchHelpOpen(false)}
          />
        </View>
      ) : null}
      <GamesCalendarSheetNative
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        language={String(language ?? "en")}
        timeZone={dayTimeZone}
        gameDayKeys={dateKeysForDayStrip}
        gameCountByKey={gameCountByKey}
        selectedKey={selectedDayKey}
        todayKey={toDateKeyInTimeZone(today, dayTimeZone)}
        onSelectKey={(key) => {
          const d = parseDateKeyInTimeZone(key, dayTimeZone);
          if (d) selectDateManually(d);
        }}
        markedKeys={favoriteTeamDayKeys}
        markColor={favoriteTeamColor}
      />
      <GamesRightEdgeTabsNative
        onOpenStanding={() => navigation.navigate("Standings")}
        onOpenToday={() => navigation.navigate("DailyLeaders")}
        onOpenBuzz={() => navigation.navigate("TradeBuzz")}
        todayUnread={todayUniterzUnread}
        buzzUnread={tradeBuzzUnread}
        statsTutorialTargetId="games-stats-edge"
        hidden={tutorialPhase === "welcome" || (batchMode && isProUser)}
        fadeIn
      />
      <NbaStatsWindowCoachNative
        measureTargetId="nav-leaderboards"
        active
        language={String(language ?? "en")}
        seenId="nba-stats-moved-to-nav"
        centerCard
        title={language === "ja" ? "STATS はここに移しました" : "STATS moved here"}
        body={
          language === "ja"
            ? "試合一覧の右端からは開けなくなりました。下のナビから開きます。"
            : "It no longer opens from the edge of the games list. Use the tab below."
        }
      />
      {batchMode && isProUser ? (
        <View style={styles.batchPredictBack} pointerEvents="box-none">
          <ProfileBackEdgeHandleNative
            onPress={() => {
              setBatchMessage(null);
              setBatchPickupOnly(false);
              setBatchMode(false);
            }}
          />
        </View>
      ) : null}
      <TutorialLiveHostNative
        page="games"
        language={normalizeLanguage(language) ?? "en"}
      />
      </View>
    </View>
    </ScrollVisibilityProvider>
  );
}

type GamesMainScrollNativeProps = {
  scrollRef: RefObject<FlatList<Record<string, unknown>> | null>;
  style: object;
  contentContainerStyle: object;
  scrollEnabled: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollY: (y: number) => void;
  listHeader: ReactElement;
  games: Array<Record<string, unknown>>;
  showGameCards: boolean;
  cardListProps: GameCardListProps;
  showGameCardAds: boolean;
};

function GamesListItemSeparator() {
  return <View style={gamesListSepStyles.sep} />;
}

const gamesListSepStyles = StyleSheet.create({
  sep: { height: 10 },
  ad: { marginTop: 10 },
});

function GamesMainScrollNative({
  scrollRef,
  style,
  contentContainerStyle,
  scrollEnabled,
  refreshing,
  onRefresh,
  onScrollY,
  listHeader,
  games,
  showGameCards,
  cardListProps,
  showGameCardAds,
}: GamesMainScrollNativeProps) {
  const onVisScroll = useScrollVisibilityOnScroll();
  const tutorialPickupGameId = resolveTutorialPickupGameId(games);
  const listStyles = cardListProps.styles;

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Record<string, unknown>>) => (
      <View>
        <GameCardListRow
          {...cardListProps}
          enteringAnimationEnabled={cardListProps.enteringAnimationEnabled ?? true}
          entranceVariant={cardListProps.entranceVariant ?? "full"}
          game={item}
          rowIndex={index}
          tutorialPickupGameId={tutorialPickupGameId}
        />
        {__DEV__ ? <WowDevGamesListInsertNative afterIndex={index} /> : null}
        {showGameCardAds && shouldInsertResultFeedAdAfter(index) ? (
          <View style={gamesListSepStyles.ad}>
            <ResultFeedBannerNative compactSpacing placement="games_list" />
          </View>
        ) : null}
      </View>
    ),
    [cardListProps, showGameCardAds, tutorialPickupGameId]
  );

  return (
    <FlatList
      ref={scrollRef}
      style={style}
      contentContainerStyle={[
        showGameCards ? listStyles.listArea : null,
        showGameCards ? listStyles.listContent : null,
        // FlatList は ItemSeparator で行間を取る（gap と二重にしない）
        showGameCards ? { gap: 0 } : null,
        // 最後に置く: listContent.paddingBottom がナビ余白を潰さないようにする
        contentContainerStyle,
      ]}
      data={showGameCards ? games : []}
      keyExtractor={(game, idx) => String(game.id ?? "") || `game-${idx}`}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        showGameCards && games.length === 0 ? (
          <GameCardListEmpty label={cardListProps.t.noGames} />
        ) : null
      }
      renderItem={renderItem}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="never"
      scrollEnabled={scrollEnabled}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          enabled={scrollEnabled}
          tintColor="#00F5FF"
          colors={["#00F5FF"]}
          progressBackgroundColor="#050508"
        />
      }
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        onScrollY(e.nativeEvent.contentOffset.y);
        onVisScroll?.(e);
      }}
      scrollEventThrottle={16}
      initialNumToRender={6}
      maxToRenderPerBatch={5}
      windowSize={7}
      updateCellsBatchingPeriod={50}
      // 画面外の行を捨てると、中のバナーがアンマウントされて広告を取り直す
      removeClippedSubviews={false}
      ItemSeparatorComponent={GamesListItemSeparator}
    />
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: "transparent",
    position: "relative",
    overflow: "visible",
  },
  /** 予想シートと同じ。一覧の上に暗いぼかしを載せる */
  batchPredictBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    backgroundColor: "#050508",
  },
  batchPredictScroll: {
    flex: 1,
  },
  batchPredictSubmit: {
    paddingHorizontal: 12,
    marginTop: 16,
  },
  batchPredictSubmitMessage: {
    color: "rgba(147,185,255,0.9)",
    fontSize: 12,
    marginBottom: 6,
    textAlign: "center",
  },
  batchPredictTabs: {
    marginHorizontal: 12,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  batchPredictTabsFill: {
    flex: 1,
    minWidth: 0,
  },
  batchHelpBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  batchHelpBtnPressed: {
    opacity: 0.85,
  },
  /** まとめて入力中の左端 BACK。ぼかしより手前 */
  batchPredictBack: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
    elevation: 12,
  },
  /** 試合一覧の入口。細いシアン枠 */
  batchEnter: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.7)",
    paddingVertical: 10,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  batchEnterLabel: {
    color: "#00F5FF",
    fontWeight: "700",
    fontSize: 13,
  },
  batchEnterPro: {
    color: "#050508",
    backgroundColor: "#00F5FF",
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 1,
    paddingHorizontal: 4,
  },
  card: {
    width: "100%",
    flex: 1,
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    paddingBottom: spacing.xs,
    gap: 6,
    overflow: "visible",
  },
  welcomeWorldColumn: {
    flex: 1,
  },
  mainColumn: {
    flex: 1,
  },
  /** 一覧の外に置く固定ヘッダー（カード一覧の listContent と同じ左右余白） */
  gamesFixedHeader: {
    paddingHorizontal: 12,
    marginTop: 4,
  },
  gamesHeaderShell: {
    marginBottom: 8,
    marginTop: 0,
    width: "100%",
    gap: 4,
  },
  gamesHeaderTitleRow: {
    position: "relative",
    width: "100%",
    height: GAMES_HEADER_CONTROL_HEIGHT,
  },
  gamesHeaderSideLeft: {
    position: "absolute",
    left: 8,
    top: 0,
    height: GAMES_HEADER_CONTROL_HEIGHT,
    justifyContent: "center",
    zIndex: 20,
  },
  gamesHeaderSideRight: {
    position: "absolute",
    right: 8,
    top: 0,
    height: GAMES_HEADER_CONTROL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    zIndex: 20,
  },
  gamesHeaderTitleCenter: {
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: [{ translateX: -80 }, { translateY: -12 }],
    width: 160,
    alignItems: "center",
    zIndex: 10,
  },
  /** DayStrip チップ単位の进入ラッパー（Web motion.div 相当） */
  dayStripChipAnimWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  mainScroll: {
    flex: 1,
    backgroundColor: "transparent",
  },
  mainScrollContent: {
    paddingBottom: 0,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  headerTextBlock: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.title,
    fontWeight: "700",
  },
  subTitle: {
    color: colors.textSecondary,
    fontSize: typography.caption,
  },
  caption: {
    color: colors.accent,
    fontSize: typography.caption,
  },
  userNameText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
  },
  dayControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    marginTop: 4,
  },
  topControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 0,
    marginBottom: 2,
  },
  leagueRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    flexShrink: 0,
  },
  topActionsRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    flexShrink: 0,
  },
  filterButton: {
    minHeight: 28,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(34,211,238,0.34)",
    backgroundColor: "rgba(8,11,18,0.84)",
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#22d3ee",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  filterButtonText: {
    color: "rgba(224,250,254,0.88)",
    fontSize: 9,
    fontWeight: "700",
  },
  /** Web `LeagueTabs` アクティブタブ相当：bg-white/10・border-white/20・rounded-lg */
  leagueChip: {
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  leagueChipPressed: {
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  leagueChipText: {
    color: "#ffffff",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    fontFamily: DISPLAY_FONT_FAMILY,
    letterSpacing: 1.12,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  dayButton: {
    minHeight: 28,
    minWidth: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 0,
    backgroundColor: "transparent",
  },
  dayButtonText: {
    color: "rgba(226,232,240,0.62)",
    fontSize: 14,
    fontWeight: "600",
  },
  dayBadge: {
    minWidth: 180,
    minHeight: 40,
    borderRadius: radius.chip,
    backgroundColor: "rgba(15,21,38,0.86)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  dayBadgeText: {
    color: colors.accent,
    fontSize: typography.caption,
    fontWeight: "700",
  },
  /** 取得中は誤った「今日」チップで进入アニメが走らないようプレースホルダ */
  dayStripSkeletonBlock: {
    marginBottom: 1,
  },
  dayStripSkeletonArrow: {
    minHeight: 28,
    minWidth: 28,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  dayStripSkeletonMonthBar: {
    height: 18,
    width: 128,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  dayStripSkeletonChip: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  monthHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: 0,
    marginBottom: 1,
  },
  monthHeaderCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
  },
  monthHeaderText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.4,
    fontFamily: NUMERIC_FONT_FAMILY,
  },
  dayStripContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 2,
    paddingBottom: 3,
  },
  /** 試合日が多いとき横スクロール（Web DayStrip 相当） */
  dayStripScrollContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 2,
    paddingBottom: 3,
    paddingHorizontal: spacing.sm,
  },
  dayChip: {
    width: 48,
    height: 48,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.16)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  /** 今日だが選択中でない日 — 選択中のシアンと差別化（Last20 の当日強調と同系統） */
  dayChipToday: {
    borderColor: "rgba(250, 204, 21, 0.72)",
    shadowColor: "rgb(250, 204, 21)",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 2,
  },
  dayChipActive: {
    borderColor: "rgba(34,211,238,0.62)",
    shadowColor: "rgb(34, 211, 238)",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 7,
    elevation: 3,
  },
  dayChipSelectedTransform: {
    transform: [{ translateY: -1 }, { scale: 1.02 }],
  },
  dayChipDate: {
    zIndex: 1,
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 14,
    fontFamily: "Oxanium_700Bold",
    textShadowColor: "rgba(0,0,0,0.22)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  dayChipDateActive: {
    color: "#ecfeff",
    textShadowColor: "rgba(34,211,238,0.22)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 5,
  },
  todayButton: {
    alignSelf: "flex-start",
    marginTop: 2,
  },
  todayButtonText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    textDecorationLine: "underline",
  },
  reloadButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(15,21,38,0.84)",
    alignItems: "center",
    justifyContent: "center",
  },
  reloadButtonText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: "600",
  },
  skeletonList: {
    gap: spacing.sm,
  },
  skeletonCard: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: spacing.md,
    gap: spacing.sm,
  },
  skeletonTeamRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  skeletonLine: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    minHeight: 12,
  },
  skeletonTeam: {
    flex: 1,
    minHeight: 14,
  },
  skeletonVs: {
    width: 28,
    minHeight: 12,
  },
  skeletonScore: {
    alignSelf: "center",
    width: 120,
    minHeight: 22,
  },
  skeletonMeta: {
    width: "42%",
    minHeight: 12,
  },
  skeletonMetaWide: {
    width: "64%",
    minHeight: 12,
  },
  body: {
    color: colors.textSecondary,
    fontSize: typography.body,
  },
  errorText: {
    color: "#ff7f7f",
    fontSize: typography.caption,
  },
  listArea: {
    marginTop: 4,
  },
  listContent: {
    gap: 10,
    paddingTop: 0,
    paddingHorizontal: 12,
  },
  gameCardOuter: {
    position: "relative",
    overflow: "visible",
    width: "100%",
    maxWidth: MOBILE_GAMES_CARD_MAX_WIDTH,
    alignSelf: "center",
  },
  cardFineShellBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  cardPressableBody: {
    flex: 1,
    zIndex: 1,
    backgroundColor: "transparent",
    paddingHorizontal: 8,
    paddingTop: 0,
    paddingBottom: 0,
    gap: 2,
  },
  cardMainContent: {
    flexShrink: 0,
  },
  cardFineInteriorContent: {
    paddingHorizontal: 8,
    paddingTop: 2,
    paddingBottom: 0,
    gap: 1,
  },
  cardLayerBase: {
    ...StyleSheet.absoluteFillObject,
  },
  cardLayerTopGlow: {
    ...StyleSheet.absoluteFillObject,
  },
  cardLayerGlassFog: {
    ...StyleSheet.absoluteFillObject,
  },
  cardLayerShine: {
    ...StyleSheet.absoluteFillObject,
  },
  gameCardShellPredicted: {
    borderColor: "rgba(148,163,184,0.46)",
  },
  cardGlowOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "transparent",
  },
  cardEdgeGlow: {
    position: "absolute",
    left: 4,
    right: 4,
    top: 2,
    height: 10,
    borderRadius: 999,
    backgroundColor: "transparent",
  },
  /** 角切りクリップは `MatchListCyberClipNative`（シェルは 3D pop 用に visible） */
  cardGridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  /** 線色は `matchCardShellGrid` の共通定数を GameCardList で付与 */
  cardGridLineVertical: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
  },
  cardGridLineHorizontal: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
    marginBottom: 1,
    gap: spacing.xs,
  },
  /** Web mobile dense `mt-3 text-xl` */
  roundLabelText: {
    flex: 1,
    color: "rgba(241,245,255,0.95)",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 22,
    letterSpacing: 1.6,
    textAlign: "center",
    includeFontPadding: false,
    textTransform: "uppercase",
    fontFamily: MATCH_CARD_DISPLAY_FONT,
    transform: [{ skewX: "-10deg" }],
  },
  matchupGrid: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 4,
    marginTop: 0,
    marginBottom: 0,
  },
  teamColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    minHeight: 84,
  },
  teamTopGroup: {
    alignItems: "center",
    gap: 2,
    marginTop: 2,
  },
  teamBottomGroup: {
    alignItems: "center",
    gap: 0,
    marginTop: 2,
    marginBottom: 0,
  },
  teamBottomGroupWc: {
    width: 72,
    alignItems: "center",
    marginTop: 2,
  },
  sideLabel: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 15,
    letterSpacing: 0.96,
    includeFontPadding: false,
    textTransform: "uppercase",
    fontFamily: DISPLAY_FONT_FAMILY,
  },
  teamMark: {
    width: 62,
    height: 62,
    borderRadius: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  /** WC 国旗: Web dense `w-[4.5rem] h-[3rem] mb-2` */
  teamMarkFlag: {
    width: 72,
    height: 48,
    marginBottom: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  /** MobileMatchCard NBA 等（一覧・プレビューと揃えてややコンパクト） */
  teamNameMain: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    letterSpacing: 0.6,
    lineHeight: 15,
    marginTop: 0,
    marginBottom: 0,
    includeFontPadding: false,
    textTransform: "uppercase",
    fontFamily: "Oxanium_600SemiBold",
    maxWidth: "100%",
  },
  teamNameSkew: {
    maxWidth: "100%",
    alignItems: "center",
    transform: [{ skewX: "-6deg" }],
  },
  teamNameMainWc: {
    width: 72,
    maxWidth: 72,
    paddingTop: 1,
    lineHeight: 16,
    paddingRight: 0.5,
  },
  /** モバイル MatchCard: mc-record、Oxanium（チーム名に合わせて一段小さく） */
  teamRecordText: {
    color: "rgba(226,232,240,0.7)",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 11,
    marginTop: 0,
    letterSpacing: 0.2,
    includeFontPadding: false,
    fontFamily: MATCH_CARD_METRIC_FONT,
  },
  centerColumn: {
    flex: 1.05,
    alignItems: "center",
    justifyContent: "center",
    gap: 0,
    marginTop: 0,
    paddingTop: 1,
  },
  centerScoreWrap: {
    width: "96%",
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    paddingTop: 0,
  },
  seriesText: {
    marginTop: 2,
    color: "#f7d449",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.2,
    lineHeight: 13,
    includeFontPadding: false,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    fontFamily: NUMERIC_FONT_FAMILY,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  modalCard: {
    width: "100%",
    borderRadius: radius.card,
    backgroundColor: "#0b1120",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: spacing.lg,
    gap: spacing.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 5,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  /** ヘッダ行内：× と並べて省略 */
  modalTitleInHeader: {
    flex: 1,
  },
  modalHeaderClose: {
    minWidth: 40,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeaderCloseX: {
    color: colors.textPrimary,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "300",
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: typography.title,
    fontWeight: "700",
  },
  modalBody: {
    color: colors.textSecondary,
    fontSize: typography.body,
  },
  modalTeamBadgeRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  modalTeamBadge: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    backgroundColor: "rgba(15,21,38,0.86)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: 2,
  },
  modalTeamBadgeLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  modalTeamBadgeName: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: "700",
  },
  countdownText: {
    color: "#9ad3ff",
    fontSize: typography.caption,
    fontWeight: "700",
  },
  predictMetaText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  predictToolsRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  predictToolTab: {
    flex: 1,
    minHeight: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(15,21,38,0.82)",
    alignItems: "center",
    justifyContent: "center",
  },
  predictToolTabActive: {
    borderColor: "rgba(103,232,249,0.45)",
    backgroundColor: "rgba(45,99,235,0.28)",
  },
  predictToolTabText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  predictToolsPanel: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 10,
    backgroundColor: "rgba(12,18,32,0.8)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  predictToolsPanelText: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: "center",
  },
  predictSectionTitle: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  myPredictionSummary: {
    color: "#9ac1ff",
    fontSize: typography.caption,
    fontWeight: "700",
  },
  predictButton: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(103,232,249,0.3)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(45,99,235,0.92)",
    marginTop: spacing.xs,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  predictButtonText: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: "700",
  },
  winnerRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  winnerChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(15,21,38,0.84)",
    alignItems: "center",
    justifyContent: "center",
  },
  winnerChipActive: {
    borderColor: "rgba(103,232,249,0.46)",
    backgroundColor: "rgba(124,92,255,0.22)",
  },
  winnerChipText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: "700",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  scoreBox: {
    flex: 1,
    gap: spacing.xxs,
  },
  scoreLabel: {
    color: colors.textSecondary,
    fontSize: typography.caption,
  },
  scoreInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(15,21,38,0.86)",
    color: "#ffffff",
    fontFamily: NUMERIC_FONT_FAMILY,
    fontSize: typography.body,
    lineHeight: 20,
    fontWeight: "700",
    letterSpacing: -0.35,
    paddingHorizontal: spacing.md,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  scoreSeparator: {
    color: colors.textPrimary,
    fontSize: typography.title,
    fontWeight: "700",
  },
  leagueHintText: {
    color: "#93b9ff",
    fontSize: 11,
    textAlign: "center",
  },
  /** キックオフ時刻のみ（太め・影） */
  centerText: {
    color: "rgba(239,245,255,0.96)",
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 26,
    textAlign: "center",
    letterSpacing: 0.15,
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
    fontFamily: NUMERIC_FONT_FAMILY,
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  /** スコア行：MatchCard モバイル dense `text-lg` 相当 */
  centerTextScoreRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 8,
    maxWidth: "100%",
  },
  centerTextScoreRowWc: {
    marginTop: 2,
    gap: 10,
  },
  centerTextScore: {
    textAlign: "center",
  },
  centerTextScoreWc: {
    marginTop: 2,
  },
  centerTextScoreNum: {
    flexShrink: 0,
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
    fontStyle: "italic",
    lineHeight: 20,
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
    fontFamily: MATCH_CARD_SCORE_FONT,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  centerTextScoreNumWc: {
    fontSize: 22,
    lineHeight: 24,
  },
  centerScoreDash: {
    flexShrink: 0,
    color: "rgba(255,255,255,0.7)",
    fontSize: 18,
    fontWeight: "700",
    fontStyle: "italic",
    lineHeight: 20,
    fontFamily: MATCH_CARD_SCORE_FONT,
  },
  centerScoreDashWc: {
    fontSize: 22,
    lineHeight: 24,
  },
  /** Qtr + 残り、または Final+OT（Web `text-xs opacity-80`） */
  centerSubline: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    lineHeight: 14,
    textAlign: "center",
    includeFontPadding: false,
    fontFamily: MATCH_CARD_DISPLAY_FONT,
  },
  centerSublineWc: {
    fontSize: 11,
    opacity: 0.8,
  },
  centerPkSubline: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 10,
    lineHeight: 12,
    textAlign: "center",
    includeFontPadding: false,
    fontFamily: MATCH_CARD_DISPLAY_FONT,
    fontWeight: "600",
  },
  liveMetaText: {
    color: "#a8dbff",
    fontSize: 10,
    lineHeight: 11,
    textAlign: "center",
    includeFontPadding: false,
  },
  /** Web `LiveMatchMark` に寄せた LIVE ピル（一覧中央・スコアなし時は単独） */
  liveMarkWrap: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
    gap: 3,
  },
  liveScoreStack: {
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    minHeight: 36,
  },
  liveMarkPill: liveMarkPillCyberBase,
  liveMarkText: liveMarkTextCyberBase,
  cardCountdownText: {
    color: "#8ecbff",
    fontSize: 9,
    lineHeight: 10,
    textAlign: "center",
    fontWeight: "700",
    includeFontPadding: false,
  },
  /** 得点ブロックと league 仕切り棒の間 — Web mobile dense `mt-1.5` */
  leagueDividerWrap: {
    width: "100%",
    marginTop: 6,
    paddingTop: 0,
  },
  /** MatchCard 仕切り：白ヘアライン（直角カード向け） */
  leagueDivider: {
    height: 1,
    width: "100%",
    borderRadius: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  wcBroadcastRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    marginTop: 4,
    paddingVertical: 2,
  },
  wcBroadcastLabel: {
    flexShrink: 0,
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "600",
    includeFontPadding: false,
    fontFamily: MATCH_CARD_DISPLAY_FONT,
  },
  wcBroadcastNames: {
    color: "rgba(207,250,254,0.9)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
    textAlign: "center",
    includeFontPadding: false,
    fontFamily: MATCH_CARD_DISPLAY_FONT,
  },
  cardFooterShell: {
    width: "100%",
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 10,
  },
  /** MatchCard: h-8 ≈ 32, 直角 CTA（Web に合わせ角切りなし） */
  cardAction: {
    width: "100%",
    minHeight: 32,
    borderRadius: 0,
    borderWidth: 0,
    overflow: "hidden",
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    marginTop: 0,
    marginBottom: 0,
    paddingVertical: 0,
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  cardActionPredicted: {},
  cardActionFinal: {
    borderWidth: 0,
  },
  cardActionLive: {},
  cardActionPredictPrimary: {},
  /** Web radial の縦方向の裾足し */
  cardActionMcVerticalLayer: {
    opacity: 0.38,
  },
  cardActionMcVerticalLayerGray: {
    opacity: 0.34,
  },
  cardActionHairlineTop: {
    position: "absolute",
    top: 0,
    left: 3,
    right: 3,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.1)",
    zIndex: 2,
  },
  cardActionHairlineBottom: {
    position: "absolute",
    bottom: 0,
    left: 3,
    right: 3,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.08)",
    zIndex: 2,
  },
  cardActionFill: {
    ...StyleSheet.absoluteFillObject,
  },
  cardActionText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.1,
    lineHeight: 15,
    includeFontPadding: false,
    textAlignVertical: "center",
    zIndex: 3,
  },
  /** 試合終了（MatchCard の text-white） */
  cardActionTextFinal: {
    color: "#ffffff",
  },
  cardActionShine: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: "52%",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  logoutButton: {
    minHeight: 36,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: radius.chip,
    backgroundColor: "rgba(15,21,38,0.84)",
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: "600",
  },
});
