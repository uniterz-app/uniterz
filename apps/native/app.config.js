/**
 * Expo config。preview は APP_VARIANT=preview で .dev の applicationId にする。
 * package / bundleId は eas.json ではなくここ（現行 eas-cli の制約）。
 */
const appJson = require("./app.json");

const variant = process.env.APP_VARIANT ?? "production";
const isPreview = variant === "preview";

const base = appJson.expo;
// Google Cloud に登録した com.uniterz.app 用の公開 OAuth クライアント。
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ||
  "993533705061-o985ec6s674m6f93b3g1ptjju8rb3kr5.apps.googleusercontent.com";
const googleIosScheme = googleIosClientId.split(".").reverse().join(".");

module.exports = {
  ...base,
  ...(isPreview ? { updates: { enabled: false } } : {}),
  name: isPreview ? "UNITERZ (Dev)" : base.name,
  ios: {
    ...base.ios,
    ...(isPreview ? {} : { scheme: googleIosScheme }),
    bundleIdentifier: isPreview
      ? "com.uniterz.app.dev"
      : "com.uniterz.app",
  },
  android: {
    ...base.android,
    package: isPreview ? "com.uniterz.app.dev" : "com.uniterz.app",
    // FCM（Android プッシュ）。Firebase には com.uniterz.app しか登録していない
    ...(isPreview ? {} : { googleServicesFile: "./google-services.json" }),
    usesCleartextTraffic: isPreview,
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
  },
  extra: {
    ...base.extra,
    ...(isPreview ? {} : { googleIosClientId }),
    ...(isPreview ? { localOnly: true } : {}),
    eas: {
      ...(base.extra?.eas ?? {}),
      projectId: "f5595b90-9704-42b0-8578-bc3585e9de14",
    },
  },
};
