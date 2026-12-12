import { useMemo } from "react";
import { useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import GamesHomeScreen from "../features/games/GamesHomeScreen";
import ResultHomeScreen from "../features/results/ResultHomeScreen";
import RankingsHomeScreen from "../features/rankings/RankingsHomeScreen";
import RankingsScreenBoundaryNative from "../features/rankings/RankingsScreenBoundaryNative";
import LeaderboardsHomeScreen from "../features/leaderboards/LeaderboardsHomeScreen";
import ProfileHomeScreen from "../features/profile/ProfileHomeScreen";
import type {
  GamesStackParamList,
  ResultStackParamList,
  RankingsStackParamList,
  LeaderboardsStackParamList,
  ProfileStackParamList,
} from "./types";
import { useBottomTabBarInsets } from "./useBottomTabBarInsets";
import { useBrandShelfSpaceNative } from "./useBrandShelfSpaceNative";
import { useFirebaseUser } from "../auth/FirebaseUserProvider";
import { useNativeUserLanguage } from "../hooks/useNativeUserLanguage";
import NativeStackBackdrop from "../components/NativeStackBackdrop";

const GamesStack = createNativeStackNavigator<GamesStackParamList>();
const ResultStack = createNativeStackNavigator<ResultStackParamList>();
const RankingsStack = createNativeStackNavigator<RankingsStackParamList>();
const LeaderboardsStack = createNativeStackNavigator<LeaderboardsStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

const screenOptions = {
  headerShown: false,
  animation: "slide_from_right" as const,
  gestureEnabled: true,
  fullScreenGestureEnabled: false,
  contentStyle: { backgroundColor: "transparent" },
  // タブ切替連打時のフリーズ回避（MainTab と同様）。深層 push の detach は維持
  detachInactiveScreens: true,
  freezeOnBlur: false,
};

/**
 * 棚（MainTab で上に重ねる）ぶんを画面枠の内側で下げる。
 * 枠の内側なので、サブページ見出しが棚の位置まで引き上げても切り取られない。
 */
function useStackScreenOptions() {
  const { shelfSpace } = useBrandShelfSpaceNative();
  return useMemo(
    () => ({
      ...screenOptions,
      contentStyle: {
        ...screenOptions.contentStyle,
        paddingTop: shelfSpace,
      },
    }),
    [shelfSpace]
  );
}

const publicProfileScreenOptions = {
  animation: "slide_from_right" as const,
  animationDuration: 120,
};

/**
 * 深層画面は getComponent + require で初回遷移までモジュール評価を遅延する。
 * 起動時に静的 import するのは Games ホームだけ。他タブホームは初回表示（または裏温め）まで遅延。
 */

function GuidelinesScreenWrapper() {
  const { fUser } = useFirebaseUser();
  const { language } = useNativeUserLanguage(fUser?.uid);
  const MobileCommunityGuidelinesScreen =
    require("../features/profile/mobileScreens/MobileCommunityGuidelinesScreen").default;
  return <MobileCommunityGuidelinesScreen language={language} />;
}

function GamesHomeRoute() {
  const route = useRoute<RouteProp<GamesStackParamList, "GamesHome">>();
  const { bottomContentReserveY } = useBottomTabBarInsets();
  return (
    <GamesHomeScreen
      bottomReserveY={bottomContentReserveY}
      routeParams={route.params}
    />
  );
}

function GamesStackScreen() {
  const stackOptions = useStackScreenOptions();
  return (
    <NativeStackBackdrop>
      <GamesStack.Navigator screenOptions={stackOptions}>
        <GamesStack.Screen name="GamesHome" component={GamesHomeRoute} />
        <GamesStack.Screen
          name="GamePredict"
          getComponent={() =>
            require("../features/games/screens/GamePredictScreenNative").default
          }
        />
        <GamesStack.Screen
          name="GamePredictions"
          getComponent={() =>
            require("../features/games/screens/GamePredictionsScreenNative").default
          }
        />
        <GamesStack.Screen
          name="Standings"
          getComponent={() =>
            require("../features/games/screens/StandingsScreenNative").default
          }
        />
        <GamesStack.Screen
          name="DailyLeaders"
          getComponent={() =>
            require("../features/games/screens/DailyLeadersScreenNative").default
          }
        />
        <GamesStack.Screen
          name="TradeBuzz"
          getComponent={() =>
            require("../features/games/screens/TradeBuzzScreenNative").default
          }
        />
        <GamesStack.Screen
          name="NbaAsk"
          getComponent={() =>
            require("../features/games/ask/NbaAskScreenNative").default
          }
        />
        <GamesStack.Screen
          name="TeamDetail"
          getComponent={() =>
            require("../features/games/screens/TeamDetailScreenNative").default
          }
        />
        <GamesStack.Screen
          name="PlayoffBracket"
          getComponent={() =>
            require("../features/games/screens/PlayoffBracketPredictNative").default
          }
        />
        <GamesStack.Screen
          name="PlayoffBracketView"
          getComponent={() =>
            require("../features/games/screens/PlayoffBracketViewNative").default
          }
        />
        <GamesStack.Screen
          name="BracketMarket"
          getComponent={() =>
            require("../features/games/screens/BracketMarketScreenNative").default
          }
        />
        <GamesStack.Screen
          name="SeasonPredict"
          getComponent={() =>
            require("../features/games/screens/SeasonPredictScreenNative").default
          }
        />
        <GamesStack.Screen
          name="LeagueStats"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .LeagueStatsScreenWrapper
          }
        />
        <GamesStack.Screen
          name="LeagueTeamStats"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .LeagueTeamStatsScreenWrapper
          }
        />
        <GamesStack.Screen
          name="LeaguePlayerStats"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .LeaguePlayerStatsScreenWrapper
          }
        />
        <GamesStack.Screen
          name="TeamDetailPreview"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .GamesTeamDetailPreviewScreenWrapper
          }
        />
        <GamesStack.Screen
          name="PlayerDetailPreview"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .GamesPlayerDetailPreviewScreenWrapper
          }
        />
        <GamesStack.Screen
          name="PublicProfile"
          getComponent={() =>
            require("../features/profile/screens/PublicProfileScreenNative").default
          }
          options={publicProfileScreenOptions}
        />
      </GamesStack.Navigator>
    </NativeStackBackdrop>
  );
}

function ResultHomeRoute() {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const ResultHomeScreen =
    require("../features/results/ResultHomeScreen").default;
  return <ResultHomeScreen bottomReserveY={bottomContentReserveY} />;
}

function ResultStackScreen() {
  const stackOptions = useStackScreenOptions();
  return (
    <NativeStackBackdrop>
      <ResultStack.Navigator screenOptions={stackOptions}>
        <ResultStack.Screen name="ResultHome" component={ResultHomeRoute} />
        <ResultStack.Screen
          name="ResultDetail"
          getComponent={() =>
            require("../features/results/ResultDetailStackScreen").default
          }
        />
        <ResultStack.Screen
          name="PublicProfile"
          getComponent={() =>
            require("../features/profile/screens/PublicProfileScreenNative").default
          }
          options={publicProfileScreenOptions}
        />
        <ResultStack.Screen
          name="TeamDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultTeamDetailPreviewScreenWrapper
          }
        />
        <ResultStack.Screen
          name="PlayerDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultPlayerDetailPreviewScreenWrapper
          }
        />
      </ResultStack.Navigator>
    </NativeStackBackdrop>
  );
}

function RankingsHomeRoute() {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const route = useRoute<RouteProp<RankingsStackParamList, "RankingsHome">>();
  const RankingsHomeScreen =
    require("../features/rankings/RankingsHomeScreen").default;
  return (
    <RankingsScreenBoundaryNative>
      <RankingsHomeScreen
        bottomReserveY={bottomContentReserveY}
        landOnMeAt={route.params?.landOnMeAt}
        previewClimb={__DEV__ ? route.params?.previewClimb : undefined}
      />
    </RankingsScreenBoundaryNative>
  );
}

function RankingsStackScreen() {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const RankingsHomeScreen =
    require("../features/rankings/RankingsHomeScreen").default;
  return (
    <RankingsScreenBoundaryNative>
      <RankingsHomeScreen bottomReserveY={bottomContentReserveY} />
    </RankingsScreenBoundaryNative>
  );
}

function RankingsStackScreen() {
  const stackOptions = useStackScreenOptions();
  return (
    <NativeStackBackdrop>
      <RankingsStack.Navigator screenOptions={stackOptions}>
        <RankingsStack.Screen name="RankingsHome">
          {() => (
            <RankingsScreenBoundaryNative>
              <RankingsHomeScreen bottomReserveY={bottomContentReserveY} />
            </RankingsScreenBoundaryNative>
          )}
        </RankingsStack.Screen>
        <RankingsStack.Screen
          name="CommunityDetail"
          options={{
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "#000000", paddingTop: 0 },
          }}
          getComponent={() =>
            require("../features/leaderboards/CommunityDetailScreenNative").default
          }
        />
        <RankingsStack.Screen
          name="SquadBattle"
          getComponent={() =>
            require("../features/squads/SquadBattleScreenNative").default
          }
          initialParams={{ mode: "production" }}
        />
        <RankingsStack.Screen
          name="SquadBattlePreview"
          getComponent={() =>
            require("../features/squads/SquadBattleScreenNative").default
          }
          initialParams={{ mode: "preview" }}
        />
        <RankingsStack.Screen
          name="PublicProfile"
          getComponent={() =>
            require("../features/profile/screens/PublicProfileScreenNative").default
          }
          options={publicProfileScreenOptions}
        />
        <RankingsStack.Screen
          name="TeamDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultTeamDetailPreviewScreenWrapper
          }
        />
        <RankingsStack.Screen
          name="PlayerDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultPlayerDetailPreviewScreenWrapper
          }
        />
      </RankingsStack.Navigator>
    </NativeStackBackdrop>
  );
}

function LeaderboardsHomeRoute() {
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const LeaderboardsHomeScreen =
    require("../features/leaderboards/LeaderboardsHomeScreen").default;
  return <LeaderboardsHomeScreen bottomReserveY={bottomContentReserveY} />;
}

function LeaderboardsStackScreen() {
  const stackOptions = useStackScreenOptions();
  return (
    <NativeStackBackdrop>
      <LeaderboardsStack.Navigator
        initialRouteName="StatsHome"
        screenOptions={stackOptions}
      >
        <LeaderboardsStack.Screen
          name="StatsHome"
          getComponent={() =>
            require("../features/games/screens/LeagueStatsScreenWrappers")
              .StatsTabHomeWrapper
          }
        />
        <LeaderboardsStack.Screen
          name="LeaderboardsHome"
          component={LeaderboardsHomeRoute}
        />
        <LeaderboardsStack.Screen
          name="CommunityDetail"
          options={{
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "#000000", paddingTop: 0 },
          }}
          getComponent={() =>
            require("../features/leaderboards/CommunityDetailScreenNative").default
          }
        />
        <LeaderboardsStack.Screen
          name="SquadBattle"
          getComponent={() =>
            require("../features/squads/SquadBattleScreenNative").default
          }
          initialParams={{ mode: "production" }}
        />
        <LeaderboardsStack.Screen
          name="SquadBattlePreview"
          getComponent={() =>
            require("../features/squads/SquadBattleScreenNative").default
          }
          initialParams={{ mode: "preview" }}
        />
        <LeaderboardsStack.Screen
          name="PublicProfile"
          getComponent={() =>
            require("../features/profile/screens/PublicProfileScreenNative").default
          }
          options={publicProfileScreenOptions}
        />
        <LeaderboardsStack.Screen
          name="TeamDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultTeamDetailPreviewScreenWrapper
          }
        />
        <LeaderboardsStack.Screen
          name="PlayerDetailPreview"
          getComponent={() =>
            require("../features/results/ResultStackWrappers")
              .ResultPlayerDetailPreviewScreenWrapper
          }
        />
      </LeaderboardsStack.Navigator>
    </NativeStackBackdrop>
  );
}

function ProfileHomeRoute() {
  const route = useRoute<RouteProp<ProfileStackParamList, "ProfileHome">>();
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const ProfileHomeScreen =
    require("../features/profile/ProfileHomeScreen").default;
  return (
    <ProfileHomeScreen
      bottomReserveY={bottomContentReserveY}
      routeHandle={route.params?.handle}
      fromRankings={route.params?.fromRankings === true}
      fromLeaderboards={route.params?.fromLeaderboards === true}
      leaderboardsGroupId={route.params?.leaderboardsGroupId}
      openSettingsOnMount={route.params?.openSettings === true}
      openReportTabOnMount={route.params?.openReportTab === true}
      openMarkListOnMount={route.params?.openMarkList === true}
    />
  );
}

function ProfileStackScreen() {
  const stackOptions = useStackScreenOptions();
  return (
    <NativeStackBackdrop>
      <ProfileStack.Navigator screenOptions={stackOptions}>
        <ProfileStack.Screen name="ProfileHome" component={ProfileHomeRoute} />
        <ProfileStack.Screen
          name="PublicProfile"
          getComponent={() =>
            require("../features/profile/screens/PublicProfileScreenNative").default
          }
          options={publicProfileScreenOptions}
        />
        <ProfileStack.Screen
          name="ProfileSettings"
          getComponent={() =>
            require("../features/profile/screens/ProfileSettingsScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="NotificationSettings"
          getComponent={() =>
            require("../features/profile/screens/NotificationSettingsScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="DisplaySettings"
          getComponent={() =>
            require("../features/profile/screens/DisplaySettingsScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="ThemeSettings"
          getComponent={() =>
            require("../features/profile/screens/ThemeSettingsScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="ProfilePassword"
          getComponent={() =>
            require("../features/profile/screens/ProfilePasswordScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="ProfileEmail"
          getComponent={() =>
            require("../features/profile/screens/ProfileEmailScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="ProSkin"
          getComponent={() =>
            require("../features/profile/screens/ProSkinScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="DeleteAccount"
          getComponent={() =>
            require("../features/profile/screens/DeleteAccountScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="Badges"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .BadgesScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="UserSearch"
          getComponent={() =>
            require("../features/profile/screens/UserSearchScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="Invite"
          getComponent={() =>
            require("../features/profile/screens/ReferralInviteScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="UnitLedger"
          getComponent={() =>
            require("../features/profile/screens/UnitLedgerScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="Redeem"
          getComponent={() =>
            require("../features/profile/screens/RedemptionHubScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="RedeemApply"
          getComponent={() =>
            require("../features/profile/screens/RedemptionApplyScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="RedeemProgress"
          getComponent={() =>
            require("../features/profile/screens/RedemptionProgressScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="Announcements"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .AnnouncementsScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="AnnouncementDetail"
          getComponent={() =>
            require("../features/profile/screens/AnnouncementDetailScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="PlanStatus"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .PlanStatusScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="ProSubscribe"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .ProSubscribeScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="ProSubscribePreview"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .ProSubscribePreviewScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="SeasonPredictPreview"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .SeasonPredictPreviewScreenWrapper
          }
        />
        {__DEV__ ? (
          <ProfileStack.Screen
            name="TradeBallotPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .TradeBallotPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="TradeBuzzPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .TradeBuzzPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="TradeMachinePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .TradeMachinePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="SquadBattlePreview"
            getComponent={() =>
              require("../features/squads/SquadBattleScreenNative").default
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="MonthlyReportPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .MonthlyReportPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="LeagueStatsPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .LeagueStatsPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="TeamStatsPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .TeamStatsPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="PlayerStatsPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .PlayerStatsPreviewScreenWrapper
            }
          />
        ) : null}
        <ProfileStack.Screen
          name="TeamDetailPreview"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .TeamDetailPreviewScreenWrapper
          }
        />
        <ProfileStack.Screen
          name="PlayerDetailPreview"
          getComponent={() =>
            require("../features/profile/screens/ProfileStackWrappers")
              .PlayerDetailPreviewScreenWrapper
          }
        />
        {__DEV__ ? (
          <ProfileStack.Screen
            name="LiveGameStatsPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .LiveGameStatsPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ResultDetailPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ResultDetailPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ProLeagueTeaserPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ProLeagueTeaserPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="StreakFramePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .StreakFramePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="StreakTriviaPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .StreakTriviaPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="FormFacePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .FormFacePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="DustProSkinPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .DustProSkinPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="MilestoneProSkinPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .MilestoneProSkinPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="CandidateProSkinPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .CandidateProSkinPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="TeamAbbrBadgePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .TeamAbbrBadgePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ResultPickupPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ResultPickupPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ProInsightGatePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ProInsightGatePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ProInsightNarrativePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ProInsightNarrativePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="MatchupTeamStatsPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .MatchupTeamStatsPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="RankingCommentDesignPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .RankingCommentDesignPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="MonthlyBadgePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .MonthlyBadgePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="EventModalPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .EventModalPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="PostPredictSponsorPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .PostPredictSponsorPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="RankingDeltaSponsorPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .RankingDeltaSponsorPreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="DecemberRankingPrizePreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .DecemberRankingPrizePreviewScreenWrapper
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="ProLabPreview"
            getComponent={() =>
              require("../features/profile/screens/ProfileStackWrappers")
                .ProLabPreviewScreenWrapper
            }
          />
        ) : null}
        <ProfileStack.Screen
          name="ProSuccess"
          getComponent={() =>
            require("../features/profile/screens/ProSuccessScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="PlanChange"
          getComponent={() =>
            require("../features/profile/screens/PlanChangeScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="PlanChangeComplete"
          getComponent={() =>
            require("../features/profile/screens/PlanChangeCompleteScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="CancelPlan"
          getComponent={() =>
            require("../features/profile/screens/CancelPlanScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="CancelComplete"
          getComponent={() =>
            require("../features/profile/screens/CancelCompleteScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="Help"
          getComponent={() =>
            require("../features/legal/HelpScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="Privacy"
          getComponent={() =>
            require("../features/legal/PrivacyScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="Terms"
          getComponent={() =>
            require("../features/legal/TermsScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="CommercialLaw"
          getComponent={() =>
            require("../features/legal/CommercialLawScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="ElectronicNotice"
          getComponent={() =>
            require("../features/legal/ElectronicNoticeScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="Contact"
          getComponent={() =>
            require("../features/legal/ContactScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="FeatureRequest"
          getComponent={() =>
            require("../features/legal/FeatureRequestScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="AdminInbox"
          getComponent={() =>
            require("../features/admin/AdminInboxScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="AdminInboxDetail"
          getComponent={() =>
            require("../features/admin/AdminInboxDetailScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="AdminRedemptions"
          getComponent={() =>
            require("../features/admin/AdminRedemptionsScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="AdminRedemptionDetail"
          getComponent={() =>
            require("../features/admin/AdminRedemptionDetailScreenNative")
              .default
          }
        />
        <ProfileStack.Screen
          name="AdminGroupBattles"
          getComponent={() =>
            require("../features/admin/AdminGroupBattlesScreenNative").default
          }
        />
        <ProfileStack.Screen
          name="CommunityGuidelines"
          component={GuidelinesScreenWrapper}
        />
        <ProfileStack.Screen
          name="Landing"
          getComponent={() =>
            require("../features/legal/LandingScreenNative").default
          }
        />
        {__DEV__ ? (
          <ProfileStack.Screen
            name="NavBarDesignPreview"
            getComponent={() =>
              require("../features/profile/NavBarDesignPreviewScreenNative").default
            }
          />
        ) : null}
        {__DEV__ ? (
          <ProfileStack.Screen
            name="NotificationDev"
            getComponent={() =>
              require("../notifications/NotificationDevScreenNative").default
            }
          />
        ) : null}
      </ProfileStack.Navigator>
    </NativeStackBackdrop>
  );
}

export {
  GamesStackScreen,
  ResultStackScreen,
  RankingsStackScreen,
  LeaderboardsStackScreen,
  ProfileStackScreen,
};
