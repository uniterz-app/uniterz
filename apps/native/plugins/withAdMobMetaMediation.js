/**
 * AdMob メディエーションに Meta Audience Network を入れる。
 * invertase GMA 16.3.4 の SDK ピンに合わせる（Android GMA 25.0.0 / iOS GMA 13.1.0）。
 * 16.5.0 の play-services-ads 25.4.0 は Kotlin 2.3 メタデータで Expo 54（Kotlin 2.1）の Android ビルドが落ちる。
 * `@react-native-google-mobile-ads/facebook` は GMA 17 専用なので使わない。
 *
 * バージョン出典:
 * - Android adapter 6.21.0.1 … POM が play-services-ads 24.9.0。6.22.0.1 は 25.4.0 固定で Kotlin 2.3 を引き込む
 * - iOS adapter 6.21.1.0 … GMA 13.0.0 で検証。6.22.0.0 は `~> 13.3` で 16.3.4 の 13.1.0 と衝突する
 */
const fs = require("fs");
const path = require("path");
const {
  createRunOncePlugin,
  withAppBuildGradle,
  withDangerousMod,
  withPodfile,
} = require("expo/config-plugins");

const MARKER = "withAdMobMetaMediation";
const ANDROID_DEP = "com.google.ads.mediation:facebook:6.21.0.1";
const ANDROID_GMA = "25.0.0";
const IOS_POD = "GoogleMobileAdsMediationFacebook";
const IOS_POD_VERSION = "6.21.1.0";
const GMA_FORCE = `
    configurations.configureEach {
        resolutionStrategy {
            force "com.google.android.gms:play-services-ads:${ANDROID_GMA}"
            force "com.google.android.gms:play-services-ads-lite:${ANDROID_GMA}"
        }
    }
`;

const PROGUARD = `
# ${MARKER} Meta Audience Network (AdMob mediation)
-keep class com.google.ads.mediation.facebook.** { *; }
-keep class com.facebook.ads.** { *; }
`;

function withAdMobMetaMediation(config) {
  config = withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== "groovy") return cfg;
    let contents = cfg.modResults.contents;
    if (!contents.includes("com.google.ads.mediation:facebook")) {
      if (!/dependencies\s*\{/.test(contents)) {
        throw new Error("[withAdMobMetaMediation] android/app/build.gradle に dependencies がありません");
      }
      contents = contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    // ${MARKER}\n    implementation "${ANDROID_DEP}"`
      );
    }
    if (!contents.includes(`play-services-ads:${ANDROID_GMA}`)) {
      contents += `\n// ${MARKER} pin GMA (Kotlin 2.1)\n${GMA_FORCE}\n`;
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, "app/proguard-rules.pro");
      if (!fs.existsSync(file)) return cfg;
      const contents = fs.readFileSync(file, "utf8");
      if (contents.includes(MARKER)) return cfg;
      fs.writeFileSync(file, `${contents.trimEnd()}\n${PROGUARD}`);
      return cfg;
    },
  ]);

  config = withPodfile(config, (cfg) => {
    if (cfg.modResults.contents.includes(MARKER)) return cfg;
    if (!cfg.modResults.contents.includes("use_expo_modules!")) {
      throw new Error("[withAdMobMetaMediation] Podfile に use_expo_modules! がありません");
    }
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /use_expo_modules!/,
      `use_expo_modules!\n  pod '${IOS_POD}', '${IOS_POD_VERSION}' # ${MARKER}`
    );
    return cfg;
  });

  return config;
}

module.exports = createRunOncePlugin(withAdMobMetaMediation, MARKER, "1.0.0");
