import { useMemo, useState } from "react";
import { cyberAlert } from "../../components/cyberAlert";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { auth, db } from "../../lib/firebase";
import type { AuthStackParamList } from "../../navigation/types";
import AuthFormShellNative from "./AuthFormShellNative";
import SocialAuthButtonsNative from "./SocialAuthButtonsNative";
import { mapAuthErrorMessage } from "./authShared";
import SlantCtaNative from "../../ui/SlantCtaNative";
import { bindMeReferralNative } from "../profile/referralApiNative";
import { normalizeReferralInviteCode } from "../../../../../lib/referral/referralInviteCode";
import { authFormCopy } from "@/lib/auth/authFormCopy";
import { suggestEmailTypoFix } from "@/lib/auth/emailDomainCheck";
import { resolveDeviceLocalizedLang } from "../../i18n/resolveDeviceAppLanguage";
import { referralBindUserMessage } from "@/lib/referral/referralBindErrorCopy";

export default function SignupScreenNative() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const route = useRoute<RouteProp<AuthStackParamList, "Signup">>();
  const uiLang = useMemo(() => resolveDeviceLocalizedLang(), []);
  const copy = useMemo(() => authFormCopy(uiLang), [uiLang]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState(
    normalizeReferralInviteCode(route.params?.inviteCode ?? "")
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleSignup() {
    if (submitting) return;
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      cyberAlert(copy.missingInputTitle, copy.missingBoth);
      return;
    }
    if (password.length < 6) {
      cyberAlert(copy.missingInputTitle, copy.weakPassword);
      return;
    }
    const typoFix = suggestEmailTypoFix(normalized);
    if (typoFix) {
      cyberAlert(copy.missingInputTitle, copy.emailTypo.replace("{email}", typoFix));
      return;
    }
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        normalized,
        password
      );
      await setDoc(
        doc(db, "users", cred.user.uid),
        {
          displayName: "",
          bio: "",
          photoURL: cred.user.photoURL ?? "",
          createdAt: serverTimestamp(),
          counts: { posts: 0 },
        },
        { merge: true }
      );
      const code = normalizeReferralInviteCode(inviteCode);
      if (code) {
        try {
          await bindMeReferralNative(code);
        } catch (e: unknown) {
          const errCode = e instanceof Error ? e.message : "";
          const msg = referralBindUserMessage(errCode, uiLang);
          if (msg) cyberAlert(copy.missingInputTitle, msg);
        }
      }
    } catch (e) {
      cyberAlert(copy.authErrorTitle, mapAuthErrorMessage(e, "signup"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFormShellNative
      title="CREATE ACCOUNT"
      footer={
        <View style={styles.footer}>
          <Text style={styles.helperText}>
            {copy.alreadyLead}
            <Text
              style={styles.helperLinkInline}
              onPress={() => navigation.navigate("Login")}
            >
              {" LOGIN"}
            </Text>
          </Text>
        </View>
      }
    >
      <SocialAuthButtonsNative
        copy={copy}
        disabled={submitting}
        onBusy={setSubmitting}
        onError={(message) => cyberAlert(copy.authErrorTitle, message)}
        onSignedIn={async () => {
          const code = normalizeReferralInviteCode(inviteCode);
          if (!code) return;
          try {
            await bindMeReferralNative(code);
          } catch (e: unknown) {
            const errCode = e instanceof Error ? e.message : "";
            const msg = referralBindUserMessage(errCode, uiLang);
            if (msg) cyberAlert(copy.missingInputTitle, msg);
          }
        }}
      />
      <View style={styles.field}>
        <TextInput
          style={styles.input}
          placeholder="Email Address"
          placeholderTextColor="rgba(186,200,210,0.45)"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
      </View>
      <View style={styles.field}>
        <TextInput
          style={styles.input}
          placeholder="Password (6+ characters)"
          placeholderTextColor="rgba(186,200,210,0.45)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      </View>
      <View style={styles.field}>
        <TextInput
          style={styles.input}
          placeholder="Invite code (optional)"
          placeholderTextColor="rgba(186,200,210,0.45)"
          autoCapitalize="characters"
          autoCorrect={false}
          value={inviteCode}
          onChangeText={(t) => setInviteCode(normalizeReferralInviteCode(t))}
        />
      </View>
      <Text style={styles.inviteHint}>
        {copy.inviteHint}
      </Text>
      <SlantCtaNative
        display
        label={submitting ? "Creating..." : "SIGN UP"}
        onPress={handleSignup}
        disabled={submitting}
      />
    </AuthFormShellNative>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(4,10,14,0.72)",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: "#f1f5f9",
    fontSize: 16,
    minHeight: 52,
  },
  inviteHint: {
    marginTop: -4,
    marginBottom: 2,
    paddingHorizontal: 2,
    color: "rgba(186,200,210,0.45)",
    fontSize: 11,
    lineHeight: 15,
  },
  footer: { marginTop: 8, alignItems: "center" },
  helperText: {
    color: "rgba(226,232,240,0.72)",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  helperLinkInline: {
    color: "rgba(0,245,255,0.85)",
    textDecorationLine: "underline",
  },
});
