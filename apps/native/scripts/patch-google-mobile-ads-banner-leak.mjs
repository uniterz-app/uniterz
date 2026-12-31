/**
 * react-native-google-mobile-ads 16.3.4 の iOS Fabric バナーが解放されない問題を直す。
 * GADBannerView.paidEventHandler は copy なので、ブロックが self を強く掴むと
 * owner → banner → handler → owner で WKWebView ごと残る（上流 17.3.0 / #540 と同じ修正）。
 * 17 系は React Native 0.86 以上が必要なので、当面はこのパッチで止める。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const adsRoot = path.join(root, "node_modules/react-native-google-mobile-ads");
const MARKER = "uniterz: banner paidEventHandler leak";

function patchFabricBannerView() {
  const file = path.join(
    adsRoot,
    "ios/RNGoogleMobileAds/RNGoogleMobileAdsBannerView.mm"
  );
  if (!existsSync(file)) return;
  let src = readFileSync(file, "utf8");
  if (src.includes(MARKER)) return;

  if (!src.includes('#import "RNGoogleMobileAdsCommon.h"')) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] BannerView.mm の import が見つかりません"
    );
  }
  if (!src.includes("#import <GoogleMobileAds/GAMBannerView.h>")) {
    src = src.replace(
      '#import "RNGoogleMobileAdsCommon.h"',
      '#import "RNGoogleMobileAdsCommon.h"\n#import <GoogleMobileAds/GAMBannerView.h>'
    );
  }
  if (!src.includes("- (void)destroyBanner;")) {
    src = src.replace(
      "@interface RNGoogleMobileAdsBannerView () <RCTRNGoogleMobileAdsBannerViewViewProtocol>\n\n@end",
      "@interface RNGoogleMobileAdsBannerView () <RCTRNGoogleMobileAdsBannerViewViewProtocol>\n- (void)destroyBanner;\n@end"
    );
  }

  const recycleOld = `  if (_banner) {
    [_banner removeFromSuperview];
    _banner = nil;
  }
}

- (void)updateProps:`;
  const recycleNew = `  [self destroyBanner];
}

- (void)updateProps:`;
  if (!src.includes(recycleOld)) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] prepareForRecycle の banner 解放が見つかりません"
    );
  }
  src = src.replace(recycleOld, recycleNew);

  const deallocOld = `- (void)dealloc {
  if (_banner) {
    [_banner removeFromSuperview];
    _banner = nil;
  }
}`;
  const deallocNew = `- (void)dealloc {
  [self destroyBanner];
}

- (void)destroyBanner {
  // ${MARKER}
  if (_banner == nil) {
    return;
  }
  _banner.paidEventHandler = nil;
  _banner.delegate = nil;
  if ([_banner isKindOfClass:[GAMBannerView class]]) {
    ((GAMBannerView *)_banner).appEventDelegate = nil;
  }
  [_banner removeFromSuperview];
  _banner = nil;
}`;
  if (!src.includes(deallocOld)) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] dealloc が見つかりません"
    );
  }
  src = src.replace(deallocOld, deallocNew);

  const initOld = `  if (_requested) {
    [_banner removeFromSuperview];
  }`;
  const initNew = `  if (_requested) {
    [self destroyBanner];
  }`;
  if (!src.includes(initOld)) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] initBanner の差し替えが見つかりません"
    );
  }
  src = src.replace(initOld, initNew);

  const paidOld = `  _banner.paidEventHandler = ^(GADAdValue *_Nonnull value) {
    std::dynamic_pointer_cast<const facebook::react::RNGoogleMobileAdsBannerViewEventEmitter>(
        _eventEmitter)
        ->onNativeEvent(facebook::react::RNGoogleMobileAdsBannerViewEventEmitter::OnNativeEvent {
          .type = "onPaid", .value = value.value.doubleValue,
          .precision = @(value.precision).doubleValue, .currency = value.currencyCode.UTF8String
        });
  };`;
  const paidNew = `  __weak __typeof(self) weakSelf = self;
  _banner.paidEventHandler = ^(GADAdValue *_Nonnull value) {
    __strong __typeof(weakSelf) strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_eventEmitter == nullptr || strongSelf->_banner == nil) {
      return;
    }
    std::dynamic_pointer_cast<const facebook::react::RNGoogleMobileAdsBannerViewEventEmitter>(
        strongSelf->_eventEmitter)
        ->onNativeEvent(facebook::react::RNGoogleMobileAdsBannerViewEventEmitter::OnNativeEvent {
          .type = "onPaid", .value = value.value.doubleValue,
          .precision = @(value.precision).doubleValue, .currency = value.currencyCode.UTF8String
        });
  };`;
  if (!src.includes(paidOld)) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] Fabric の paidEventHandler が見つかりません"
    );
  }
  src = src.replace(paidOld, paidNew);

  writeFileSync(file, src);
  console.log("[patch-google-mobile-ads-banner-leak] Fabric BannerView.mm を更新しました");
}

function patchPaperBannerComponent() {
  const file = path.join(
    adsRoot,
    "ios/RNGoogleMobileAds/RNGoogleMobileAdsBannerComponent.m"
  );
  if (!existsSync(file)) return;
  let src = readFileSync(file, "utf8");
  if (src.includes(MARKER)) return;

  const deallocOld = `- (void)dealloc {
  if (_banner) {
    [_banner removeFromSuperview];
    _banner = nil;
  }
}`;
  const deallocNew = `- (void)dealloc {
  // ${MARKER}
  if (_banner) {
    _banner.paidEventHandler = nil;
    _banner.delegate = nil;
    [_banner removeFromSuperview];
    _banner = nil;
  }
}`;
  if (!src.includes(deallocOld)) {
    throw new Error(
      "[patch-google-mobile-ads-banner-leak] Paper dealloc が見つかりません"
    );
  }
  src = src.replace(deallocOld, deallocNew);
  writeFileSync(file, src);
  console.log(
    "[patch-google-mobile-ads-banner-leak] Paper BannerComponent.m を更新しました"
  );
}

if (!existsSync(adsRoot)) {
  console.log(
    "[patch-google-mobile-ads-banner-leak] react-native-google-mobile-ads が無いのでスキップ"
  );
} else {
  patchFabricBannerView();
  patchPaperBannerComponent();
}
