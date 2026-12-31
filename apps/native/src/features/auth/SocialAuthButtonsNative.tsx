/**
 * LOGIN / CREATE ACCOUNT の Apple / Google。
 * ブランドボタンは矩形のまま（ガイドライン）。CyberSlantedTab は触らない。
 */
import { useEffect, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { requireOptionalNativeModule } from "expo-modules-core";
import type { AuthFormCopy } from "@/lib/auth/authFormCopy";
import { AUTH_LANDING } from "./authLandingPalette";
import {
  SocialAuthCancelledError,
  isAppleSignInAvailable,
  googleNativeConfig,
  signInWithAppleNative,
} from "./socialAuthNative";
import type SocialAuthGoogleNative from "./SocialAuthGoogleNative";

function GoogleSignIn(props: ComponentProps<typeof SocialAuthGoogleNative>) {
  const Button = (
    require("./SocialAuthGoogleNative") as {
      default: typeof SocialAuthGoogleNative;
    }
  ).default;
  return <Button {...props} />;
}

function hasExpoWebBrowser(): boolean {
  try {
    return requireOptionalNativeModule("ExpoWebBrowser") != null;
  } catch {
    return false;
  }
}

type Props = {
  copy: AuthFormCopy;
  disabled?: boolean;
  onBusy?: (busy: boolean) => void;
  onError: (message: string) => void;
  onSignedIn?: () => void | Promise<void>;
};

export default function SocialAuthButtonsNative({
  copy,
  disabled = false,
  onBusy,
  onError,
  onSignedIn,
}: Props) {
  const [appleOk, setAppleOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const config = googleNativeConfig();
  const googleConfig = config?.platform === "ios" && !hasExpoWebBrowser() ? null : config;

  useEffect(() => {
    let alive = true;
    void isAppleSignInAvailable().then((ok) => {
      if (alive) setAppleOk(ok);
    });
    return () => {
      alive = false;
    };
  }, []);

  const locked = disabled || busy;

  async function onApple() {
    if (locked) return;
    if (!appleOk) {
      onError(copy.appleUnavailable);
      return;
    }
    setBusy(true);
    onBusy?.(true);
    try {
      await signInWithAppleNative();
      await onSignedIn?.();
    } catch (e) {
      if (!(e instanceof SocialAuthCancelledError)) {
        onError(copy.socialFailed);
      }
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  if (!appleOk && !googleConfig) return null;

  return (
    <View style={styles.root}>
      {appleOk ? (
        <Pressable
          onPress={() => void onApple()}
          disabled={locked}
          style={({ pressed }) => [
            styles.btn,
            styles.apple,
            locked && styles.dim,
            pressed && !locked ? styles.pressed : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={copy.continueApple}
        >
          {busy ? (
            <ActivityIndicator color="#111111" />
          ) : (
            <>
              <MaterialCommunityIcons name="apple" size={20} color="#111111" />
              <Text style={styles.appleLabel}>{copy.continueApple}</Text>
            </>
          )}
        </Pressable>
      ) : null}

      {googleConfig ? (
        <GoogleSignIn
          config={googleConfig}
          copy={copy}
          locked={locked}
          onBusy={(next) => {
            setBusy(next);
            onBusy?.(next);
          }}
          onError={onError}
          onSignedIn={onSignedIn}
        />
      ) : null}

      <View style={styles.orRow}>
        <View style={styles.orLine} />
        <Text style={styles.orText}>{copy.socialOr}</Text>
        <View style={styles.orLine} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
    marginBottom: 2,
  },
  btn: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  apple: {
    backgroundColor: "#f8fafc",
    borderColor: "#f8fafc",
  },
  appleLabel: {
    color: "#111111",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  dim: { opacity: 0.55 },
  pressed: { opacity: 0.86 },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    marginBottom: 2,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: AUTH_LANDING.accentDim,
  },
  orText: {
    color: "rgba(226,232,240,0.55)",
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
});
