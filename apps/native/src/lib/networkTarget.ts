import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
import { localTarget } from "./localPolicy";

const android = Platform.OS === "android";
const config = Constants.expoConfig;
const nativeId = requireOptionalNativeModule<{ applicationId?: string }>("ExpoApplication")?.applicationId;
const configuredId = android ? config?.android?.package : config?.ios?.bundleIdentifier;
export const demo = localTarget(
  __DEV__,
  config?.extra?.localOnly === true || process.env.EXPO_PUBLIC_LOCAL_ONLY === "1" ||
    configuredId === "com.uniterz.app.dev",
  nativeId ?? configuredId ?? null,
  android
);
export const configuredApi = demo?.api ?? process.env.EXPO_PUBLIC_UNITERZ_API_BASE_URL;
