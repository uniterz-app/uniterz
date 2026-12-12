/**
 * Web `/mobile/admin/inbox` 相当 — 機能リクエスト / 問い合わせの一覧
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { doc, updateDoc } from "firebase/firestore";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import MobilePageShell from "../profile/mobileScreens/MobilePageShell";
import { db } from "../../lib/firebase";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import { useNativeUserLanguage } from "../../hooks/useNativeUserLanguage";
import { useIsAdminNative } from "./useIsAdminNative";
import {
  adminContactTypeLabel,
  formatAdminInboxDate,
  isAdminContactUnread,
  matchesAdminInboxKind,
  parseAdminContactRow,
  type AdminContactRow,
} from "../../../../../lib/admin/adminInbox";
import type { ProfileStackParamList } from "../../navigation/types";

export default function AdminInboxScreenNative() {
  const route = useRoute<RouteProp<ProfileStackParamList, "AdminInbox">>();
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { fUser } = useFirebaseUser();
  const { isAdmin, loading: adminLoading } = useIsAdminNative();
  const { language } = useNativeUserLanguage(fUser?.uid);
  const isJa = language === "ja";
  const kind = route.params.kind;
  const isFeature = kind === "feature";
  const [items, setItems] = useState<AdminContactRow[]>([]);
  const [ready, setReady] = useState(false);
  const [handledTab, setHandledTab] = useState(false);

  useEffect(() => {
    if (adminLoading) return;
    if (!isAdmin) {
      setReady(true);
      return;
    }
    const q = query(
      collection(db, "contacts"),
      orderBy("createdAt", "desc"),
      limit(200)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: AdminContactRow[] = [];
        snap.forEach((docSnap) => {
          rows.push(
            parseAdminContactRow(
              docSnap.id,
              docSnap.data() as Record<string, unknown>
            )
          );
        });
        setItems(rows);
        setReady(true);
      },
      () => setReady(true)
    );
    return () => unsub();
  }, [adminLoading, isAdmin]);

  const ofKind = useMemo(
    () => items.filter((c) => matchesAdminInboxKind(c.type, kind)),
    [items, kind]
  );
  const openCount = ofKind.filter((c) => !c.handled).length;
  const handledCount = ofKind.length - openCount;
  const visible = isFeature
    ? ofKind.filter((c) => c.handled === handledTab)
    : ofKind;

  const title = isFeature ? "REQUESTS" : "INBOX";
  const subtitle = isFeature
    ? isJa
      ? "ユーザーから届いた機能リクエストです。開くと既読になります。対応したらチェックを付けます。"
      : "Feature requests from users. Opening marks them as read. Check the box when handled."
    : isJa
      ? "ユーザーから届いた問い合わせです。開くと既読になります。対応したらチェックを付けます。"
      : "Inquiries from users. Opening marks them as read. Check the box when handled.";
  const empty = !isFeature
    ? isJa
      ? "問い合わせはまだありません"
      : "No inquiries yet"
    : ofKind.length === 0
      ? isJa
        ? "機能リクエストはまだありません"
        : "No feature requests yet"
      : handledTab
        ? isJa
          ? "対応済みはまだありません"
          : "Nothing handled yet"
        : isJa
          ? "未対応はありません"
          : "Nothing open";

  return (
    <MobilePageShell
      eyebrow="ADMIN"
      title={title}
      subtitle={subtitle}
      onClose={() => navigation.goBack()}
    >
      <View style={styles.body}>
      {isFeature ? (
        <View style={styles.tabs}>
          {(
            [
              { on: false, label: isJa ? "未対応" : "Open", count: openCount },
              { on: true, label: isJa ? "対応" : "Handled", count: handledCount },
            ] as const
          ).map((tab) => {
            const selected = handledTab === tab.on;
            return (
              <Pressable
                key={tab.label}
                onPress={() => setHandledTab(tab.on)}
                style={[styles.tab, selected && styles.tabOn]}
              >
                <Text style={[styles.tabLabel, selected && styles.tabLabelOn]}>
                  {tab.label} {tab.count}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <ScrollView style={styles.list} contentContainerStyle={styles.listPad}>
        {!ready ? (
          <Text style={styles.muted}>{isJa ? "読み込み中…" : "Loading…"}</Text>
        ) : visible.length === 0 ? (
          <Text style={styles.muted}>{empty}</Text>
        ) : (
          visible.map((c) => {
            const unread = isAdminContactUnread(c.status);
            return (
              <Pressable
                key={c.id}
                onPress={() =>
                  navigation.navigate("AdminInboxDetail", { id: c.id, kind })
                }
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
              >
                <View style={styles.cardHead}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: c.handled }}
                    onPress={() => {
                      void updateDoc(doc(db, "contacts", c.id), {
                        handled: !c.handled,
                      });
                    }}
                    style={[styles.check, c.handled && styles.checkOn]}
                  >
                    <Text style={styles.checkMark}>{c.handled ? "✓" : ""}</Text>
                  </Pressable>
                  <Text style={styles.cardTitle}>
                    {adminContactTypeLabel(c.type, isJa ? "ja" : "en")}
                  </Text>
                  <Text style={styles.handledLabel}>
                    {c.handled
                      ? isJa
                        ? "対応した"
                        : "Handled"
                      : isJa
                        ? "未対応"
                        : "Open"}
                  </Text>
                  {unread ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.cardBody} numberOfLines={2}>
                  {c.message}
                </Text>
                {c.email ? <Text style={styles.meta}>{c.email}</Text> : null}
                {c.userDisplayName ? (
                  <Text style={styles.meta}>@{c.userDisplayName}</Text>
                ) : null}
                {c.deviceModel ? (
                  <Text style={styles.meta}>{c.deviceModel}</Text>
                ) : null}
                <Text style={styles.meta}>
                  {formatAdminInboxDate(c.createdAtMs, isJa ? "ja" : "en")}
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
      </View>
    </MobilePageShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  list: { flex: 1 },
  tabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.45)",
    borderRadius: 8,
  },
  tabOn: { backgroundColor: "#00F5FF", borderColor: "#00F5FF" },
  tabLabel: { color: "#00F5FF", fontSize: 13, fontWeight: "700" },
  tabLabelOn: { color: "#050508" },
  listPad: { padding: 16, paddingBottom: 48, gap: 12 },
  muted: { color: "rgba(255,255,255,0.45)", fontSize: 13 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.04)",
    padding: 16,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { borderColor: "#00F5FF", backgroundColor: "rgba(0,245,255,0.16)" },
  checkMark: { color: "#00F5FF", fontSize: 14, fontWeight: "700" },
  cardTitle: { color: "#fff", fontSize: 14, fontWeight: "700", flex: 1 },
  handledLabel: { color: "rgba(255,255,255,0.55)", fontSize: 11 },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#ef4444",
  },
  cardBody: { marginTop: 6, color: "rgba(255,255,255,0.72)", fontSize: 12, lineHeight: 18 },
  meta: { marginTop: 6, color: "rgba(255,255,255,0.38)", fontSize: 11 },
});
