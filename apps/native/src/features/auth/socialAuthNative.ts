import { demo } from "../../lib/networkTarget";
/**
 * Sign in with Apple / Google → Firebase Auth。
 * 新規なら users/{uid} を init。キャンセルは SocialAuthCancelledError。
 */
import Constants from "expo-constants";
import { androidGoogleAccount } from "../../auth/googleAccountNative";
import { Platform } from "react-native";
import {
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth } from "../../lib/firebase";
import { initNewUserDocNative } from "./initNewUserDocNative";

export type SocialAuthResult = {
  user: User;
  isNewUser: boolean;
};

export class SocialAuthCancelledError extends Error {
  constructor() {
    super("cancelled");
    this.name = "SocialAuthCancelledError";
  }
}

export type GoogleNativeConfig =
  | { platform: "ios"; clientId: string; redirectUri: string }
  | { platform: "android"; serverClientId: string };

export function googleNativeConfig(): GoogleNativeConfig | null {
  if (demo) return null;
  if (Platform.OS === "android") {
    // Android では署名とパッケージ名でアプリを識別し、ID トークンの宛先に Web 用 ID を指定する。
    if (!androidGoogleAccount()) return null;
    const serverClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
      "993533705061-d4545lfbb3q76kbc3bpbje40jr541l6e.apps.googleusercontent.com";
    return { platform: "android", serverClientId };
  }
  if (Platform.OS !== "ios") return null;
  const clientId: unknown = Constants.expoConfig?.extra?.googleIosClientId;
  if (typeof clientId !== "string" || !/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId)) return null;
  const scheme = clientId.split(".").reverse().join(".");
  return { platform: "ios", clientId, redirectUri: scheme + ":/oauthredirect" };
}

function loadAppleAuthentication(): typeof import("expo-apple-authentication") | null {
  try {
    return require("expo-apple-authentication") as typeof import("expo-apple-authentication");
  } catch {
    return null;
  }
}

function loadCrypto(): typeof import("expo-crypto") | null {
  try {
    return require("expo-crypto") as typeof import("expo-crypto");
  } catch {
    return null;
  }
}

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (demo || Platform.OS !== "ios") return false;
  try {
    const apple = loadAppleAuthentication();
    if (!apple) return false;
    return await apple.isAvailableAsync();
  } catch {
    return false;
  }
}

function randomNonce(bytes = 16): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let out = "";
  for (let i = 0; i < bytes * 2; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)]!;
  }
  return out;
}

function isNewFirebaseUser(user: User, flagged?: boolean | null): boolean {
  if (flagged === true) return true;
  if (flagged === false) return false;
  const created = user.metadata.creationTime;
  const last = user.metadata.lastSignInTime;
  return Boolean(created && last && created === last);
}

function appleDisplayName(
  fullName: { givenName?: string | null; familyName?: string | null } | null | undefined
): string {
  if (!fullName) return "";
  return [fullName.givenName, fullName.familyName]
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter(Boolean)
    .join(" ");
}

async function finishSocialUser(
  user: User,
  opts: { isNewUser: boolean; displayName?: string; photoURL?: string | null }
): Promise<SocialAuthResult> {
  const name = opts.displayName?.trim() || "";
  if (opts.isNewUser) {
    if (name && !user.displayName) {
      await updateProfile(user, { displayName: name }).catch(() => undefined);
    }
    await initNewUserDocNative(
      user.uid,
      opts.photoURL ?? user.photoURL,
      name || user.displayName
    );
  }
  return { user, isNewUser: opts.isNewUser };
}

export async function signInWithAppleNative(): Promise<SocialAuthResult> {
  const available = await isAppleSignInAvailable();
  if (!available) {
    throw new Error("apple_unavailable");
  }
  const rawNonce = randomNonce();
  const crypto = loadCrypto();
  const appleAuth = loadAppleAuthentication();
  if (!crypto || !appleAuth) {
    throw new Error("apple_unavailable");
  }
  const hashedNonce = await crypto.digestStringAsync(
    crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce
  );
  let apple;
  try {
    apple = await appleAuth.signInAsync({
      requestedScopes: [
        appleAuth.AppleAuthenticationScope.FULL_NAME,
        appleAuth.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (e) {
    const code = (e as { code?: string } | undefined)?.code ?? "";
    if (code === "ERR_REQUEST_CANCELED" || code === "ERR_CANCELED") {
      throw new SocialAuthCancelledError();
    }
    throw e;
  }
  if (!apple.identityToken) {
    throw new Error("apple_no_token");
  }
  const provider = new OAuthProvider("apple.com");
  const credential = provider.credential({
    idToken: apple.identityToken,
    rawNonce,
  });
  const cred = await signInWithCredential(auth, credential);
  return finishSocialUser(cred.user, {
    isNewUser: isNewFirebaseUser(cred.user),
    displayName: appleDisplayName(apple.fullName),
    photoURL: cred.user.photoURL,
  });
}

export async function signInWithGoogleIdTokenNative(
  idToken: string
): Promise<SocialAuthResult> {
  const credential = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credential);
  return finishSocialUser(cred.user, {
    isNewUser: isNewFirebaseUser(cred.user),
    displayName: cred.user.displayName ?? "",
    photoURL: cred.user.photoURL,
  });
}
