/**
 * リザルト一覧のインフィードバナー（AdMob）。
 * リワード（PRO PICK / Buzz）とは別ユニット。Free のみ。
 *
 *   EXPO_PUBLIC_ADMOB_RESULT_FEED_BANNER_ANDROID
 *   EXPO_PUBLIC_ADMOB_RESULT_FEED_BANNER_IOS
 *
 * 本番は `EXPO_PUBLIC_PRO_PICK_AD_SDK=1`。DEV はテストバナー（ユニット未設定なら Google テスト ID）。
 *
 * 日付では区切らない。一覧全体の通しで 4 枚ごとに 1 本。
 */
import { Platform } from "react-native";

/** 一覧全体の通しで N 枚の直後に 1 本 */
export const RESULT_FEED_AD_EVERY_CARDS = 4;

export const RESULT_FEED_ADS_ENABLED =
  __DEV__ || process.env.EXPO_PUBLIC_PRO_PICK_AD_SDK === "1";

/** `flatIndex` は日付をまたいだ通し（0 始まり） */
export function shouldInsertResultFeedAdAfter(flatIndex: number): boolean {
  return (flatIndex + 1) % RESULT_FEED_AD_EVERY_CARDS === 0;
}

export type BannerPlacement =
  | "result_feed"
  | "games_list"
  | "rankings"
  | "player_detail"
  | "team_detail"
  | "player_leaders"
  | "team_leaders"
  | "league";

function envUnit(ios: string | undefined, android: string | undefined): string {
  const envId = Platform.OS === "ios" ? ios : android;
  return envId?.trim() ?? "";
}

export function resultFeedBannerUnitId(testId: string): string {
  return bannerUnitId("result_feed", testId);
}

/** ページ専用のユニット。未設定のページはリザルト一覧のユニットに戻す */
export function bannerUnitId(placement: BannerPlacement, testId: string): string {
  const own = (() => {
    switch (placement) {
      case "games_list":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_GAMES_LIST_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_GAMES_LIST_BANNER_ANDROID
        );
      case "rankings":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_RANKINGS_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_RANKINGS_BANNER_ANDROID
        );
      case "player_detail":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_PLAYER_DETAIL_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_PLAYER_DETAIL_BANNER_ANDROID
        );
      case "team_detail":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_TEAM_DETAIL_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_TEAM_DETAIL_BANNER_ANDROID
        );
      case "player_leaders":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_PLAYER_LEADERS_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_PLAYER_LEADERS_BANNER_ANDROID
        );
      case "team_leaders":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_TEAM_LEADERS_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_TEAM_LEADERS_BANNER_ANDROID
        );
      case "league":
        return envUnit(
          process.env.EXPO_PUBLIC_ADMOB_LEAGUE_BANNER_IOS,
          process.env.EXPO_PUBLIC_ADMOB_LEAGUE_BANNER_ANDROID
        );
      default:
        return "";
    }
  })();
  if (own) return own;
  const shared = envUnit(
    process.env.EXPO_PUBLIC_ADMOB_RESULT_FEED_BANNER_IOS,
    process.env.EXPO_PUBLIC_ADMOB_RESULT_FEED_BANNER_ANDROID
  );
  return shared || testId;
}
