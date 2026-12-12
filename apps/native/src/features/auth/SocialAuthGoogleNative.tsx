/**
 * Google ログイン。expo-web-browser が開発ビルドに入っているときだけ読み込む。
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import type { AuthFormCopy } from "@/lib/auth/authFormCopy";
import {
  SocialAuthCancelledError,
  googleAndroidClientId,
  googleIosClientId,
  googleWebClientId,
  signInWithGoogleIdTokenNative,
} from "./socialAuthNative";

WebBrowser.maybeCompleteAuthSession();

type Props = {
  copy: AuthFormCopy;
  locked: boolean;
  onBusy: (busy: boolean) => void;
  onError: (message: string) => void;
  onSignedIn?: () => void | Promise<void>;
};

export default function SocialAuthGoogleNative({
  copy,
  locked,
  onBusy,
  onError,
  onSignedIn,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [request, response, promptGoogle] = Google.useIdTokenAuthRequest({
    clientId: googleWebClientId(),
    iosClientId: googleIosClientId() || undefined,
    androidClientId: googleAndroidClientId() || undefined,
    webClientId: googleWebClientId(),
  });

  useEffect(() => {
    if (response?.type !== "success") {
      if (response?.type === "error") {
        setBusy(false);
        onBusy(false);
        onError(copy.socialFailed);
      }
      return;
    }
    const idToken = response.params.id_token;
    if (typeof idToken !== "string" || !idToken) {
      setBusy(false);
      onBusy(false);
      onError(copy.socialFailed);
      return;
    }
    void (async () => {
      try {
        await signInWithGoogleIdTokenNative(idToken);
        await onSignedIn?.();
      } catch (e) {
        if (!(e instanceof SocialAuthCancelledError)) {
          onError(copy.socialFailed);
        }
      } finally {
        setBusy(false);
        onBusy(false);
      }
    })();
  }, [copy.socialFailed, onBusy, onError, onSignedIn, response]);

  async function onGoogle() {
    if (locked || busy || !request) return;
    setBusy(true);
    onBusy(true);
    try {
      const result = await promptGoogle();
      if (result.type !== "success") {
        setBusy(false);
        onBusy(false);
      }
    } catch {
      setBusy(false);
      onBusy(false);
      onError(copy.socialFailed);
    }
  }

  const dim = locked || busy || !request;

  return (
    <Pressable
      onPress={() => void onGoogle()}
      disabled={dim}
      style={({ pressed }) => [
        styles.btn,
        dim && styles.dim,
        pressed && !dim ? styles.pressed : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel={copy.continueGoogle}
    >
      {busy ? (
        <ActivityIndicator color="#f8fafc" />
      ) : (
        <>
          <MaterialCommunityIcons name="google" size={18} color="#f8fafc" />
          <Text style={styles.label}>{copy.continueGoogle}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
    backgroundColor: "rgba(8, 14, 20, 0.92)",
    borderColor: "rgba(248,250,252,0.22)",
  },
  label: {
    color: "#f8fafc",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  dim: { opacity: 0.55 },
  pressed: { opacity: 0.86 },
});
