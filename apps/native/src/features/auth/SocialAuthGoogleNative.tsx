import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { androidGoogleAccount } from "../../auth/googleAccountNative";
import type { AuthFormCopy } from "@/lib/auth/authFormCopy";
import { signInWithGoogleIdTokenNative, type GoogleNativeConfig } from "./socialAuthNative";

type Props = {
  config: GoogleNativeConfig;
  copy: AuthFormCopy;
  locked: boolean;
  onBusy: (busy: boolean) => void;
  onError: (message: string) => void;
  onSignedIn?: () => void | Promise<void>;
};

export default function SocialAuthGoogleNative({
  config,
  copy,
  locked,
  onBusy,
  onError,
  onSignedIn,
}: Props) {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  // 1回のタップで開始した認証だけを処理し、再描画時に結果を再送しない。
  async function onGoogle() {
    if (locked || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    onBusy(true);
    let stage = "G1";
    try {
      let idToken: string | null | undefined;
      if (config.platform === "android") {
        const account = androidGoogleAccount();
        if (!account) throw new Error("google_unavailable");
        idToken = await account.signIn(config.serverClientId);
        if (idToken === null) return;
      } else {
        const { AuthRequest, exchangeCodeAsync, ResponseType } =
          require("expo-auth-session") as typeof import("expo-auth-session");
        const { discovery } =
          require("expo-auth-session/providers/google") as typeof import("expo-auth-session/providers/google");
        const { clientId, redirectUri } = config;
        const request = new AuthRequest({
          clientId, redirectUri,
          responseType: ResponseType.Code,
          scopes: ["openid", "profile", "email"],
          usePKCE: true,
        });
        const result = await request.promptAsync(discovery);
        if (result.type === "cancel" || result.type === "dismiss") return;
        if (result.type !== "success" || !result.params.code || !request.codeVerifier) {
          onError(copy.socialFailed + " (G1)");
          return;
        }
        stage = "G2";
        const exchanged = await exchangeCodeAsync({
          clientId, redirectUri,
          code: result.params.code,
          extraParams: { code_verifier: request.codeVerifier },
        }, discovery);
        idToken = exchanged.idToken;
      }
      if (!idToken) {
        onError(copy.socialFailed + " (G2)");
        return;
      }
      stage = "G3";
      await signInWithGoogleIdTokenNative(idToken);
      stage = "G4";
      await onSignedIn?.();
    } catch {
      // 問い合わせ用に失敗した段階だけ伝え、認証情報やメールは出さない。
      onError(copy.socialFailed + " (" + stage + ")");
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusy(false);
    }
  }

  const dim = locked || busy;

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
