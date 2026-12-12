/**
 * 詳細・ランキング表の下に固定するバナー。Free のみ。
 */
import { StyleSheet, View } from "react-native";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import { useNativeUserPlan } from "../../hooks/useNativeUserPlan";
import ResultFeedBannerNative from "./ResultFeedBannerNative";
import {
  RESULT_FEED_ADS_ENABLED,
  type BannerPlacement,
} from "./resultFeedAdPlacementNative";

export default function PageBannerDockNative({
  placement,
}: {
  placement: BannerPlacement;
}) {
  const { fUser } = useFirebaseUser();
  const { isPro, loading } = useNativeUserPlan(fUser?.uid);
  if (!RESULT_FEED_ADS_ENABLED || loading || isPro) return null;
  return (
    <View style={styles.dock} pointerEvents="box-none">
      <ResultFeedBannerNative compactSpacing placement={placement} />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 4,
    backgroundColor: "rgba(5,5,8,0.94)",
  },
});
