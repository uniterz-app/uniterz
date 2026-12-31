import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useFonts, loadAsync as loadFontsAsync } from "expo-font";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
// パッケージ本体から読むと全ての太さがアプリに入るので、使う太さだけを直接読む
import { Oxanium_600SemiBold } from "@expo-google-fonts/oxanium/600SemiBold";
import { Oxanium_700Bold } from "@expo-google-fonts/oxanium/700Bold";
import { Oxanium_800ExtraBold } from "@expo-google-fonts/oxanium/800ExtraBold";
import { BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue/400Regular";
import { Montserrat_700Bold_Italic } from "@expo-google-fonts/montserrat/700Bold_Italic";
import { AlfaSlabOne_400Regular } from "@expo-google-fonts/alfa-slab-one/400Regular";
import { Rajdhani_700Bold } from "@expo-google-fonts/rajdhani/700Bold";
import { Michroma_400Regular } from "@expo-google-fonts/michroma/400Regular";
import { Orbitron_700Bold } from "@expo-google-fonts/orbitron/700Bold";
import { Orbitron_800ExtraBold } from "@expo-google-fonts/orbitron/800ExtraBold";
import { Audiowide_400Regular } from "@expo-google-fonts/audiowide/400Regular";
import { ChakraPetch_700Bold } from "@expo-google-fonts/chakra-petch/700Bold";
import { Exo2_800ExtraBold } from "@expo-google-fonts/exo-2/800ExtraBold";
import { NotoSansJP_400Regular } from "@expo-google-fonts/noto-sans-jp/400Regular";
import { NotoSansJP_600SemiBold } from "@expo-google-fonts/noto-sans-jp/600SemiBold";
import { NotoSansJP_700Bold } from "@expo-google-fonts/noto-sans-jp/700Bold";
import { NavigationContainer } from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "./src/theme/tokens";
import { FirebaseUserProvider } from "./src/auth/FirebaseUserProvider";
import { NativeLanguageProvider } from "./src/i18n/NativeLanguageProvider";
import { ChineseScriptProviderNative } from "./src/i18n/chineseScriptNative";
import RootNavigator from "./src/navigation/RootNavigator";
import { navigationRef } from "./src/navigation/navigationRef";
import { useNativeShareDeepLinks } from "./src/navigation/useNativeShareDeepLinks";
import { flushPendingShareDeepLink } from "./src/navigation/shareDeepLinkNative";
import AppShellNative from "./src/components/AppShellNative";
import TutorialRestartCoverNative from "./src/features/tutorial/TutorialRestartCoverNative";
import MaintenanceGateNative from "./src/components/MaintenanceGateNative";
import CyberAlertProvider from "./src/components/CyberAlertProvider";
import RootErrorBoundaryNative from "./src/components/RootErrorBoundaryNative";
import AppStoreUpdatePromptNative from "./src/components/AppStoreUpdatePromptNative";
import { APP_MESH_BG_FALLBACK } from "../../lib/app/appMeshBackground";
import { ensureNativeSplashHeld } from "./src/bootstrap/nativeBootSplash";
import { initNativeObservability } from "./src/observability/initNativeObservability";
import { useOtaAutoApplyNative } from "./src/bootstrap/useOtaAutoApplyNative";
import { isLightAppTheme } from "./src/theme/themeColorRuntime";

ensureNativeSplashHeld();
initNativeObservability();

/**
 * Games / タブバー初回に必要な最小セット。
 * NotoSansJP はパッケージが大きく Android で特に遅いので後読み。
 */
const CRITICAL_FONTS = {
  ...MaterialCommunityIcons.font,
  ...MaterialIcons.font,
  BebasNeue_400Regular,
  Montserrat_700Bold_Italic,
  Oxanium_600SemiBold,
  Oxanium_700Bold,
  Oxanium_800ExtraBold,
};

const DEFERRED_FONTS = {
  AlfaSlabOne_400Regular,
  Rajdhani_700Bold,
  Michroma_400Regular,
  Orbitron_700Bold,
  Orbitron_800ExtraBold,
  Audiowide_400Regular,
  ChakraPetch_700Bold,
  Exo2_800ExtraBold,
  NotoSansJP_400Regular,
  NotoSansJP_600SemiBold,
  NotoSansJP_700Bold,
};

export default function App() {
  const [criticalFontsLoaded] = useFonts(CRITICAL_FONTS);

  useEffect(() => {
    ensureNativeSplashHeld();
  }, []);

  useEffect(() => {
    if (!criticalFontsLoaded) return;
    void loadFontsAsync(DEFERRED_FONTS).catch(() => {});
  }, [criticalFontsLoaded]);

  useNativeShareDeepLinks();
  useOtaAutoApplyNative();

  if (!criticalFontsLoaded) return null;

  return (
    <RootErrorBoundaryNative>
    <ChineseScriptProviderNative>
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: APP_MESH_BG_FALLBACK }}>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: "transparent" }}>
        <MaintenanceGateNative>
        <FirebaseUserProvider>
          <NativeLanguageProvider>
          <CyberAlertProvider>
          <AppShellNative>
            <NavigationContainer
              ref={navigationRef}
              onReady={flushPendingShareDeepLink}
              theme={{
                dark: !isLightAppTheme(),
                colors: {
                  primary: colors.accent,
                  background: "transparent",
                  card: "transparent",
                  text: colors.textPrimary,
                  border: colors.borderSubtle,
                  notification: colors.notificationDot,
                },
                fonts: {
                  regular: { fontFamily: "System", fontWeight: "400" },
                  medium: { fontFamily: "System", fontWeight: "500" },
                  bold: { fontFamily: "System", fontWeight: "700" },
                  heavy: { fontFamily: "System", fontWeight: "800" },
                },
              }}
            >
              <RootNavigator />
              <StatusBar
                style={isLightAppTheme() ? "dark" : "light"}
                translucent
                backgroundColor="transparent"
              />
              <TutorialRestartCoverNative />
            </NavigationContainer>
          </AppShellNative>
          <AppStoreUpdatePromptNative />
          </CyberAlertProvider>
          </NativeLanguageProvider>
        </FirebaseUserProvider>
        </MaintenanceGateNative>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </ChineseScriptProviderNative>
    </RootErrorBoundaryNative>
  );
}
