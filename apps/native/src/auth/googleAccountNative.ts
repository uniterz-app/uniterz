import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
import { demo } from "../lib/networkTarget";

type GoogleAccount = {
  signIn(serverClientId: string): Promise<string | null>;
  clearSession(): Promise<void>;
};

export function androidGoogleAccount() {
  if (demo || Platform.OS !== "android") return null;
  return requireOptionalNativeModule<GoogleAccount>("UniterzGoogleAuth");
}

export async function clearGoogleSession() {
  try {
    await androidGoogleAccount()?.clearSession();
  } catch {
    // 端末側の処理が失敗しても Firebase のログアウトを妨げない。
  }
}
