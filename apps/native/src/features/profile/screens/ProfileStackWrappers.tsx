import { useNavigation, useRoute } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { openProSubscribeNative } from "../../../navigation/navigationRef";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFirebaseUser } from "../../../auth/FirebaseUserProvider";
import { useNativeAnnouncementsUnread } from "../useNativeAnnouncementsUnread";
import { useNativeProfilePlan } from "../useNativeProfilePlan";
import { useNativeUserLanguage } from "../../../hooks/useNativeUserLanguage";
import MobileBadgesScreen from "../mobileScreens/MobileBadgesScreen";
import MobileAnnouncementsScreen from "../mobileScreens/MobileAnnouncementsScreen";
import MobilePlanStatusScreen from "../mobileScreens/MobilePlanStatusScreen";
import ProSubscribePreviewNative from "../mobileScreens/ProSubscribePreviewNative";
import SeasonPredictPreviewScreenNative from "../mobileScreens/SeasonPredictPreviewScreenNative";
import TradeBallotPreviewScreenNative from "../../games/predict/tradeBallot/TradeBallotPreviewScreenNative";
import TradeBuzzPreviewScreenNative from "../../games/predict/buzz/TradeBuzzPreviewScreenNative";
import TradeMachinePreviewScreenNative from "../../games/predict/tradeMachine/TradeMachinePreviewScreenNative";
import MonthlyReportPreviewScreenNative from "../mobileScreens/MonthlyReportPreviewScreenNative";
import LeagueStatsRailPreviewScreenNative from "../../games/stats/LeagueStatsRailPreviewScreenNative";
import TeamStatsPreviewScreenNative from "../../games/teamStats/TeamStatsPreviewScreenNative";
import PlayerStatsPreviewScreenNative from "../../games/playerStats/PlayerStatsPreviewScreenNative";
import PlayerDetailPreviewScreenNative from "../../games/playerDetail/PlayerDetailPreviewScreenNative";
import TeamDetailPreviewScreenNative from "../../games/teamDetail/TeamDetailPreviewScreenNative";
import LiveGameStatsPreviewScreenNative from "../../games/live/LiveGameStatsPreviewScreenNative";
import ProLeagueTeaserPreviewScreenNative from "../../rankings/ProLeagueTeaserPreviewScreenNative";
import StreakFramePreviewScreenNative from "../../rankings/StreakFramePreviewScreenNative";
import StreakTriviaPreviewScreenNative from "../StreakTriviaPreviewScreenNative";
import NbaQuizScreenNative from "../../quiz/NbaQuizScreenNative";
import FormFacePreviewScreenNative from "../FormFacePreviewScreenNative";
import DustProSkinPreviewScreenNative from "../kinetik/DustProSkinPreviewScreenNative";
import MilestoneProSkinPreviewScreenNative from "../kinetik/MilestoneProSkinPreviewScreenNative";
import CandidateProSkinPreviewScreenNative from "../kinetik/CandidateProSkinPreviewScreenNative";
import TeamAbbrBadgePreviewScreenNative from "../../games/TeamAbbrBadgePreviewScreenNative";
import ProInsightGatePreviewScreenNative from "../../games/predict/ProInsightGatePreviewScreenNative";
import ProInsightNarrativePreviewScreenNative from "../../games/predict/ProInsightNarrativePreviewScreenNative";
import MatchupTeamStatsPreviewScreenNative from "../../games/predict/MatchupTeamStatsPreviewScreenNative";
import RankingCommentDesignPreviewScreenNative from "../../rankings/RankingCommentDesignPreviewScreenNative";
import MonthlyBadgePreviewScreenNative from "../MonthlyBadgePreviewScreenNative";
import EventModalPreviewScreenNative from "../../events/EventModalPreviewScreenNative";
import PostPredictSponsorPreviewScreenNative from "../../games/predict/PostPredictSponsorPreviewScreenNative";
import RankingDeltaSponsorPreviewScreenNative from "../../rankings/RankingDeltaSponsorPreviewScreenNative";
import DecemberRankingPrizePreviewScreenNative from "../../rankings/DecemberRankingPrizePreviewScreenNative";
import ProLabPreviewScreenNative from "../reports/ProLabPreviewScreenNative";
import ResultDetailPreviewScreenNative from "../../results/ResultDetailPreviewScreenNative";
import ResultPickupPreviewScreenNative from "../../results/ResultPickupPreviewScreenNative";
import { View } from "react-native";
import NativePageBackground from "../../../components/NativePageBackground";
import { armTabPagerHoldStill } from "../../../navigation/tabPagerTransition";
import type {
  MainTabParamList,
  ProfileStackParamList,
  RootStackParamList,
} from "../../../navigation/types";
import { resolveLocalizedLang } from "@/lib/i18n/localize";

const apiBase = process.env.EXPO_PUBLIC_UNITERZ_API_BASE_URL ?? null;

export function BadgesScreenWrapper() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <MobileBadgesScreen
      language={language}
      uid={fUser?.uid}
      onClose={() => navigation.goBack()}
    />
  );
}

export function AnnouncementsScreenWrapper() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser, status } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  const { readIds } = useNativeAnnouncementsUnread(fUser?.uid, status === "ready");
  return (
    <MobileAnnouncementsScreen
      language={language}
      uid={fUser?.uid}
      authReady={status === "ready"}
      apiBase={apiBase}
      readIds={readIds}
      onClose={() => navigation.goBack()}
    />
  );
}

export function PlanStatusScreenWrapper() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  const { effectivePlan } = useNativeProfilePlan({ targetUid: fUser?.uid });
  const plan = effectivePlan === "pro" ? "pro" : "free";
  return (
    <MobilePlanStatusScreen
      language={language}
      uid={fUser?.uid}
      onClose={() => navigation.goBack()}
      onUpgrade={() => openProSubscribeNative()}
      apiBase={apiBase}
      onNavigate={(screen) => navigation.navigate(screen)}
    />
  );
}

/** Web `/mobile/pro/subscribe`（`ProSubscribePreview`）と同デザイン */
export function ProSubscribeScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ProSubscribePreviewNative
      language={language}
      onClose={() => navigation.goBack()}
      onOpenSkin={(opts) =>
        navigation.navigate(
          "ProSkin",
          opts?.fromTrial ? { fromTrial: true } : undefined
        )
      }
    />
  );
}

/** ルートのモーダル。閉じると開いた元のタブ・画面に戻る */
export function ProSubscribeModalScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <View style={{ flex: 1 }}>
      <NativePageBackground />
      <ProSubscribePreviewNative
        language={language}
        onClose={() => navigation.goBack()}
        onOpenSkin={(opts) => {
          navigation.goBack();
          navigation.navigate("Main", {
            screen: "ProfileTab",
            params: {
              screen: "ProSkin",
              params: opts?.fromTrial ? { fromTrial: true } : undefined,
            },
          });
        }}
      />
    </View>
  );
}

/** DEV / サイドメニュー用。本番 ProSubscribe と同 UI */
export function ProSubscribePreviewScreenWrapper() {
  return <ProSubscribeScreenWrapper />;
}

export function SeasonPredictPreviewScreenWrapper() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <SeasonPredictPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function TradeBallotPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return (
    <TradeBallotPreviewScreenNative onClose={() => navigation.goBack()} />
  );
}

export function TradeBuzzPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return (
    <TradeBuzzPreviewScreenNative onClose={() => navigation.goBack()} />
  );
}

export function TradeMachinePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return (
    <TradeMachinePreviewScreenNative onClose={() => navigation.goBack()} />
  );
}

export function MonthlyReportPreviewScreenWrapper() {
  const navigation = useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const route = useRoute<RouteProp<ProfileStackParamList, "MonthlyReportPreview">>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);

  return (
    <MonthlyReportPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      initialCaseKey={route.params?.caseKey}
      initialTab={route.params?.tab}
      onClose={() => navigation.goBack()}
    />
  );
}

export function LeagueStatsPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <LeagueStatsRailPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      onSelectTeam={(teamId) =>
        navigation.navigate("TeamDetailPreview", { teamId })
      }
      onSelectPlayer={(playerId) =>
        navigation.navigate("PlayerDetailPreview", { playerId })
      }
    />
  );
}

export function TeamStatsPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <TeamStatsPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      onSelectTeam={(teamId) =>
        navigation.navigate("TeamDetailPreview", { teamId })
      }
    />
  );
}

export function PlayerStatsPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <PlayerStatsPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      onSelectPlayer={(playerId) =>
        navigation.navigate("PlayerDetailPreview", { playerId })
      }
    />
  );
}

export function TeamDetailPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const route = useRoute<RouteProp<ProfileStackParamList, "TeamDetailPreview">>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <TeamDetailPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      teamId={route.params?.teamId}
      onSelectPlayer={(playerId) =>
        navigation.navigate("PlayerDetailPreview", { playerId })
      }
      onSelectTeam={(nextTeamId) =>
        navigation.push("TeamDetailPreview", { teamId: nextTeamId })
      }
    />
  );
}

export function PlayerDetailPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const route = useRoute<RouteProp<ProfileStackParamList, "PlayerDetailPreview">>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <PlayerDetailPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      playerId={route.params?.playerId}
      useDevMock={route.params?.useDevMock === true}
    />
  );
}

export function LiveGameStatsPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <LiveGameStatsPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function ResultDetailPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ResultDetailPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function ProLeagueTeaserPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ProLeagueTeaserPreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      onPressSubscribe={() => openProSubscribeNative()}
    />
  );
}

export function FormFacePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return <FormFacePreviewScreenNative onClose={() => navigation.goBack()} />;
}

export function StreakTriviaPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return <StreakTriviaPreviewScreenNative onClose={() => navigation.goBack()} />;
}

export function NbaQuizPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return <NbaQuizScreenNative onClose={() => navigation.goBack()} />;
}

export function StreakFramePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <StreakFramePreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function DustProSkinPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <DustProSkinPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function MilestoneProSkinPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <MilestoneProSkinPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function CandidateProSkinPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <CandidateProSkinPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function TeamAbbrBadgePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <TeamAbbrBadgePreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function ResultPickupPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ResultPickupPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function ProInsightGatePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ProInsightGatePreviewScreenNative
      language={resolveLocalizedLang(language) === "ja" ? "ja" : "en"}
      onClose={() => navigation.goBack()}
      onPressSubscribe={() => openProSubscribeNative()}
    />
  );
}

export function ProInsightNarrativePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <ProInsightNarrativePreviewScreenNative
      language={resolveLocalizedLang(language)}
      onClose={() => navigation.goBack()}
    />
  );
}

export function RankingCommentDesignPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <RankingCommentDesignPreviewScreenNative
      language={resolveLocalizedLang(language)}
      onClose={() => navigation.goBack()}
    />
  );
}

export function MonthlyBadgePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <MonthlyBadgePreviewScreenNative
      language={resolveLocalizedLang(language)}
      onClose={() => navigation.goBack()}
    />
  );
}

export function EventModalPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <EventModalPreviewScreenNative
      language={language}
      onClose={() => navigation.goBack()}
    />
  );
}

export function PostPredictSponsorPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return (
    <PostPredictSponsorPreviewScreenNative onClose={() => navigation.goBack()} />
  );
}

export function RankingDeltaSponsorPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const landOnRankings = () => {
    armTabPagerHoldStill();
    navigation
      .getParent<BottomTabNavigationProp<MainTabParamList>>()
      ?.navigate("RankingsTab", {
        screen: "RankingsHome",
        params: { landOnMeAt: Date.now() },
      });
    navigation.goBack();
  };
  return (
    <RankingDeltaSponsorPreviewScreenNative
      onClose={() => navigation.goBack()}
      onLand={landOnRankings}
    />
  );
}

export function DecemberRankingPrizePreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <DecemberRankingPrizePreviewScreenNative
      language={resolveLocalizedLang(language)}
      onClose={() => navigation.goBack()}
    />
  );
}

export function ProLabPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  return <ProLabPreviewScreenNative onClose={() => navigation.goBack()} />;
}

export function MatchupTeamStatsPreviewScreenWrapper() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  return (
    <MatchupTeamStatsPreviewScreenNative
      language={resolveLocalizedLang(language)}
      onClose={() => navigation.goBack()}
    />
  );
}
