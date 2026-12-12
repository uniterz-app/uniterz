import { normalizeRoutePath } from "@/lib/profileSetupRoute";

/** MainTab / NavBar 共通の上部ワードマーク */
export type HeaderWordmark =
  | "UNITERZ"
  | "RESULT"
  | "RANKING"
  | "GROUP"
  | "STATS"
  | "PROFILE"
  | "AWARDS"
  | "STANDINGS"
  | "TEAM STATS"
  | "PLAYER STATS"
  | "LEAGUE"
  | "SQUAD BATTLE";

export const DEFAULT_HEADER_WORDMARK: HeaderWordmark = "UNITERZ";

/** Native `MainTabParamList` → ワードマーク */
export const HEADER_WORDMARK_BY_MAIN_TAB: Partial<
  Record<string, HeaderWordmark>
> = {
  ResultTab: "RESULT",
  RankingsTab: "RANKING",
  LeaderboardsTab: "STATS",
  ProfileTab: "PROFILE",
};

const PROFILE_ROUTE =
  /^\/(?:u\/|mypage(?:\/|$)|settings\/|badges(?:\/|$)|announcements(?:\/|$)|plan-status(?:\/|$)|plan-change(?:\/|$)|cancel-plan(?:\/|$)|cancel-complete(?:\/|$)|pro\/)/;

/**
 * モバイル Web / Web アプリの pathname からワードマークを決める。
 * `/mobile/*` と `/web/*` のみ対象。それ以外は UNITERZ。
 */
export function resolveHeaderWordmark(
  pathname: string | null | undefined
): HeaderWordmark {
  const normalized = normalizeRoutePath(pathname);
  if (!normalized.startsWith("/mobile") && !normalized.startsWith("/web")) {
    return DEFAULT_HEADER_WORDMARK;
  }

  const rest = normalized.replace(/^\/(?:mobile|web)/, "") || "/";

  if (rest === "/result" || rest.startsWith("/result/")) return "RESULT";
  if (rest === "/rankings" || rest.startsWith("/rankings/")) return "RANKING";
  if (
    rest === "/leaderboards" ||
    rest.startsWith("/leaderboards/") ||
    rest.startsWith("/communities/")
  ) {
    return "GROUP";
  }
  if (PROFILE_ROUTE.test(rest)) return "PROFILE";
  if (rest === "/season-awards" || rest.startsWith("/season-awards")) {
    return "AWARDS";
  }
  if (rest === "/season-standings" || rest.startsWith("/season-standings")) {
    return "STANDINGS";
  }
  if (
    rest === "/squad-battle" ||
    rest.startsWith("/squad-battle/") ||
    rest === "/squad-battle-preview" ||
    rest.startsWith("/squad-battle-preview/")
  ) {
    return "SQUAD BATTLE";
  }

  return DEFAULT_HEADER_WORDMARK;
}

export function resolveHeaderWordmarkFromMainTab(
  tabName: string | undefined
): HeaderWordmark {
  if (!tabName) return DEFAULT_HEADER_WORDMARK;
  return HEADER_WORDMARK_BY_MAIN_TAB[tabName] ?? DEFAULT_HEADER_WORDMARK;
}

const HEADER_WORDMARK_SET = new Set<string>([
  "UNITERZ",
  "RESULT",
  "RANKING",
  "GROUP",
  "STATS",
  "PROFILE",
  "AWARDS",
  "STANDINGS",
  "TEAM STATS",
  "PLAYER STATS",
  "LEAGUE",
  "SQUAD BATTLE",
]);

export function isHeaderWordmark(value: string): value is HeaderWordmark {
  return HEADER_WORDMARK_SET.has(value);
}

/**
 * titleInBrandShelf 中のページ名で棚の文字を上書き。
 * 参照カウントではなくリース配列 — 途中の解除で直前の上書きに戻す。
 * （未フォーカスのスタック画面が握ったままになるのを防ぐ前提で、acquire 側もフォーカス連動させる）
 */
type WordmarkLease = { id: number; mark: HeaderWordmark };
let wordmarkLeaseSeq = 0;
const wordmarkLeases: WordmarkLease[] = [];
const wordmarkListeners = new Set<() => void>();

function emitWordmarkOverride(): void {
  wordmarkListeners.forEach((listener) => listener());
}

function currentWordmarkOverride(): HeaderWordmark | null {
  const top = wordmarkLeases[wordmarkLeases.length - 1];
  return top ? top.mark : null;
}

export function getAppBrandWordmarkOverride(): HeaderWordmark | null {
  return currentWordmarkOverride();
}

export function acquireAppBrandWordmark(mark: HeaderWordmark): () => void {
  const id = ++wordmarkLeaseSeq;
  wordmarkLeases.push({ id, mark });
  emitWordmarkOverride();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const idx = wordmarkLeases.findIndex((lease) => lease.id === id);
    if (idx >= 0) wordmarkLeases.splice(idx, 1);
    emitWordmarkOverride();
  };
}

export function subscribeAppBrandWordmarkOverride(
  listener: () => void
): () => void {
  wordmarkListeners.add(listener);
  return () => {
    wordmarkListeners.delete(listener);
  };
}

/** Games スタックのアワード / 順位予想 → 棚のワードマーク */
export function resolveHeaderWordmarkFromGamesStack(
  routeName: string | undefined,
  params?: { mode?: string } | null
): HeaderWordmark | null {
  if (routeName !== "SeasonPredict") return null;
  return params?.mode === "awards" ? "AWARDS" : "STANDINGS";
}

/** スタッツタブ。グループ画面は GROUP のまま */
export function resolveHeaderWordmarkFromLeaderboardsStack(
  routeName: string | undefined
): HeaderWordmark | null {
  if (!routeName) return null;
  if (
    routeName === "StatsHome" ||
    routeName === "TeamDetailPreview" ||
    routeName === "PlayerDetailPreview"
  ) {
    return "STATS";
  }
  if (routeName === "LeaderboardsHome" || routeName === "CommunityDetail") {
    return "GROUP";
  }
  return null;
}

/** Rankings / GROUP スタックの SQUAD BATTLE → 棚のワードマーク */
export function resolveHeaderWordmarkFromSquadBattleStack(
  routeName: string | undefined
): HeaderWordmark | null {
  if (routeName !== "SquadBattle" && routeName !== "SquadBattlePreview") {
    return null;
  }
  return "SQUAD BATTLE";
}
