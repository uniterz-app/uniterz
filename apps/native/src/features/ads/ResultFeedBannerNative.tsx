/**
 * リザルトカードのあいだに出すバナー。
 * 行がマウントされたらすぐリクエストする（高さ 0 のまま near 待ちすると永遠に飛ばない）。
 * 読み込み失敗・SDK なし・同意不可は枠ごと消す（空箱を残さない）。
 */
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  MOBILE_RESULT_CARD_GAP,
  MOBILE_RESULT_CARD_MAX_W,
} from "../results/resultMobileUiNative";
import { ensureAdsReadyNative, loadAdsModuleNative } from "./adsConsentNative";
import {
  bannerUnitId,
  type BannerPlacement,
} from "./resultFeedAdPlacementNative";

/** 標準バナー。INLINE_ADAPTIVE は在庫が無く no-fill になりやすい */
const BANNER_H = 50;

export default function ResultFeedBannerNative({
  compactSpacing = false,
  placement = "result_feed",
}: {
  compactSpacing?: boolean;
  placement?: BannerPlacement;
}) {
  const focused = useIsFocused();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!focused || failed) return;
    let cancelled = false;
    void ensureAdsReadyNative().then((ok) => {
      if (cancelled) return;
      if (ok) setReady(true);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [failed, focused]);

  const ads = ready && !failed ? loadAdsModuleNative() : null;
  useEffect(() => {
    if (ready && !ads) setFailed(true);
  }, [ads, ready]);

  const unitId = useMemo(() => {
    if (!ads) return "";
    return bannerUnitId(placement, ads.TestIds.BANNER);
  }, [ads, placement]);

  // タブは一度開くと裏に残る。見えていない画面のバナーは広告の自動更新が続く
  if (!focused || (failed && !__DEV__)) return null;

  const Banner = ads?.BannerAd;
  const size = ads?.BannerAdSize.BANNER;
  const showDevFallback = __DEV__ && (failed || !Banner || !size || !unitId);

  return (
    <View
      collapsable={false}
      style={[styles.wrap, compactSpacing ? styles.wrapCompact : null]}
      pointerEvents={loaded ? "auto" : "none"}
    >
      {loaded || showDevFallback ? <Text style={styles.adLabel}>AD</Text> : null}
      {showDevFallback ? (
        <View style={styles.devFallback}>
          <Text style={styles.devFallbackText}>TEST AD</Text>
        </View>
      ) : Banner && size && unitId ? (
        <Banner
          unitId={unitId}
          size={size}
          onAdLoaded={() => setLoaded(true)}
          onAdFailedToLoad={() => setFailed(true)}
        />
      ) : (
        <View style={styles.slot} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "center",
    alignItems: "center",
    width: "100%",
    maxWidth: MOBILE_RESULT_CARD_MAX_W,
    marginBottom: MOBILE_RESULT_CARD_GAP,
    overflow: "hidden",
  },
  wrapCompact: {
    marginBottom: 0,
  },
  slot: {
    width: 320,
    height: BANNER_H,
  },
  adLabel: {
    alignSelf: "flex-start",
    marginBottom: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "rgba(226,232,240,0.55)",
  },
  devFallback: {
    width: "100%",
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(148,163,184,0.35)",
    backgroundColor: "rgba(15,23,42,0.55)",
  },
  devFallbackText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: "rgba(226,232,240,0.45)",
  },
});
