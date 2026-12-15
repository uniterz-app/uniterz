import type { NavigatorScreenParams } from "@react-navigation/native";

/** メインタブ（mobile Web NavBar と同一） */
export type MainTabParamList = {
  GamesTab: NavigatorScreenParams<GamesStackParamList> | undefined;
  ResultTab: NavigatorScreenParams<ResultStackParamList> | undefined;
  RankingsTab: NavigatorScreenParams<RankingsStackParamList> | undefined;
  LeaderboardsTab: NavigatorScreenParams<LeaderboardsStackParamList> | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type GamesStackParamList = {
  GamesHome:
    | {
        /** リザルト等から予想モーダルを開く試合 ID */
        openPredictGameId?: string;
        /** 予想済みのとき最初からスコア入力を表示 */
        expandScoreForm?: boolean;
        /** リザルト一覧から渡す投稿 ID（Games 側の myPost 未ロードでも編集モードに入る） */
        openPredictPostId?: string;
        /** リザルト投稿の予想スナップショット（スコア初期値用） */
        openPredictSeed?: {
          winner: "home" | "away" | "draw";
          scoreHome: number;
          scoreAway: number;
          goalScorer?: unknown;
        };
        /** アワード/順位予想などから戻るときサイドメニューを開く */
        openMenu?: boolean;
        /** DEV「チュートリアル再開」— 変更のたび welcome を強制 */
        restartTutorialAt?: number;
        /** チーム詳細から予想モーダル復帰時に STATS 等タブを開く */
        openPredictNbaToolsTab?: "insight" | "injuries" | "stats" | "roster";
      }
    | undefined;
  GamePredict: { gameId: string };
  GamePredictions: { gameId: string };
  Standings: undefined;
  /** 今日の試合のスタッツリーダー（Games 右端 TODAY） */
  DailyLeaders: undefined;
  /** トレード Buzz / 確定トレード（Games 右端 BUZZ） */
  TradeBuzz: undefined;
  /** NBA スタッツを AI に質問するチャット（Games 右下 ASK） */
  NbaAsk: undefined;
  TeamDetail: { teamId: string };
  PlayoffBracket: undefined;
  PlayoffBracketView: undefined;
  BracketMarket: undefined;
  /** シーズン アワード / 順位予想（プレビュー） */
  SeasonPredict: { mode: "awards" | "standings"; view?: "mine" | "crowd" };
  /** STATS ハブ（Team / Player タブ） */
  LeagueStats: { tab?: "team" | "player" | "league" } | undefined;
  /** @deprecated LeagueStats へ */
  LeagueTeamStats: undefined;
  /** @deprecated LeagueStats tab=player へ */
  LeaguePlayerStats: undefined;
  /** Team Stats からのチーム詳細（モック） */
  TeamDetailPreview:
    | {
        teamId?: string;
        /** 予想オーバーレイから開いた → goBack でモーダル再表示 */
        returnToPredictOverlay?: boolean;
        predictToolsTab?: "insight" | "injuries" | "stats" | "roster";
        /** @deprecated returnToPredictOverlay を優先 */
        returnToPredictGameId?: string;
      }
    | undefined;
  /** Player Stats / 予想 ROSTER からの選手詳細（モック） */
  PlayerDetailPreview:
    | {
        playerId?: string;
        /** Profile DEV — シードモックで SHOT CHART 等を表示 */
        useDevMock?: boolean;
        /** 予想オーバーレイから開いた → goBack でモーダル再表示 */
        returnToPredictOverlay?: boolean;
        predictToolsTab?: "insight" | "injuries" | "stats" | "roster";
        /** @deprecated returnToPredictOverlay を優先 */
        returnToPredictGameId?: string;
      }
    | undefined;
  /** TODAY の UNITERZ スコアリーダーから開く他人プロフィール */
  PublicProfile: PublicProfileParams;
};

/** 他人プロフィール。Profile / Rankings / Leaderboards / Result / Games 各スタックで共用 */
export type PublicProfileParams = {
  handle: string;
  fromRankings?: boolean;
  fromLeaderboards?: boolean;
  leaderboardsGroupId?: string;
  fromWeeklyReport?: boolean;
  fromResultDetail?: boolean;
  resultDetailPostId?: string;
  fromMarkList?: boolean;
  /** ユーザー検索から遷移してきた他人プロフィール */
  fromUserSearch?: boolean;
  /** Games TODAY（UNITERZ スコアリーダー）から遷移してきた他人プロフィール */
  fromDailyLeaders?: boolean;
};

export type ResultStackParamList = {
  ResultHome: { reopenDetailPostId?: string } | undefined;
  ResultDetail: { postId: string };
  PublicProfile: PublicProfileParams;
  /** リザルト詳細 TEAM STATS からのチーム詳細 */
  TeamDetailPreview: { teamId?: string } | undefined;
  /** チーム詳細からの選手詳細 */
  PlayerDetailPreview: { playerId?: string } | undefined;
};

export type RankingsStackParamList = {
  RankingsHome: { landOnMeAt?: number; previewClimb?: number } | undefined;
  CommunityDetail: { groupId: string };
  /** SQUAD BATTLE 本番 */
  SquadBattle: { mode?: "production" | "preview" } | undefined;
  /** SQUAD BATTLE UI プレビュー（モック） */
  SquadBattlePreview: { mode?: "production" | "preview" } | undefined;
  PublicProfile: PublicProfileParams;
  TeamDetailPreview: { teamId?: string } | undefined;
  PlayerDetailPreview: { playerId?: string } | undefined;
};

export type LeaderboardsStackParamList = {
  StatsHome: undefined;
  LeaderboardsHome: { reopenGroupId?: string } | undefined;
  CommunityDetail: { groupId: string };
  /** SQUAD BATTLE 本番 */
  SquadBattle: { mode?: "production" | "preview" } | undefined;
  /** SQUAD BATTLE UI プレビュー（モック） */
  SquadBattlePreview: { mode?: "production" | "preview" } | undefined;
  PublicProfile: PublicProfileParams;
  TeamDetailPreview: { teamId?: string } | undefined;
  PlayerDetailPreview: { playerId?: string } | undefined;
};

export type ProfileStackParamList = {
  ProfileHome:
    | {
        handle?: string;
        /** ランキング一覧から他人プロフィールを開いたとき */
        fromRankings?: boolean;
        /** グループ（Leaderboards タブ）から他人プロフィールを開いたとき */
        fromLeaderboards?: boolean;
        /** リザルト詳細から他人プロフィールを開いたとき */
        fromResultDetail?: boolean;
        /** リザルト詳細へ戻るときの投稿 ID */
        resultDetailPostId?: string;
        /** 戻る先のグループ ID（オーバーレイ / 詳細画面） */
        leaderboardsGroupId?: string;
        /** プロフィール編集モーダルを開く */
        openSettings?: boolean;
        /** Report タブを開く（月次プッシュ等） */
        openReportTab?: boolean;
        /** MARK LIST から他人プロフィールへ行った戻り */
        openMarkList?: boolean;
      }
    | undefined;
  ProfileSettings: undefined;
  NotificationSettings: undefined;
  DisplaySettings: undefined;
  ThemeSettings: undefined;
  ProfilePassword: undefined;
  ProfileEmail: undefined;
  ProSkin: { fromTrial?: boolean } | undefined;
  DeleteAccount: undefined;
  PublicProfile: PublicProfileParams;
  Badges: undefined;
  UserSearch: undefined;
  Invite: undefined;
  UnitLedger: undefined;
  Redeem: undefined;
  RedeemApply: { kind?: string } | undefined;
  RedeemProgress: { id: string };
  Announcements: undefined;
  AnnouncementDetail: { id: string };
  PlanStatus: undefined;
  ProSubscribe: undefined;
  ProSubscribePreview: undefined;
  SeasonPredictPreview: undefined;
  /** __DEV__ TDL トレード予想バレット（モック） */
  TradeBallotPreview: undefined;
  /** __DEV__ トレード Buzz / 確定（モック） */
  TradeBuzzPreview: undefined;
  /** __DEV__ 携帯トレードマシン縦ボード（モック） */
  TradeMachinePreview: undefined;
  /** __DEV__ SQUAD BATTLE 全画面プレビュー */
  SquadBattlePreview: undefined;
  /** __DEV__ 週間/月間レポート UI プレビュー（mock） */
  MonthlyReportPreview: { tab?: "weekly" | "monthly"; caseKey?: string } | undefined;
  /** __DEV__ リーグ Team Stats（30 チーム表） */
  TeamStatsPreview: undefined;
  /** __DEV__ リーグ STATS ハブ（Team / Player、現行チップ型） */
  LeagueStatsPreview: undefined;
  /** __DEV__ リーグ Player Stats（指標トップリーダー） */
  PlayerStatsPreview: undefined;
  /** __DEV__ Team Detail 再構築プレビュー */
  TeamDetailPreview: { teamId?: string } | undefined;
  /** __DEV__ Player Detail 叩き台プレビュー */
  PlayerDetailPreview: { playerId?: string; useDevMock?: boolean } | undefined;
  /** __DEV__ ライブ試合スタッツ（Team / Box Score） */
  LiveGameStatsPreview: undefined;
  /** __DEV__ リザルト詳細（TOP SCORER / 得点上位） */
  ResultDetailPreview: undefined;
  /** __DEV__ Free → PRO LEAGUE ゲート（ティーザー） */
  ProLeagueTeaserPreview: undefined;
  /** __DEV__ 連勝枠の光（1位エッジ vs conic） */
  StreakFramePreview: undefined;
  /** __DEV__ 連続ログインの区切り日カード */
  StreakTriviaPreview: undefined;
  /** __DEV__ NBA 連勝クイズ */
  NbaQuizPreview: undefined;
  /** __DEV__ ロスター名横の調子の顔 */
  FormFacePreview: undefined;
  /** __DEV__ Dust Pro Skin（Powder / Film） */
  DustProSkinPreview: undefined;
  /** __DEV__ マイルストーン Pro Skin 一覧（解放条件順） */
  MilestoneProSkinPreview: undefined;
  CandidateProSkinPreview: undefined;
  /** __DEV__ TeamAbbrBadge サイバー案 */
  TeamAbbrBadgePreview: undefined;
  /** __DEV__ リザルト左辺 PICK UP */
  ResultPickupPreview: undefined;
  ProInsightGatePreview: undefined;
  /** __DEV__ 新 Pro Insight ナラティブ UI（HOME/AWAY 短文） */
  ProInsightNarrativePreview: undefined;
  /** __DEV__ 予想マッチアップ Team Stats + LAST 5 */
  MatchupTeamStatsPreview: undefined;
  /** __DEV__ PRO LEAGUE ひとことの見せ方案 */
  RankingCommentDesignPreview: undefined;
  MonthlyBadgePreview: undefined;
  /** __DEV__ 12月イベントモーダル（月間 / カップ / クリスマス） */
  EventModalPreview: undefined;
  /** __DEV__ 予想完了直後のスポンサー案内（2K Mobile 例） */
  PostPredictSponsorPreview: undefined;
  /** __DEV__ Fanatics：従来枠 + ランキング順位変動 */
  RankingDeltaSponsorPreview: undefined;
  /** __DEV__ 12月月間ランキングの景品アイコン */
  DecemberRankingPrizePreview: undefined;
  /** __DEV__ PRO LAB（自分の予想の傾向） */
  ProLabPreview: undefined;
  ProSuccess: { plan?: "weekly" | "monthly" | "season" } | undefined;
  PlanChange: undefined;
  PlanChangeComplete: undefined;
  CancelPlan: undefined;
  CancelComplete: undefined;
  Help: undefined;
  Privacy: undefined;
  Terms: undefined;
  CommercialLaw: undefined;
  ElectronicNotice: undefined;
  Contact: undefined;
  FeatureRequest: undefined;
  /** 管理者: 機能リクエスト / 問い合わせ一覧 */
  AdminInbox: { kind: "feature" | "inbox" };
  AdminInboxDetail: { id: string; kind?: "feature" | "inbox" };
  /** 管理者: 商品交換申請 */
  AdminRedemptions: undefined;
  AdminRedemptionDetail: { id: string };
  /** 管理者: グループバトル開催 */
  AdminGroupBattles: undefined;
  CommunityGuidelines: undefined;
  Landing: undefined;
  /** __DEV__ ナビバーの並び案 */
  NavBarDesignPreview: undefined;
  /** __DEV__ 通知動作確認 */
  NotificationDev: undefined;
};

export type AuthStackParamList = {
  Landing: undefined;
  Login: { initialMode?: "login" | "signup" } | undefined;
  Signup: { inviteCode?: string } | undefined;
  ResetPassword: undefined;
  Onboarding: undefined;
  Terms: undefined;
  Privacy: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<MainTabParamList>;
  /** どのタブからでも上にかぶせる Pro 購入（閉じると元の画面へ戻る） */
  ProSubscribeModal: undefined;
};
