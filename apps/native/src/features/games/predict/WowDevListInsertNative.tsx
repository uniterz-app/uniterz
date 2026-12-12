/**
 * __DEV__ — 試合一覧 / リザルトへスポンサー案を差し込む。本番では使わない。
 */
import { StyleSheet, View } from "react-native";
import {
  FanaticsFeedCardNative,
  FanaticsLargeBannerNative,
  FanaticsSlimBannerNative,
} from "./FanaticsSponsorFormatMocksNative";
import {
  LiningFeedCardNative,
  LiningLargeBannerNative,
  LiningSlimBannerNative,
} from "./LiningSponsorFormatMocksNative";
import {
  WowFeedCardNative,
  WowLargeBannerNative,
  WowSlimBannerNative,
} from "./WowSponsorFormatMocksNative";

export type WowDevInsertFormat = "slim" | "large" | "feed";
export type DevSponsorInsertBrand = "wow" | "lining" | "fanatics";

/** 提案スクショ用。いまは順位演出だけ見るので一覧には出さない。 */
export const DEV_SPONSOR_INSERT_BRAND: DevSponsorInsertBrand = "wow";

/** 一覧差し込みの形。`"off"` は出さない。`"all"` は先頭 3 試合のあとに 3 種。 */
export const WOW_DEV_INSERT_FORMAT: WowDevInsertFormat | "all" | "off" = "off";

export function WowDevListAdNative({ format }: { format: WowDevInsertFormat }) {
  const brand = DEV_SPONSOR_INSERT_BRAND;
  const ad =
    format === "slim" ? (
      brand === "fanatics" ? (
        <FanaticsSlimBannerNative showKind={false} />
      ) : brand === "lining" ? (
        <LiningSlimBannerNative showKind={false} />
      ) : (
        <WowSlimBannerNative showKind={false} />
      )
    ) : format === "large" ? (
      brand === "fanatics" ? (
        <FanaticsLargeBannerNative showKind={false} />
      ) : brand === "lining" ? (
        <LiningLargeBannerNative showKind={false} />
      ) : (
        <WowLargeBannerNative showKind={false} />
      )
    ) : brand === "fanatics" ? (
      <FanaticsFeedCardNative showKind={false} compact />
    ) : brand === "lining" ? (
      <LiningFeedCardNative showKind={false} compact />
    ) : (
      <WowFeedCardNative showKind={false} compact />
    );
  return <View style={styles.wrap}>{ad}</View>;
}

export function WowDevGamesListInsertNative({ afterIndex }: { afterIndex: number }) {
  if (!__DEV__) return null;
  const mode = WOW_DEV_INSERT_FORMAT;
  if (mode === "off") return null;
  if (mode === "all") {
    const format: WowDevInsertFormat | null =
      afterIndex === 0 ? "slim" : afterIndex === 1 ? "large" : afterIndex === 2 ? "feed" : null;
    if (!format) return null;
    return <WowDevListAdNative format={format} />;
  }
  if (afterIndex !== 0) return null;
  return <WowDevListAdNative format={mode} />;
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
  },
});
