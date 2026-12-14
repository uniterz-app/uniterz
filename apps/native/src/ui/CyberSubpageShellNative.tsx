/**
 * Web `CyberSubpageShell` 相当。
 * 戻る（角切り）+ eyebrow + サイバー題名（中央）+ 説明は右上はてな（オーバーレイ）。
 */
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { acquireAppBrandShelfHidden } from "../../../../lib/ui/appBrandShelfVisibility";
import { acquireAppBrandShelfHelpAction } from "../../../../lib/ui/appBrandShelfHelpAction";
import {
  acquireAppBrandWordmark,
  isHeaderWordmark,
} from "../../../../lib/ui/headerWordmark";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { RankingsPageTitleCyberNative } from "../features/rankings/RankingsPageTitleCyberNative";
import {
  nbaSubpageBodyEntering,
  nbaSubpageHeaderEntering,
  nbaSubpageTitleEntering,
} from "../features/games/gamesNbaSubpageMotion";
import ProfileBackEdgeHandleNative from "../features/profile/ProfileBackEdgeHandleNative";
import { notifyBackEdgeScroll } from "../features/profile/backEdgeScrollNative";
import CyberHelpMarkNative from "./CyberHelpMarkNative";

/** Web `CyberHelpPanel` 相当 — オーバーレイ内カード */
function CyberHelpPanelNative({
  text,
  onClose,
}: {
  text: string;
  onClose: () => void;
}) {
  return (
    <View style={styles.helpCard} accessibilityRole="summary">
      <View style={styles.helpRail} pointerEvents="none" />
      <View style={styles.helpScan} pointerEvents="none" />

      <View style={styles.helpInner}>
        <View style={styles.helpHeaderRow}>
          <View style={styles.helpLabelRow}>
            <View style={styles.helpLabelLine} />
            <Text style={styles.helpLabel}>INFO</Text>
            <View style={styles.helpLabelLine} />
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="閉じる"
            style={({ pressed }) => [
              styles.helpCloseBtn,
              pressed && styles.helpCloseBtnPressed,
            ]}
            hitSlop={8}
          >
            <MaterialCommunityIcons name="close" size={16} color="#ecfeff" />
          </Pressable>
        </View>
        <Text style={styles.helpText}>{text}</Text>
      </View>
    </View>
  );
}

/** Web `CyberHelpOverlay` 相当 */
export function CyberHelpOverlayNative({
  open,
  text,
  onClose,
}: {
  open: boolean;
  text: string;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlayRoot}>
        <Pressable
          style={styles.overlayBackdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="閉じる"
        />
        <View style={styles.overlayCardWrap} pointerEvents="box-none">
          <CyberHelpPanelNative text={text} onClose={onClose} />
        </View>
      </View>
    </Modal>
  );
}

export type CyberSubpageHeaderNativeProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /**
   * 右上はてな押下時。指定時は既定の subtitle オーバーレイの代わりに呼ぶ。
   */
  onHelpPress?: () => void;
  /**
   * 右上はてなの左に置く追加アクション（例: プレビュー用バーガー）。
   * はてなと同じ 40px タップ領域を想定。
   */
  headerTrailing?: ReactNode;
  onBack: () => void;
  /**
   * 右端の縦 BACK タブに置き換え（ヘッダー左の戻るは非表示）。既定 true。
   * `hideBack` を明示した場合はそちらを優先。
   */
  edgeBack?: boolean;
  /** @deprecated `edgeBack` を利用 */
  hideBack?: boolean;
  /** 埋め込み時は sticky/背景を弱める */
  embedded?: boolean;
  /**
   * グローバル UNITERZ 棚を隠す。
   * 既定は埋め込み以外 true。Settings モーダルなど SafeArea 済みは false。
   */
  hideBrandShelf?: boolean;
  /**
   * ページ名は上部ワードマーク（RESULT / RANKING と同じ）に出す。
   * このバーのタイトルは出さない。
   */
  titleInBrandShelf?: boolean;
  /** 見出しの黒塗りを外し、ページの背景を上まで見せる */
  headerTransparent?: boolean;
};

/** Web `CyberSubpageHeader` 相当 */
export function CyberSubpageHeaderNative({
  eyebrow = "PROFILE",
  title,
  subtitle,
  onHelpPress,
  headerTrailing,
  onBack,
  edgeBack = true,
  hideBack,
  embedded = false,
  hideBrandShelf,
  titleInBrandShelf = false,
  headerTransparent = false,
}: CyberSubpageHeaderNativeProps) {
  const useEdgeBack = hideBack ?? edgeBack;
  const hideShelf = hideBrandShelf ?? !embedded;
  const insets = useSafeAreaInsets();
  const [helpOpen, setHelpOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const motionOn = reduceMotion !== true;
  const showHelp = Boolean(subtitle || onHelpPress);
  const hasRightCluster = Boolean(showHelp || headerTrailing);

  const openHelp = () => {
    if (onHelpPress) {
      onHelpPress();
      return;
    }
    setHelpOpen(true);
  };
  const openHelpRef = useRef(openHelp);
  openHelpRef.current = openHelp;

  useFocusEffect(
    useCallback(() => {
      if (!titleInBrandShelf || !showHelp) return;
      return acquireAppBrandShelfHelpAction(() => openHelpRef.current());
    }, [titleInBrandShelf, showHelp])
  );

  useFocusEffect(
    useCallback(() => {
      if (!hideShelf) return;
      return acquireAppBrandShelfHidden();
    }, [hideShelf])
  );

  useFocusEffect(
    useCallback(() => {
      if (!titleInBrandShelf || !isHeaderWordmark(title)) return;
      return acquireAppBrandWordmark(title);
    }, [titleInBrandShelf, title])
  );

  if (titleInBrandShelf) {
    /** 「？」本体は棚（MainTabNavigator）に出す。ここは追加アクションと説明オーバーレイだけ */
    const helpOverlay =
      showHelp && !onHelpPress && subtitle ? (
        <CyberHelpOverlayNative
          open={helpOpen}
          text={subtitle}
          onClose={() => setHelpOpen(false)}
        />
      ) : null;
    if (!headerTrailing) return helpOverlay;
    return (
      <View style={styles.shelfHelpRow}>
        {headerTrailing}
        {helpOverlay}
      </View>
    );
  }

  const HeaderWrap = embedded ? View : Animated.View;
  const TitleWrap = embedded ? View : Animated.View;

  return (
    <HeaderWrap
      style={[
        styles.headerWrap,
        embedded && styles.headerWrapEmbedded,
        headerTransparent && styles.headerWrapClear,
        /** ステータスバー裏は塗らず背景を見せる（プロフィール編集と同じ） */
        hideShelf ? { marginTop: insets.top } : null,
      ]}
      {...(!embedded && motionOn
        ? { entering: nbaSubpageHeaderEntering }
        : {})}
    >
      <View style={styles.header}>
        {useEdgeBack ? (
          <View style={styles.sideSpacer} pointerEvents="none" />
        ) : (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="戻る"
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.iconBtnPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={22}
              color="#ecfeff"
            />
          </Pressable>
        )}
        <TitleWrap
          style={[
            styles.titleBlock,
            headerTrailing && showHelp ? styles.titleBlockWide : null,
          ]}
          pointerEvents="none"
          {...(!embedded && motionOn
            ? { entering: nbaSubpageTitleEntering }
            : {})}
        >
          <Text style={styles.eyebrow} numberOfLines={1}>
            {eyebrow}
          </Text>
          <RankingsPageTitleCyberNative title={title} embedded size="md" />
        </TitleWrap>
        {hasRightCluster ? (
          <View style={styles.rightCluster}>
            {headerTrailing}
            {showHelp ? (
              <Pressable
                onPress={openHelp}
                accessibilityRole="button"
                accessibilityLabel="説明"
                accessibilityState={
                  onHelpPress ? undefined : { expanded: helpOpen }
                }
                style={({ pressed }) => [
                  styles.helpBtn,
                  pressed && styles.helpBtnPressed,
                ]}
              >
                <CyberHelpMarkNative active={onHelpPress ? false : helpOpen} />
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.sideSpacer} pointerEvents="none" />
        )}
      </View>

      {!onHelpPress && subtitle ? (
        <CyberHelpOverlayNative
          open={helpOpen}
          text={subtitle}
          onClose={() => setHelpOpen(false)}
        />
      ) : null}
    </HeaderWrap>
  );
}

type Props = CyberSubpageHeaderNativeProps & {
  children: ReactNode;
  /** ScrollView を使わず children をそのまま置く（ブラケット等） */
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** 画面ルート。ASK は棚の下に見出しを残したまま、背景だけ上まで伸ばす */
  rootStyle?: StyleProp<ViewStyle>;
  /** ScrollView の stickyHeaderIndices（RANK ピン留め等） */
  stickyHeaderIndices?: number[];
};

export default function CyberSubpageShellNative({
  eyebrow = "NBA · 2026-27",
  title,
  subtitle,
  onHelpPress,
  headerTrailing,
  onBack,
  edgeBack = true,
  hideBack,
  hideBrandShelf = true,
  titleInBrandShelf = false,
  headerTransparent = false,
  children,
  scroll = true,
  contentStyle,
  rootStyle,
  stickyHeaderIndices,
}: Props) {
  const useEdgeBack = hideBack ?? edgeBack;
  const reduceMotion = useReducedMotion();
  const motionOn = reduceMotion !== true;
  const navigation = useNavigation();

  /**
   * スタック画面は棚ぶん paddingTop で下がっている（StackNavigators）。
   * 棚を隠すサブページはその画面だけ 0 にし、見出しを画面最上部から出す。
   */
  useLayoutEffect(() => {
    if (!hideBrandShelf) return;
    navigation.setOptions({
      contentStyle: { backgroundColor: "transparent", paddingTop: 0 },
    });
  }, [hideBrandShelf, navigation]);

  const body = scroll ? (
    <ScrollView
      style={styles.body}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={notifyBackEdgeScroll}
      scrollEventThrottle={16}
      stickyHeaderIndices={stickyHeaderIndices}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.body, contentStyle]}>{children}</View>
  );

  return (
    <View style={[styles.root, rootStyle]}>
      <CyberSubpageHeaderNative
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        onHelpPress={onHelpPress}
        headerTrailing={headerTrailing}
        onBack={onBack}
        edgeBack={useEdgeBack}
        hideBack={useEdgeBack}
        hideBrandShelf={hideBrandShelf}
        titleInBrandShelf={titleInBrandShelf}
        headerTransparent={headerTransparent}
      />

      <Animated.View
        style={styles.bodyMotion}
        entering={motionOn ? nbaSubpageBodyEntering : undefined}
      >
        {body}
      </Animated.View>

      {useEdgeBack ? (
        <ProfileBackEdgeHandleNative onPress={onBack} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
  },
  shelfHelpRow: {
    zIndex: 30,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  headerWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0, 245, 255, 0.14)",
    backgroundColor: "#000000",
  },
  headerWrapEmbedded: {
    backgroundColor: "#000000",
  },
  headerWrapClear: {
    backgroundColor: "transparent",
    borderBottomWidth: 0,
  },
  header: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 56,
  },
  iconBtn: {
    zIndex: 3,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 245, 255, 0.28)",
    backgroundColor: "rgba(0, 245, 255, 0.06)",
    borderTopLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  iconBtnPressed: {
    borderColor: "rgba(0, 245, 255, 0.5)",
    backgroundColor: "rgba(0, 245, 255, 0.12)",
  },
  helpBtn: {
    zIndex: 3,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  helpBtnPressed: {
    opacity: 0.85,
  },
  titleBlock: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 52,
    zIndex: 1,
  },
  titleBlockWide: {
    paddingHorizontal: 88,
  },
  rightCluster: {
    zIndex: 3,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: "auto",
  },
  sideSpacer: {
    width: 40,
    height: 40,
  },
  eyebrow: {
    fontFamily: Platform.select({
      ios: "Oxanium_700Bold",
      android: "Oxanium_700Bold",
      default: "Oxanium_700Bold",
    }),
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    textAlign: "center",
    color: "rgba(103, 232, 249, 0.7)",
  },
  overlayRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  overlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 9, 0.78)",
  },
  overlayCardWrap: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  helpCard: {
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0, 245, 255, 0.32)",
    backgroundColor: "#050b14",
    borderRadius: 2,
    ...Platform.select({
      ios: {
        shadowColor: "rgba(0, 245, 255, 0.35)",
        shadowOffset: { width: 0, height: 0 },
        shadowRadius: 16,
        shadowOpacity: 0.4,
      },
      android: {
        elevation: 8,
      },
      default: {},
    }),
  },
  helpRail: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: 2,
    backgroundColor: "rgba(0, 245, 255, 0.55)",
  },
  helpScan: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(103, 232, 249, 0.55)",
  },
  helpInner: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  helpHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  helpLabelRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingLeft: 32,
  },
  helpLabelLine: {
    width: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(34, 211, 238, 0.45)",
  },
  helpLabel: {
    fontFamily: Platform.select({
      ios: "Oxanium_700Bold",
      android: "Oxanium_700Bold",
      default: "Oxanium_700Bold",
    }),
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2.8,
    textTransform: "uppercase",
    color: "rgba(103, 232, 249, 0.9)",
    ...Platform.select({
      ios: {
        textShadowColor: "rgba(0, 245, 255, 0.45)",
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 8,
      },
      default: {},
    }),
  },
  helpCloseBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 245, 255, 0.28)",
    backgroundColor: "rgba(0, 245, 255, 0.06)",
    borderTopLeftRadius: 5,
    borderBottomRightRadius: 5,
  },
  helpCloseBtnPressed: {
    borderColor: "rgba(0, 245, 255, 0.5)",
    backgroundColor: "rgba(0, 245, 255, 0.12)",
  },
  helpText: {
    color: "rgba(255, 255, 255, 0.75)",
    fontSize: 13,
    lineHeight: 22,
    textAlign: "center",
  },
  bodyMotion: {
    flex: 1,
    minHeight: 0,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  content: {
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 64,
  },
});
