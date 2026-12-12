/**
 * 予想完了直後のスポンサー案内。2K Mobile などの掲載イメージ用。
 * 本番の予想送信にはまだ繋がない。
 */
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { nativeBlurViewExtraProps } from "../../../ui/nativeBlurProps";
import { UNITERZ_LOGO_FLAT_ASSET } from "../../../../../../lib/units/uniterzLogoFlat";
import { JP_400, JP_600, JP_700, OXANIUM_700 } from "../../profile/reports/reportThemeNative";

const LOGO_FLAT = require("../../../../assets/brand/uniterz-logo-flat.png");
const HERO_2K = require("../../../../assets/ads/nba-2k-mobile-hero.jpg");

export type PostPredictSponsorAdCopy = {
  hero: ImageSourcePropType;
  heroLabel: string;
  title: string;
  body: string;
  cta: string;
  heroResizeMode?: "cover" | "contain";
  ctaBackground?: string;
  ctaLabelColor?: string;
  /** Topps など。ボタンをプリズム、枠をカードの縁にする */
  cardChrome?: boolean;
};

const DEFAULT_2K: PostPredictSponsorAdCopy = {
  hero: HERO_2K,
  heroLabel: "NBA 2K Mobile（掲載例）",
  title: "予想の次は、自分でプレイ。",
  body: "NBA 2K Mobileは無料で遊べます。夢のチームを作ろう。",
  cta: "無料で今すぐプレイ",
};

const LOGO_W = 108;
const LOGO_H = (LOGO_W * UNITERZ_LOGO_FLAT_ASSET.height) / UNITERZ_LOGO_FLAT_ASSET.width;
const LOGO_GAP_PAD = 10;
const FRAME_BORDER = "rgba(232, 141, 58, 0.45)";
const BALL_ORANGE = "#E24B12";

type Props = {
  visible: boolean;
  onCta: () => void;
  onClose: () => void;
  ad?: PostPredictSponsorAdCopy;
};

export default function PostPredictSponsorModalNative({
  visible,
  onCta,
  onClose,
  ad = DEFAULT_2K,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.root}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="閉じる"
      >
        {(Platform.OS === "ios" || Platform.OS === "android") && (
          <BlurView
            pointerEvents="none"
            style={StyleSheet.absoluteFillObject}
            tint="dark"
            intensity={Platform.OS === "ios" ? 28 : 22}
            {...nativeBlurViewExtraProps()}
          />
        )}
        <View style={styles.scrim} pointerEvents="none" />

        <Pressable
          style={styles.cardWrap}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.glass}>
            {(Platform.OS === "ios" || Platform.OS === "android") && (
              <BlurView
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
                tint="dark"
                intensity={Platform.OS === "ios" ? 46 : 32}
                {...nativeBlurViewExtraProps()}
              />
            )}
            <View pointerEvents="none" style={styles.glassTint} />

            <View style={styles.content}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="閉じる"
                onPress={onClose}
                hitSlop={10}
                style={styles.closeBtn}
              >
                <MaterialCommunityIcons name="close" size={22} color="rgba(255,255,255,0.72)" />
              </Pressable>

              <Text style={styles.doneKicker}>POSTED</Text>
              <Text style={styles.doneTitle}>予想が完了しました！</Text>
              <Text style={styles.doneSub}>試合開始をお楽しみに</Text>

              <View style={[styles.sponsorCard, ad.cardChrome ? styles.sponsorCardChrome : null]}>
                {ad.cardChrome ? <View pointerEvents="none" style={styles.chromeInset} /> : null}
                <Text style={styles.sponsored}>SPONSORED</Text>
                <View style={styles.heroWrap}>
                  <Image
                    source={ad.hero}
                    style={styles.hero}
                    resizeMode={ad.heroResizeMode ?? "cover"}
                    accessibilityLabel={ad.heroLabel}
                  />
                </View>
                <Text style={styles.mediaNote}>
                  一例です。他の画像や動画を流すこともできます。
                </Text>
                <Text style={styles.adTitle}>{ad.title}</Text>
                <Text style={styles.adBody}>{ad.body}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={ad.cta}
                  onPress={onCta}
                  style={({ pressed }) => [
                    ad.cardChrome ? styles.ctaChrome : styles.cta,
                    !ad.cardChrome && ad.ctaBackground
                      ? { backgroundColor: ad.ctaBackground }
                      : null,
                    pressed && styles.pressed,
                  ]}
                >
                  {ad.cardChrome ? (
                    <LinearGradient
                      colors={["#f4f7ff", "#9fd4ff", "#e8c4ff", "#ffe7a3", "#f7fbff"]}
                      locations={[0, 0.28, 0.52, 0.74, 1]}
                      start={{ x: 0, y: 0.2 }}
                      end={{ x: 1, y: 0.8 }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.ctaLabel,
                      ad.cardChrome ? styles.ctaLabelChrome : null,
                      !ad.cardChrome && ad.ctaLabelColor ? { color: ad.ctaLabelColor } : null,
                    ]}
                  >
                    {ad.cta}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="とじる"
                onPress={onClose}
                style={styles.laterBtn}
              >
                <Text style={styles.laterText}>とじる</Text>
              </Pressable>
            </View>
          </View>

          <View pointerEvents="none" style={styles.frameSidesBottom} />
          <View pointerEvents="none" style={styles.frameTopRow}>
            <View style={styles.frameTopLine} />
            <View style={{ width: LOGO_W + LOGO_GAP_PAD * 2 }} />
            <View style={styles.frameTopLine} />
          </View>
          <View pointerEvents="none" style={styles.logoOnLine}>
            <Image
              source={LOGO_FLAT}
              style={{ width: LOGO_W, height: LOGO_H, tintColor: "#ffffff" }}
              resizeMode="contain"
              accessibilityLabel="UNITERZ"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  cardWrap: {
    position: "relative",
    width: "100%",
    maxWidth: 420,
    overflow: "visible",
  },
  glass: {
    width: "100%",
    overflow: "hidden",
  },
  glassTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10, 8, 8, 0.86)",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: LOGO_H / 2 + 14,
    paddingBottom: 8,
  },
  closeBtn: {
    position: "absolute",
    top: LOGO_H / 2 + 6,
    right: 10,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  doneKicker: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 2.2,
    color: BALL_ORANGE,
    textAlign: "center",
    marginBottom: 6,
  },
  doneTitle: {
    fontFamily: JP_700,
    fontSize: 20,
    lineHeight: 28,
    color: "rgba(255,248,240,0.96)",
    textAlign: "center",
  },
  doneSub: {
    marginTop: 6,
    marginBottom: 16,
    fontFamily: JP_400,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.48)",
    textAlign: "center",
  },
  sponsorCard: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 14,
  },
  sponsorCardChrome: {
    borderWidth: 2,
    borderColor: "#d7c27a",
    backgroundColor: "rgba(12,12,16,0.92)",
    padding: 8,
  },
  chromeInset: {
    ...StyleSheet.absoluteFillObject,
    margin: 4,
    borderWidth: 1,
    borderColor: "rgba(190,220,255,0.55)",
  },
  sponsored: {
    fontFamily: OXANIUM_700,
    fontSize: 11,
    letterSpacing: 1.6,
    color: "rgba(255,255,255,0.45)",
    marginBottom: 8,
  },
  heroWrap: {
    width: "100%",
    height: 200,
    overflow: "hidden",
    backgroundColor: "#0a0a0c",
  },
  hero: {
    width: "100%",
    height: 200,
  },
  mediaNote: {
    marginTop: 8,
    fontFamily: JP_400,
    fontSize: 11,
    lineHeight: 16,
    color: "rgba(255,255,255,0.42)",
  },
  adTitle: {
    marginTop: 12,
    fontFamily: JP_700,
    fontSize: 17,
    lineHeight: 24,
    color: "rgba(255,248,240,0.96)",
  },
  adBody: {
    marginTop: 6,
    fontFamily: JP_400,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.62)",
  },
  cta: {
    marginTop: 14,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BALL_ORANGE,
  },
  ctaChrome: {
    marginTop: 14,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
  },
  ctaLabel: {
    fontFamily: JP_700,
    fontSize: 15,
    color: "#1a0c04",
  },
  ctaLabelChrome: {
    color: "#14141a",
    zIndex: 1,
  },
  pressed: {
    opacity: 0.88,
  },
  laterBtn: {
    marginTop: 4,
    paddingVertical: 14,
    alignItems: "center",
  },
  laterText: {
    fontFamily: JP_600,
    fontSize: 13,
    color: "rgba(255,255,255,0.5)",
  },
  frameSidesBottom: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: FRAME_BORDER,
  },
  frameTopRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    flexDirection: "row",
  },
  frameTopLine: {
    flex: 1,
    height: 1,
    backgroundColor: FRAME_BORDER,
  },
  logoOnLine: {
    position: "absolute",
    top: -LOGO_H / 2,
    left: 0,
    right: 0,
    alignItems: "center",
  },
});
