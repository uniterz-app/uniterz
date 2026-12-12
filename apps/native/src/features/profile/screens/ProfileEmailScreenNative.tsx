import { useState } from "react";
import { cyberAlert } from "../../../components/cyberAlert";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import LegalPageLayoutNative from "../../legal/LegalPageLayoutNative";
import SlantCtaNative from "../../../ui/SlantCtaNative";
import { auth } from "../../../lib/firebase";
import { useNativeUserLanguageFromAuth } from "../../../hooks/useNativeUserLanguage";
import { resolveLocalizedLang } from "../../../../../../lib/i18n/localize";
import { changeEmailUiCopy } from "../../../../../../lib/settings/changeEmailUiCopy";

function authCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    return String((error as { code: unknown }).code);
  }
  return "";
}

export default function ProfileEmailScreenNative() {
  const navigation = useNavigation();
  const { language } = useNativeUserLanguageFromAuth();
  const lang = resolveLocalizedLang(language);
  const labels = changeEmailUiCopy(lang);
  const currentEmail = auth.currentUser?.email ?? "";
  const [next, setNext] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [sentOpen, setSentOpen] = useState(false);

  async function handleSend() {
    const user = auth.currentUser;
    const email = next.trim().toLowerCase();
    if (!user?.email) return;
    if (!email.includes("@") || !email.includes(".")) {
      cyberAlert("", labels.invalid);
      return;
    }
    if (email === user.email.toLowerCase()) {
      cyberAlert("", labels.same);
      return;
    }
    setSaving(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, cred);
      await verifyBeforeUpdateEmail(user, email);
      setSentOpen(true);
    } catch (error) {
      const code = authCode(error);
      if (code === "auth/email-already-in-use") cyberAlert("", labels.taken);
      else if (code === "auth/invalid-email") cyberAlert("", labels.invalid);
      else if (
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential"
      ) {
        cyberAlert("", labels.badPassword);
      } else cyberAlert("", labels.err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <LegalPageLayoutNative title="EMAIL" description={labels.description}>
      <View style={styles.formCard}>
        <Text style={styles.label}>{labels.current}</Text>
        <Text style={styles.current}>{currentEmail}</Text>
        <Text style={styles.label}>{labels.next}</Text>
        <TextInput
          style={styles.input}
          value={next}
          onChangeText={setNext}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholderTextColor="rgba(255,255,255,0.35)"
        />
        <Text style={styles.label}>{labels.password}</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          placeholderTextColor="rgba(255,255,255,0.35)"
        />
        <View style={styles.ctaWrap}>
          <SlantCtaNative
            label={saving ? labels.sending : labels.send}
            variant="accent"
            onPress={() => void handleSend()}
            disabled={saving}
          />
        </View>
      </View>
      <Modal
        visible={sentOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSentOpen(false);
          navigation.goBack();
        }}
      >
        <Pressable style={styles.backdrop}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sentTitle}>{labels.sentTitle}</Text>
            <Text style={styles.sentBody}>{labels.sentBody}</Text>
            <Pressable
              onPress={() => {
                setSentOpen(false);
                navigation.goBack();
              }}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Text style={styles.closeText}>{labels.sentClose}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </LegalPageLayoutNative>
  );
}

const styles = StyleSheet.create({
  formCard: { gap: 8 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.75)",
    marginTop: 4,
  },
  current: { fontSize: 14, color: "#fff" },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: "rgba(0, 245, 255, 0.28)",
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: "#fff",
    fontSize: 14,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  ctaWrap: { marginTop: 12 },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.7)",
    padding: 16,
  },
  sheet: {
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.55)",
    backgroundColor: "#0a0a0c",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sentTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  sentBody: {
    marginTop: 10,
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
    lineHeight: 20,
  },
  closeBtn: {
    marginTop: 16,
    alignSelf: "flex-end",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#00F5FF",
  },
  closeBtnPressed: { opacity: 0.8 },
  closeText: { color: "#050508", fontSize: 13, fontWeight: "800" },
});
