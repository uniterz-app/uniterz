import { useEffect } from "react";
import * as Linking from "expo-linking";
import { parseShareDeepLink } from "../../../../lib/share/shareAppUrls";
import { navigateFromShareDeepLink } from "./shareDeepLinkNative";
import { navigationRef } from "./navigationRef";
import { tutorialTriggerPredictSubmit } from "../features/tutorial/tutorialPredictSubmitBridgeNative";

/** __DEV__ のみ: `uniterz://dev/<ProfileStack の画面名>` でプレビュー画面を開く（シミュレーター確認用） */
function handleDevUrl(rawUrl: string): boolean {
  if (!__DEV__) return false;
  const m = /^uniterz:\/\/dev\/([A-Za-z]+)/.exec(rawUrl);
  if (!m || !navigationRef.isReady()) return false;
  if (m[1] === "Games") {
    (navigationRef.navigate as (...args: unknown[]) => void)("Main", {
      screen: "GamesTab",
      params: { screen: "GamesHome", params: {}, pop: true },
    });
    return true;
  }
  if (m[1] === "Results") {
    (navigationRef.navigate as (...args: unknown[]) => void)("Main", {
      screen: "ResultTab",
      params: { screen: "ResultHome" },
    });
    return true;
  }
  if (m[1] === "RankingsClimb") {
    (navigationRef.navigate as (...args: unknown[]) => void)("Main", {
      screen: "RankingsTab",
      params: {
        screen: "RankingsHome",
        params: { previewClimb: Date.now() },
      },
    });
    return true;
  }
  if (m[1] === "SubmitPredict") {
    tutorialTriggerPredictSubmit();
    return true;
  }
  (navigationRef.navigate as (...args: unknown[]) => void)("Main", {
    screen: "ProfileTab",
    params: { screen: m[1], initial: false },
  });
  return true;
}

function handleIncomingShareUrl(rawUrl: string | null) {
  if (!rawUrl) return;
  if (handleDevUrl(rawUrl)) return;
  const target = parseShareDeepLink(rawUrl);
  if (target) navigateFromShareDeepLink(target);
}

/** Universal Link / カスタムスキーム → 共有先画面へ */
export function useNativeShareDeepLinks() {
  useEffect(() => {
    void Linking.getInitialURL().then(handleIncomingShareUrl);
    const sub = Linking.addEventListener("url", ({ url }) => {
      handleIncomingShareUrl(url);
    });
    return () => sub.remove();
  }, []);
}
