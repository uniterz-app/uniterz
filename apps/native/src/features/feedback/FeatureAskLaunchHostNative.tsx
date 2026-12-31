import { configuredApi } from "../../lib/networkTarget";
/**
 * 起動時に 1 回だけ、機能の要望を聞く。
 * 送ったあとも「今はしない」のあとも、同じアカウントには出さない。
 * 届いた文はお問い合わせの要望として管理画面に入る。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import { useNativeUserPlan } from "../../hooks/useNativeUserPlan";
import { useNativeLanguage } from "../../i18n/NativeLanguageProvider";
import { colors } from "../../theme/tokens";
import { JP_400, JP_700, OXANIUM_700 } from "../profile/reports/reportThemeNative";
import { L, resolveLocalizedLang } from "../../../../../lib/i18n/localize";
import {
  claimLaunchPromptSlot,
  isLaunchPromptSlotFree,
  releaseLaunchPromptSlot,
  subscribeLaunchPromptSlotFree,
} from "../../../../../lib/launch/launchPromptSlot";
import { getTutorialWelcomeChromeHidden } from "../../../../../lib/tutorial/tutorialWelcomeChrome";
import { UNIT_EARN_LAUNCH_DELAY_MS } from "../../../../../lib/units/unitEarnLaunchSummary";

const SLOT_ID = "feature-ask-launch";
const SEEN_PREFIX = "uniterz.featureAsk.v1";
const SHOW_AFTER_MS = UNIT_EARN_LAUNCH_DELAY_MS + 1600;
const API_BASE = configuredApi?.replace(/\/$/, "") ?? "";

function seenKey(uid: string): string {
  return `${SEEN_PREFIX}.${uid}`;
}

export default function FeatureAskLaunchHostNative() {
  const { fUser } = useFirebaseUser();
  const uid = fUser?.uid ?? "";
  const { isPro } = useNativeUserPlan(uid);
  const { language } = useNativeLanguage();
  const lang = resolveLocalizedLang(language);
  const [open, setOpen] = useState(false);
  const [idea, setIdea] = useState("");
  const [proIdea, setProIdea] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const claimedRef = useRef(false);
  const dismissedRef = useRef(false);

  const release = useCallback(() => {
    if (!claimedRef.current) return;
    claimedRef.current = false;
    releaseLaunchPromptSlot(SLOT_ID);
  }, []);

  useEffect(() => {
    if (!uid) return;
    dismissedRef.current = false;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let unsub = () => {};

    const arm = () => {
      if (cancelled || claimedRef.current || dismissedRef.current) return;
      if (!isLaunchPromptSlotFree() || getTutorialWelcomeChromeHidden()) return;
      if (!claimLaunchPromptSlot(SLOT_ID)) return;
      claimedRef.current = true;
      timer = setTimeout(() => {
        if (cancelled || getTutorialWelcomeChromeHidden()) {
          release();
          return;
        }
        setOpen(true);
      }, SHOW_AFTER_MS);
    };

    void AsyncStorage.getItem(seenKey(uid)).then((seen) => {
      if (cancelled) return;
      if (seen) {
        dismissedRef.current = true;
        return;
      }
      unsub = subscribeLaunchPromptSlotFree(arm);
      arm();
    });
    return () => {
      cancelled = true;
      unsub();
      if (timer) clearTimeout(timer);
      release();
    };
  }, [uid, release]);

  const finish = useCallback(
    async (value: "sent" | "skipped") => {
      dismissedRef.current = true;
      setOpen(false);
      if (uid) await AsyncStorage.setItem(seenKey(uid), value).catch(() => undefined);
      release();
    },
    [release, uid]
  );

  const copy = {
    thanks: L(lang, {
      ja: "アプリを使ってくれて\nありがとうございます",
      en: "Thanks for using Uniterz",
    }),
    ask: L(lang, {
      ja: "Uniterz にどんな機能があったらいいですか？",
      en: "What would you like Uniterz to have?",
    }),
    idea: L(lang, {
      ja: "あったらいい機能、直してほしいところ",
      en: "A feature you want, or something to fix",
    }),
    proAsk: L(lang, {
      ja: "Pro の機能として追加してほしいものはありますか？",
      en: "Anything you want added as a Pro feature?",
    }),
    send: L(lang, { ja: "送る", en: "Send" }),
    later: L(lang, { ja: "今はしない", en: "Not now" }),
    short: L(lang, {
      ja: "10文字以上で書いてください",
      en: "Write at least 10 characters",
    }),
    fail: L(lang, {
      ja: "送れませんでした。しばらくしてからもう一度",
      en: "Couldn't send. Try again in a moment",
    }),
  };

  async function send() {
    const general = idea.trim();
    const pro = proIdea.trim();
    const message = [
      general ? `アプリ全般:\n${general}` : "",
      isPro && pro ? `Pro:\n${pro}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    if (message.length < 10) {
      setError(copy.short);
      return;
    }
    if (!fUser || !API_BASE) {
      setError(copy.fail);
      return;
    }
    setSending(true);
    setError("");
    try {
      const token = await fUser.getIdToken();
      const res = await fetch(`${API_BASE}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: "feature",
          message,
          deviceKind: Platform.OS === "ios" ? "apple" : "google_play",
          fromPath: "/feature-ask",
          appVariant: "mobile",
          userDisplayName: fUser.displayName ?? undefined,
        }),
      });
      if (!res.ok) {
        setError(copy.fail);
        return;
      }
      await finish("sent");
    } catch {
      setError(copy.fail);
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => void finish("skipped")}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.scrim} onPress={() => void finish("skipped")} />
        <View style={styles.sheet}>
          <View style={styles.skewLabel}>
            <Text style={styles.skewLabelText}>FEEDBACK</Text>
          </View>
          <Text style={styles.thanks}>{copy.thanks}</Text>
          <Text style={styles.ask}>{copy.ask}</Text>
          <TextInput
            value={idea}
            onChangeText={setIdea}
            placeholder={copy.idea}
            placeholderTextColor="rgba(226,232,240,0.62)"
            style={styles.input}
            multiline
            maxLength={2000}
          />
          {isPro ? (
            <TextInput
              value={proIdea}
              onChangeText={setProIdea}
              placeholder={copy.proAsk}
              placeholderTextColor="rgba(226,232,240,0.62)"
              style={styles.input}
              multiline
              maxLength={2000}
            />
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable disabled={sending} onPress={() => void finish("skipped")} hitSlop={8}>
              <Text style={styles.later}>{copy.later}</Text>
            </Pressable>
            <Pressable
              style={[styles.sendSkew, sending ? styles.sendBusy : null]}
              disabled={sending}
              onPress={() => void send()}
            >
              <Text style={styles.sendText}>{copy.send}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    backgroundColor: "#070b10",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,245,255,0.7)",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 10,
  },
  skewLabel: {
    alignSelf: "flex-start",
    backgroundColor: colors.accentCyan,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ skewX: "-10deg" }],
  },
  skewLabelText: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 1.6,
    color: "#061016",
    transform: [{ skewX: "10deg" }],
  },
  thanks: {
    fontFamily: JP_700,
    color: colors.textPrimary,
    fontSize: 20,
    lineHeight: 28,
  },
  ask: {
    fontFamily: JP_400,
    color: "rgba(244,247,255,0.78)",
    fontSize: 13,
    lineHeight: 20,
    marginTop: -4,
  },
  input: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.35)",
    backgroundColor: "rgba(8,17,22,0.9)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontFamily: JP_400,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  error: {
    fontFamily: JP_400,
    color: "#ffb4b4",
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sendSkew: {
    backgroundColor: colors.accentCyan,
    minHeight: 42,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ skewX: "-10deg" }],
  },
  sendBusy: { opacity: 0.6 },
  sendText: {
    fontFamily: OXANIUM_700,
    color: "#061016",
    fontSize: 14,
    letterSpacing: 1.4,
    transform: [{ skewX: "10deg" }],
  },
  later: {
    fontFamily: JP_400,
    color: "rgba(244,247,255,0.7)",
    fontSize: 13,
  },
});
