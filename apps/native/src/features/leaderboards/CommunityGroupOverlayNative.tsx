import { useCallback, useEffect, useMemo, useState } from "react";
import { cyberAlert } from "../../components/cyberAlert";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import type { Language } from "../../../../../lib/i18n/language";
import { t } from "../../../../../lib/i18n/t";
import { APP_MESH_BG_FALLBACK } from "../../../../../lib/app/appMeshBackground";
import GamesPageBackgroundNative from "../background/GamesPageBackgroundNative";
import CommunityGroupDetailViewNative from "./CommunityGroupDetailViewNative";
import type { CommunityGroupListPreview } from "./communityApiNative";
import { communityApiUrl, communityAuthHeader } from "./communityApiNative";
import { invalidateCommunityGroupDetail } from "./communityGroupDetailCacheNative";
import { CommunityModalBackdropNative } from "./CommunityCrtPartsNative";
import { communityPressableTapStyle } from "./communityCrtThemeNative";
import CommunityGroupDetailCardNative, {
  communityGroupOverlayTopInset,
} from "./CommunityGroupDetailCardNative";
import ProfileBackEdgeHandleNative from "../profile/ProfileBackEdgeHandleNative";
import type { OpenPublicProfileWarm } from "../../navigation/navigateToPublicProfileNative";

type Props = {
  visible: boolean;
  groupId: string | null;
  listPreview: CommunityGroupListPreview | null;
  language: Language;
  onClose: () => void;
  onRefreshList?: () => void;
  onOpenProfile?: (
    handle: string,
    groupId: string,
    warm?: OpenPublicProfileWarm
  ) => void;
  getIdToken: () => Promise<string>;
};

export default function CommunityGroupOverlayNative({
  visible,
  groupId,
  listPreview,
  language,
  onClose,
  onRefreshList,
  onOpenProfile,
  getIdToken,
}: Props) {
  const insets = useSafeAreaInsets();
  const topInset = useMemo(() => communityGroupOverlayTopInset(insets.top), [insets.top]);
  const m = t(language);
  const [endConfirmName, setEndConfirmName] = useState("");
  const [endingGroup, setEndingGroup] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [leavingGroup, setLeavingGroup] = useState(false);
  const [headerImageEditing, setHeaderImageEditing] = useState(false);
  const [profileCoverHidden, setProfileCoverHidden] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setProfileCoverHidden(false);
    }, [])
  );

  useEffect(() => {
    if (!visible) {
      setProfileCoverHidden(false);
      setLeaveConfirmOpen(false);
    }
  }, [visible]);

  const confirmEndGroup = useCallback(async () => {
    if (!groupId) return;
    const h = await communityAuthHeader(getIdToken);
    if (!h) return;
    setEndingGroup(true);
    try {
      const res = await fetch(communityApiUrl(`/api/communities/${groupId}/archive`), {
        method: "POST",
        headers: { Authorization: h },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        cyberAlert("", String(json?.error ?? "failed"));
        return;
      }
      cyberAlert("", language === "en" ? "Group ended." : "グループを終了しました。");
      invalidateCommunityGroupDetail(groupId);
      onRefreshList?.();
      onClose();
    } finally {
      setEndingGroup(false);
    }
  }, [groupId, language, onRefreshList, onClose, getIdToken]);

  const confirmLeaveGroup = useCallback(async () => {
    if (!groupId) return;
    const h = await communityAuthHeader(getIdToken);
    if (!h) {
      cyberAlert("", language === "en" ? "Sign in required." : "ログインが必要です。");
      return;
    }
    setLeavingGroup(true);
    try {
      const res = await fetch(communityApiUrl(`/api/communities/${groupId}/leave`), {
        method: "POST",
        headers: { Authorization: h },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        cyberAlert("", String(json?.error ?? "failed"));
        return;
      }
      setLeaveConfirmOpen(false);
      cyberAlert("", language === "en" ? "Left group." : "退会しました。");
      invalidateCommunityGroupDetail(groupId);
      onRefreshList?.();
      onClose();
    } finally {
      setLeavingGroup(false);
    }
  }, [groupId, language, onRefreshList, onClose, getIdToken]);

  if (!visible || !groupId) return null;

  const modalVisible = visible && !profileCoverHidden;
  const backLabel = language === "en" ? "Back" : "戻る";

  return (
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          if (endingGroup || leavingGroup) return;
          if (leaveConfirmOpen) {
            setLeaveConfirmOpen(false);
            return;
          }
          onClose();
        }}
      >
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <View style={styles.overlay}>
            <GamesPageBackgroundNative lite />
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={m.common.close} />
            <ScrollView
              style={styles.scroll}
              scrollEnabled={!headerImageEditing}
              contentContainerStyle={[
                styles.scrollContent,
                { paddingTop: topInset + 4, paddingBottom: insets.bottom + 96 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              <CommunityGroupDetailCardNative>
                <CommunityGroupDetailViewNative
                  groupId={groupId}
                  language={language}
                  listPreview={listPreview}
                  scrollEnabled={false}
                  inDetailCard
                  getIdToken={getIdToken}
                  onSummaryLoaded={(summary) => {
                    setEndConfirmName(summary.name);
                  }}
                  onExitAction={() => {
                    onRefreshList?.();
                    onClose();
                  }}
                  onRequestEndGroup={() => {
                    void confirmEndGroup();
                  }}
                  endingGroup={endingGroup}
                  embedConfirmModals
                  onRequestLeave={() => setLeaveConfirmOpen(true)}
                  onImageUpdated={onRefreshList}
                  onHeaderImageEditingChange={setHeaderImageEditing}
                  onOpenProfile={(handle, warm) => {
                    setProfileCoverHidden(true);
                    onOpenProfile?.(handle, groupId, warm);
                  }}
                />
              </CommunityGroupDetailCardNative>
            </ScrollView>
            <ProfileBackEdgeHandleNative
              onPress={onClose}
              accessibilityLabel={backLabel}
            />

            <LeaveGroupConfirmModalNative
              embedded
              visible={leaveConfirmOpen}
              groupName={endConfirmName || listPreview?.name}
              language={language}
              busy={leavingGroup}
              onCancel={() => {
                if (!leavingGroup) setLeaveConfirmOpen(false);
              }}
              onConfirm={() => void confirmLeaveGroup()}
            />
          </View>
        </SafeAreaProvider>
      </Modal>
  );
}

function LeaveGroupConfirmModalNative({
  visible,
  groupName,
  language,
  busy,
  onCancel,
  onConfirm,
  embedded = false,
}: {
  visible: boolean;
  groupName?: string | null;
  language: Language;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  embedded?: boolean;
}) {
  const title = language === "en" ? "Leave this group?" : "このグループから退会しますか？";
  const body =
    language === "en"
      ? `You will leave "${groupName ?? "this group"}".`
      : `「${groupName ?? "このグループ"}」から退会します。`;

  return (
    <CommunityModalBackdropNative
      embedded={embedded}
      visible={visible}
      onClose={busy ? () => {} : onCancel}
    >
      <Text style={modalStyles.title}>{title}</Text>
      <Text style={modalStyles.body}>{body}</Text>
      <View style={modalStyles.actions}>
        <Pressable disabled={busy} onPress={onCancel} style={({ pressed }) => [modalStyles.cancelBtn, pressed && communityPressableTapStyle(true)]}>
          <Text style={modalStyles.cancelText}>{language === "en" ? "Cancel" : "キャンセル"}</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={onConfirm} style={({ pressed }) => [modalStyles.confirmBtn, pressed && communityPressableTapStyle(true)]}>
          <Text style={modalStyles.confirmText}>{busy ? "…" : language === "en" ? "Leave" : "退会する"}</Text>
        </Pressable>
      </View>
    </CommunityModalBackdropNative>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: APP_MESH_BG_FALLBACK,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 12,
  },
});

const modalStyles = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 10,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    color: "rgba(255,255,255,0.72)",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelText: {
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },
  confirmBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(251,113,133,0.35)",
    backgroundColor: "rgba(244,63,94,0.15)",
    paddingVertical: 10,
    alignItems: "center",
  },
  confirmText: {
    color: "rgba(254,205,211,0.95)",
    fontWeight: "700",
  },
});
