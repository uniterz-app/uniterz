/**
 * Web `ProSubscribePreview`（`/mobile/pro/subscribe`）本番 Get Pro 相当。
 * プラン選択アコーディオン → お試しモーダル → ストア購入（useNativeIap・サーバー検証）→ 成功。
 */
import type { ComponentProps } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  type ImageSourcePropType,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useFocusEffect } from "@react-navigation/native";
import ProCyberBadgeNative from "../kinetik/ProCyberBadgeNative";
import ProfileBackEdgeHandleNative from "../ProfileBackEdgeHandleNative";
import UniterzLogoNative from "../UniterzLogoNative";
import { useNativeIap } from "../../billing/useNativeIap";
import { trackProSubscribeViewNative } from "../../billing/proFunnelNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import {
  PRO_SUBSCRIBE_PREVIEW_PLANS,
  proSubscribePreviewPlanById,
  type ProSubscribeFeatureIcon,
  type ProSubscribePreviewPlan,
  type ProSubscribePreviewPlanId,
} from "../../../../../../lib/pro/proSubscribePreviewPlans";
import {
  proLegalLinkLabel,
  proSubscribeAfterTrialPriceNote,
  proSubscribeBackLabel,
  proSubscribeBuyLabel,
  proSubscribeBuyWithoutTrialLabel,
  proSubscribeCancelInTrialValue,
  proSubscribeChooseSkinLabel,
  proSubscribeFreeThenPrefix,
  proSubscribeIncludedTitle,
  proSubscribeNoAdsLabel,
  proSubscribeNoTrialLiveMicroNote,
  proSubscribeProcessingLabel,
  proSubscribeStartTrialLabel,
  proSubscribeSuccessTitle,
  proSubscribeTrialHeroRest,
  proSubscribeTrialHeroSub,
  proSubscribeTrialHeroTitle,
  proSubscribeTrialLiveMicroNote,
  proSubscribeTrialModalPoints,
  proSubscribeTrialModalSelected,
  proSubscribeTrialModalTitle,
  proSubscribeTrialZeroLead,
  purchaseDisclaimer,
  restorePurchasesLabel,
  seasonPassBlurb,
  seasonPassTargetLabel,
  trialConditionLines,
  trialConditionsTitle,
  type ProLegalLinkKind,
} from "../../../../../../lib/pro/proSubscribePurchaseCopy";
import { DATE_LOCALE } from "../../../../../../lib/i18n/language";
import { L, resolveLocalizedLang } from "../../../../../../lib/i18n/localize";
import {
  PRIVACY_POLICY_URL,
  TERMS_URL,
  TOKUSHOHO_URL,
} from "../../../../../../lib/legal/companyInfo";
import { PRO_SUBSCRIBE_SUCCESS_MOTION as SM } from "../../../../../../lib/pro/proSubscribeSuccessMotion";
import { PRO_SUCCESS_ACCENT } from "../../../../../../lib/pro/proSuccessAccent";
import {
  acquireAppBrandShelfHidden,
  setAppBrandShelfHidden,
} from "../../../../../../lib/ui/appBrandShelfVisibility";
import { JP_600, JP_700, OXANIUM_700, OXANIUM_800 } from "../reports/reportThemeNative";
import { UNITERZ_PRO_BADGE_GOLD } from "../../../../../../lib/units/uniterzProBadge";

const GET_PRO_HERO = require("../../../../assets/pro/get-pro-hero.jpg") as ImageSourcePropType;
const GET_PRO_HERO_MAX_H = 96;
const GET_PRO_HERO_WIDTH_RATIO = 0.28;

const successCardEntering = new Keyframe({
  0: {
    opacity: 0,
    transform: [
      { translateY: SM.cardFromY },
      { scale: SM.cardFromScale },
    ],
  },
  100: {
    opacity: 1,
    transform: [{ translateY: 0 }, { scale: 1 }],
  },
}).duration(SM.cardMs);

const successHeadEntering = new Keyframe({
  0: {
    opacity: 0,
    transform: [{ translateY: SM.headFromY }],
  },
  100: {
    opacity: 1,
    transform: [{ translateY: 0 }],
  },
})
  .duration(SM.headMs)
  .delay(SM.headDelayMs);

const successAccentEntering = new Keyframe({
  0: { opacity: 0 },
  100: { opacity: 1 },
})
  .duration(SM.accentMs)
  .delay(SM.accentDelayMs);

type Phase = "plans" | "purchasing" | "success";
type CheckoutKind = "trial" | "paid";

const FEATURE_ICONS: Record<
  ProSubscribeFeatureIcon,
  ComponentProps<typeof MaterialCommunityIcons>["name"]
> = {
  insight: "lightbulb-outline",
  noAds: "advertisements-off",
  alert: "bell-outline",
  rank: "chart-bar",
  badge: "medal-outline",
  skin: "image-outline",
  proLeague: "sword-cross",
  weeklyReport: "file-document-outline",
  monthlyReport: "radar",
  season: "calendar-range",
};

type Props = {
  language: string;
  onClose: () => void;
  onOpenSkin?: (opts?: { fromTrial?: boolean }) => void;
};

const PLAN_ACCENT: Record<
  ProSubscribePreviewPlanId,
  { fill: string; border: string; glow: string; softBg: string }
> = {
  weekly: {
    fill: "#00F5FF",
    border: "rgba(0,245,255,0.45)",
    glow: "rgba(0,245,255,0.22)",
    softBg: "rgba(0,245,255,0.08)",
  },
  monthly: {
    fill: "#B8FF3C",
    border: "rgba(184,255,60,0.45)",
    glow: "rgba(184,255,60,0.2)",
    softBg: "rgba(184,255,60,0.08)",
  },
  season: {
    fill: "#FF8A1A",
    border: "rgba(255,138,26,0.5)",
    glow: "rgba(255,138,26,0.22)",
    softBg: "rgba(255,138,26,0.09)",
  },
};

function trialAvailableFor(planId: ProSubscribePreviewPlanId): boolean {
  return planId === "weekly" || planId === "monthly";
}

function PlanScanLabel({
  label,
  accent,
}: {
  label: string;
  accent: string;
}) {
  return (
    <View style={[styles.scanLabel, { backgroundColor: accent }]}>
      <View style={styles.scanLabelLines} pointerEvents="none" />
      <Text style={styles.scanLabelText}>{label}</Text>
    </View>
  );
}

export default function ProSubscribePreviewNative({
  language,
  onClose,
  onOpenSkin,
}: Props) {
  const lang = resolveLocalizedLang(language);
  const seasonLabel = seasonPassTargetLabel(lang);
  const seasonBlurbText = seasonPassBlurb(lang);
  const [planId, setPlanId] = useState<ProSubscribePreviewPlanId | null>(null);
  const [phase, setPhase] = useState<Phase>("plans");
  const [checkoutKind, setCheckoutKind] = useState<CheckoutKind>("paid");
  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const selected = planId ? proSubscribePreviewPlanById(planId) : null;
  const {
    ready: iapReady,
    purchasing: iapBusy,
    purchase,
    restore,
    trialOfferAvailable,
    storePrice,
  } = useNativeIap(language);
  const priceFor = (id: ProSubscribePreviewPlanId) =>
    storePrice(id) ?? proSubscribePreviewPlanById(id).price;
  const { bottomContentReserveY } = useBottomTabBarInsets();
  const { width: winW } = useWindowDimensions();
  const heroH = Math.min(
    GET_PRO_HERO_MAX_H,
    Math.round((winW - 52) * GET_PRO_HERO_WIDTH_RATIO),
  );
  const scrollPadBottom = bottomContentReserveY + 24;

  useFocusEffect(
    useCallback(() => {
      if (phase !== "success") return;
      return acquireAppBrandShelfHidden();
    }, [phase])
  );

  useEffect(() => {
    trackProSubscribeViewNative();
    return () => {
      setAppBrandShelfHidden(false);
    };
  }, []);

  function togglePlan(id: ProSubscribePreviewPlanId) {
    setPlanId((prev) => (prev === id ? null : id));
  }

  async function checkout(kind: CheckoutKind) {
    if (!planId || phase === "purchasing") return;
    setCheckoutKind(kind);
    setPhase("purchasing");
    const ok = await purchase(planId, { trial: kind === "trial" });
    setPhase(ok ? "success" : "plans");
  }

  function startPaid() {
    void checkout("paid");
  }

  function confirmTrial() {
    setTrialModalOpen(false);
    void checkout("trial");
  }

  /** ストアが「お試し対象外」と返したプランはお試し導線を出さない（判定不可のときは出す） */
  function showTrialFor(id: ProSubscribePreviewPlanId): boolean {
    return trialAvailableFor(id) && trialOfferAvailable(id) !== false;
  }

  if (phase === "success" && selected && planId) {
    return (
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={[
            styles.pad,
            styles.padSuccess,
            { paddingBottom: scrollPadBottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <SuccessPanel
            lang={lang}
            planId={planId}
            planLabel={selected.label}
            price={priceFor(planId)}
            period={
              planId === "season" ? seasonLabel : L(lang, selected.period)
            }
            trial={checkoutKind === "trial"}
            onOpenSkin={onOpenSkin}
          />
        </ScrollView>
        {checkoutKind === "trial" ? null : (
          <ProfileBackEdgeHandleNative
            onPress={onClose}
            accessibilityLabel={proSubscribeBackLabel(lang)}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.pad, { paddingBottom: scrollPadBottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.h1}>Get Pro</Text>
              <View
                style={styles.trialHeroLine}
                accessible
                accessibilityRole="header"
                accessibilityLabel={proSubscribeTrialHeroTitle(lang)}
              >
                <Text style={styles.trialHeroNum}>7</Text>
                <Text style={styles.trialHeroRest}>
                  {proSubscribeTrialHeroRest(lang)}
                </Text>
              </View>
              <Image
                source={GET_PRO_HERO}
                style={[styles.hero, { height: heroH }]}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
              <Text style={styles.trialHeroSub}>
                {proSubscribeTrialHeroSub(lang)}
              </Text>
            </View>

            <View style={styles.planList}>
              {PRO_SUBSCRIBE_PREVIEW_PLANS.map((plan) => {
                const on = planId === plan.id;
                const accent = PLAN_ACCENT[plan.id];
                return (
                  <View key={plan.id} style={styles.planBlock}>
                    <Pressable
                      onPress={() => togglePlan(plan.id)}
                      style={[
                        styles.planCard,
                        {
                          borderColor: accent.border,
                          backgroundColor: on
                            ? accent.softBg
                            : "rgba(255,255,255,0.03)",
                        },
                        on && {
                          shadowColor: accent.glow,
                          shadowOpacity: 1,
                          shadowRadius: 10,
                          shadowOffset: { width: 0, height: 0 },
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: on }}
                    >
                      <View style={styles.planTopRow}>
                        <PlanScanLabel
                          label={plan.label}
                          accent={accent.fill}
                        />
                        <View style={styles.planTopRight}>
                          <View style={styles.noAdsChip}>
                            <Text style={styles.noAdsChipText}>
                              {proSubscribeNoAdsLabel(lang)}
                            </Text>
                          </View>
                          {plan.badge || plan.recommended ? (
                            <View
                              style={[
                                styles.planBadge,
                                plan.badgeHighlight
                                  ? { backgroundColor: accent.fill }
                                  : styles.planBadgeMuted,
                              ]}
                            >
                              <Text
                                style={
                                  plan.badgeHighlight
                                    ? styles.planBadgeAccentText
                                    : styles.planBadgeMutedText
                                }
                              >
                                {plan.badge ? L(lang, plan.badge) : ""}
                              </Text>
                            </View>
                          ) : null}
                          <Text
                            style={[
                              styles.chevron,
                              on
                                ? { color: accent.fill, transform: [{ rotate: "180deg" }] }
                                : null,
                            ]}
                          >
                            ▾
                          </Text>
                        </View>
                      </View>

                      <View style={styles.priceRow}>
                        <Text style={styles.price}>{priceFor(plan.id)}</Text>
                        <Text style={styles.period}>
                          {plan.id === "season"
                            ? seasonLabel
                            : L(lang, plan.period)}
                        </Text>
                      </View>
                      {showTrialFor(plan.id) ? (
                        <Text style={styles.trialZero}>
                          {proSubscribeTrialZeroLead(lang)}
                        </Text>
                      ) : null}
                      <Text style={styles.blurb}>
                        {plan.id === "season"
                          ? seasonBlurbText
                          : L(lang, plan.blurb)}
                      </Text>
                    </Pressable>

                    {on ? (
                      <View
                        style={[
                          styles.included,
                          { borderColor: accent.border },
                        ]}
                      >
                        <Text style={[styles.includedTitle, { color: accent.fill }]}>
                          {proSubscribeIncludedTitle(lang)}
                        </Text>
                        {plan.features.map((f) => (
                          <View key={f.icon} style={styles.featureRow}>
                            <View
                              style={[
                                styles.featureIcon,
                                {
                                  borderColor: `${accent.fill}73`,
                                  backgroundColor: `${accent.fill}26`,
                                },
                              ]}
                            >
                              <MaterialCommunityIcons
                                name={FEATURE_ICONS[f.icon]}
                                size={14}
                                color={accent.fill}
                              />
                            </View>
                            <View style={styles.featureCopy}>
                              <Text style={styles.featureTitle}>
                                {L(lang, f.title)}
                              </Text>
                              <Text style={styles.featureDetail}>
                                {L(lang, f.detail)}
                              </Text>
                            </View>
                          </View>
                        ))}

                        {showTrialFor(plan.id) ? (
                          <View style={styles.inlineCta}>
                            <Pressable
                              disabled={phase === "purchasing"}
                              onPress={() => setTrialModalOpen(true)}
                              style={({ pressed }) => [
                                styles.primaryBtn,
                                phase === "purchasing" && styles.primaryBtnDisabled,
                                pressed &&
                                  phase !== "purchasing" &&
                                  styles.primaryBtnPressed,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.primaryBtnText,
                                  phase === "purchasing" &&
                                    styles.primaryBtnTextDisabled,
                                ]}
                              >
                                {phase === "purchasing"
                                  ? proSubscribeProcessingLabel(lang)
                                  : proSubscribeStartTrialLabel(lang)}
                              </Text>
                            </Pressable>
                            <Text style={styles.afterTrial}>
                              {proSubscribeAfterTrialPriceNote(
                                lang,
                                `${priceFor(plan.id)}${L(lang, plan.period)}`
                              )}
                            </Text>
                            <Pressable
                              disabled={phase === "purchasing"}
                              onPress={startPaid}
                              style={({ pressed }) => [
                                styles.secondaryBtn,
                                pressed &&
                                  phase !== "purchasing" &&
                                  styles.secondaryBtnPressed,
                              ]}
                            >
                              {({ pressed }) => (
                                <Text
                                  style={[
                                    styles.secondaryBtnText,
                                    pressed &&
                                      phase !== "purchasing" &&
                                      styles.secondaryBtnTextPressed,
                                  ]}
                                >
                                  {proSubscribeBuyWithoutTrialLabel(
                                    lang,
                                    plan.label
                                  )}
                                </Text>
                              )}
                            </Pressable>
                            <Text style={styles.micro}>
                              {proSubscribeTrialLiveMicroNote(lang)}
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.inlineCta}>
                            <Pressable
                              disabled={phase === "purchasing"}
                              onPress={startPaid}
                              style={({ pressed }) => [
                                styles.primaryBtn,
                                phase === "purchasing" && styles.primaryBtnDisabled,
                                pressed &&
                                  phase !== "purchasing" &&
                                  styles.primaryBtnPressed,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.primaryBtnText,
                                  phase === "purchasing" &&
                                    styles.primaryBtnTextDisabled,
                                ]}
                              >
                                {phase === "purchasing"
                                  ? proSubscribeProcessingLabel(lang)
                                  : proSubscribeBuyLabel(lang, plan.label)}
                              </Text>
                            </Pressable>
                            <Text style={styles.micro}>
                              {proSubscribeNoTrialLiveMicroNote(lang)}
                            </Text>
                          </View>
                        )}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <PurchaseFootnotesNative
              lang={lang}
              restoreDisabled={!iapReady || iapBusy}
              onRestore={() => void restore()}
            />
          </View>
      </ScrollView>

      <ProfileBackEdgeHandleNative
        onPress={onClose}
        accessibilityLabel={proSubscribeBackLabel(lang)}
      />

      <Modal
        visible={trialModalOpen && selected != null}
        transparent
        animationType="fade"
        onRequestClose={() => setTrialModalOpen(false)}
      >
        {selected ? (
          <TrialExplainModal
            lang={lang}
            plan={selected}
            price={priceFor(selected.id)}
            onClose={() => setTrialModalOpen(false)}
            onConfirm={confirmTrial}
          />
        ) : null}
      </Modal>
    </View>
  );
}

const LEGAL_URLS: Record<ProLegalLinkKind, string> = {
  terms: TERMS_URL,
  privacy: PRIVACY_POLICY_URL,
  tokushoho: TOKUSHOHO_URL,
};

function PurchaseFootnotesNative({
  lang,
  restoreDisabled,
  onRestore,
}: {
  lang: import("@/lib/i18n/localize").LocalizedLang;
  restoreDisabled: boolean;
  onRestore: () => void;
}) {
  const links: ProLegalLinkKind[] = ["terms", "privacy", "tokushoho"];
  return (
    <View style={styles.footnotes}>
      <Text style={styles.footnoteSectionTitle}>
        {trialConditionsTitle(lang)}
      </Text>
      {trialConditionLines(lang).map((line) => (
        <Text key={line} style={styles.footnoteLine}>
          · {line}
        </Text>
      ))}
      <Text style={styles.disclaimer}>{purchaseDisclaimer(lang)}</Text>
      <View style={styles.legalRow}>
        {links.map((kind, i) => (
          <View key={kind} style={styles.legalItem}>
            {i > 0 ? <Text style={styles.legalSep}>|</Text> : null}
            <Pressable
              onPress={() => void Linking.openURL(LEGAL_URLS[kind])}
              accessibilityRole="link"
              accessibilityLabel={proLegalLinkLabel(kind, lang)}
            >
              <Text style={styles.legalLink}>
                {proLegalLinkLabel(kind, lang)}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Pressable
        onPress={onRestore}
        disabled={restoreDisabled}
        style={({ pressed }) => [
          styles.restoreBtn,
          restoreDisabled && styles.restoreBtnDisabled,
          pressed && !restoreDisabled && styles.restoreBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={restorePurchasesLabel(lang)}
      >
        <Text style={styles.restoreTxt}>{restorePurchasesLabel(lang)}</Text>
      </Pressable>
    </View>
  );
}

function TrialExplainModal({
  lang,
  plan,
  price,
  onClose,
  onConfirm,
}: {
  lang: import("@/lib/i18n/localize").LocalizedLang;
  plan: ProSubscribePreviewPlan;
  price: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const afterPrice = `${price}${L(lang, plan.period)}`;
  const points = proSubscribeTrialModalPoints(lang, plan.label, afterPrice);

  return (
    <View style={styles.modalBackdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.modalCard}>
        <Text style={styles.modalTitle}>
          {proSubscribeTrialModalTitle(lang)}
        </Text>
        <Text style={styles.modalSub}>
          {proSubscribeTrialModalSelected(lang, plan.label)}
        </Text>
        <View style={styles.modalPoints}>
          {points.map((text) => (
            <View key={text} style={styles.modalPointRow}>
              <View style={styles.modalPointDot} />
              <Text style={styles.modalPointText}>{text}</Text>
            </View>
          ))}
        </View>
        <Pressable
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.modalConfirm,
            pressed && styles.modalConfirmPressed,
          ]}
        >
          <Text style={styles.modalConfirmText}>OK · GET PRO</Text>
        </Pressable>
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [
            styles.modalBack,
            pressed && styles.modalBackPressed,
          ]}
        >
          <Text style={styles.modalBackText}>
            {L(lang, {
              ja: "もどる",
              en: "Back",
              ko: "뒤로",
              zh: "返回",
              es: "Atrás",
              pt: "Voltar",
              fr: "Retour",
            })}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function MetaRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: (typeof PRO_SUCCESS_ACCENT)[keyof typeof PRO_SUCCESS_ACCENT];
}) {
  return (
    <View style={styles.metaRow}>
      <Text style={[styles.metaLabel, { color: accent.metaLabel }]}>{label}</Text>
      <Text style={[styles.metaValue, { color: accent.main }]}>{value}</Text>
    </View>
  );
}

function SuccessPanel({
  lang,
  planId,
  planLabel,
  price,
  period,
  trial,
  onOpenSkin,
}: {
  lang: import("@/lib/i18n/localize").LocalizedLang;
  planId: ProSubscribePreviewPlanId;
  planLabel: string;
  price: string;
  period: string;
  trial: boolean;
  onOpenSkin?: (opts?: { fromTrial?: boolean }) => void;
}) {
  const A = trial ? PRO_SUCCESS_ACCENT.trial : PRO_SUCCESS_ACCENT.billing;
  const started = new Date().toLocaleDateString(DATE_LOCALE[lang], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const end = new Date();
  end.setDate(end.getDate() + 7);
  const trialEndLabel = end.toLocaleDateString(DATE_LOCALE[lang], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const title = proSubscribeSuccessTitle(lang, trial);
  const statusLine = trial
    ? `7DAY_TRIAL // ${planLabel.toUpperCase()}`
    : `ACTIVE // ${planLabel.toUpperCase()}`;

  const reduceMotion = useReducedMotion() === true;
  const checkGlow = useSharedValue(0.35);
  const sheenX = useSharedValue(-80);
  const sheenOpacity = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      checkGlow.value = 0.45;
      sheenX.value = -80;
      sheenOpacity.value = 0;
      return;
    }
    checkGlow.value = 0.28;
    checkGlow.value = withDelay(
      SM.checkGlowDelayMs,
      withSequence(
        withTiming(0.75, {
          duration: Math.round(SM.checkGlowMs * 0.45),
          easing: Easing.out(Easing.quad),
        }),
        withTiming(0.45, {
          duration: Math.round(SM.checkGlowMs * 0.55),
          easing: Easing.out(Easing.quad),
        })
      )
    );

    sheenX.value = -80;
    sheenOpacity.value = 0;
    sheenOpacity.value = withDelay(
      SM.brandSheenDelayMs,
      withSequence(
        withTiming(1, { duration: 70, easing: Easing.out(Easing.quad) }),
        withTiming(1, {
          duration: Math.max(SM.brandSheenMs - 160, 80),
        }),
        withTiming(0, { duration: 90, easing: Easing.in(Easing.quad) })
      )
    );
    sheenX.value = withDelay(
      SM.brandSheenDelayMs,
      withTiming(220, {
        duration: SM.brandSheenMs,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [checkGlow, reduceMotion, sheenOpacity, sheenX]);

  const checkGlowStyle = useAnimatedStyle(() => ({
    shadowOpacity: checkGlow.value,
    shadowRadius: 4 + checkGlow.value * 14,
  }));

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: sheenOpacity.value,
    transform: [
      { translateX: sheenX.value },
      { rotate: "18deg" },
    ],
  }));

  return (
    <View style={styles.successWrap}>
      <Animated.View
        style={styles.successHead}
        entering={reduceMotion ? undefined : successHeadEntering}
      >
        <Animated.View
          style={[
            styles.successCheck,
            checkGlowStyle,
            { backgroundColor: A.main, shadowColor: A.main },
          ]}
        >
          <Text style={[styles.successCheckText, { color: A.ink }]}>✓</Text>
        </Animated.View>
        <Text style={[styles.successTitle, { color: A.title }]}>{title}</Text>
      </Animated.View>

      <Animated.View
        style={styles.successFrameOuter}
        entering={reduceMotion ? undefined : successCardEntering}
      >
        <Animated.View
          style={[styles.successCornerTL, { borderColor: A.main }]}
          entering={reduceMotion ? undefined : successAccentEntering}
        />
        <Animated.View
          style={[styles.successCornerBR, { borderColor: A.main }]}
          entering={reduceMotion ? undefined : successAccentEntering}
        />
        <Animated.View
          style={[styles.successPlate, { backgroundColor: A.main }]}
          entering={reduceMotion ? undefined : successAccentEntering}
        />
        <View style={styles.successCard}>
          <View style={styles.successStrip}>
            <View style={{ flex: 1 }}>
              <Text style={styles.successStripEyebrow}>
                {trial
                  ? "TRIAL_CONFIRMED // TYPE: PRO"
                  : "UPGRADE_CONFIRMED // TYPE: PRO"}
              </Text>
              <Text style={styles.successStripTitle}>
                {trial ? "TRIAL ON" : "PRO ON"}
              </Text>
            </View>
            <View style={styles.successStripMeta}>
              <Text style={styles.successStripMetaText}>
                PLAN: {planLabel.toUpperCase()}
              </Text>
              <Text style={styles.successStripMetaText}>
                {trial ? "AUTH: TRIAL" : "AUTH: PAID"}
              </Text>
            </View>
          </View>

          <View style={styles.successBody}>
            <View
              style={[styles.successBadgeBox, { borderColor: A.borderSoft }]}
            >
              <View style={styles.successBrandCluster}>
                <ProCyberBadgeNative premium />
                <View style={styles.successBrandLogo}>
                  <UniterzLogoNative width={168} />
                  {!reduceMotion ? (
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.successBrandSheen, sheenStyle]}
                    >
                      <LinearGradient
                        colors={[
                          "transparent",
                          "rgba(255,255,255,0.12)",
                          "rgba(255,255,255,0.9)",
                          "rgba(186,250,255,0.55)",
                          "transparent",
                        ]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={StyleSheet.absoluteFillObject}
                      />
                    </Animated.View>
                  ) : null}
                </View>
              </View>
              <View style={[styles.successHair, { backgroundColor: A.main }]} />
              <Text style={[styles.successStatus, { color: A.muted }]}>
                {statusLine}
              </Text>
              <Text style={[styles.successPrice, { color: A.main }]}>
                {trial ? proSubscribeFreeThenPrefix(lang) : ""}
                {price}
                {trial ? period : ""}
              </Text>
            </View>

            <View style={[styles.successMeta, { borderTopColor: A.borderSoft }]}>
              {trial ? (
                <>
                  <MetaRow accent={A} label="START" value={started} />
                  <MetaRow accent={A} label="ENDS" value={trialEndLabel} />
                  <MetaRow
                    accent={A}
                    label="CHARGE"
                    value={proSubscribeCancelInTrialValue(lang)}
                  />
                </>
              ) : (
                <>
                  <MetaRow accent={A} label="START" value={started} />
                  <MetaRow accent={A} label="PLAN_ID" value={planId} />
                </>
              )}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.successPrimary,
                { backgroundColor: A.main },
                pressed && styles.successPrimaryPressed,
              ]}
              onPress={() => onOpenSkin?.({ fromTrial: trial })}
            >
              <Text style={[styles.successPrimaryText, { color: A.ink }]}>
                {proSubscribeChooseSkinLabel(lang)}
              </Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pad: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 40,
  },
  padSuccess: {
    flexGrow: 1,
    justifyContent: "center",
    paddingTop: 0,
  },
  card: {
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(252,211,77,0.28)",
    backgroundColor: "rgba(8,10,16,0.98)",
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  header: {
    alignItems: "center",
    marginBottom: 20,
    gap: 10,
  },
  trialHeroLine: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 2,
  },
  trialHeroNum: {
    fontFamily: OXANIUM_800,
    fontSize: 42,
    lineHeight: 46,
    color: UNITERZ_PRO_BADGE_GOLD.bright,
    letterSpacing: -1,
  },
  trialHeroRest: {
    fontFamily: JP_700,
    fontSize: 24,
    lineHeight: 32,
    color: UNITERZ_PRO_BADGE_GOLD.bright,
    letterSpacing: 2.2,
  },
  hero: {
    alignSelf: "stretch",
    width: "100%",
    borderRadius: 2,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(244,223,154,0.28)",
  },
  trialHeroSub: {
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.68)",
    textAlign: "center",
    paddingHorizontal: 8,
  },
  footnotes: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.1)",
    gap: 6,
  },
  footnoteSectionTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(165,243,252,0.8)",
    marginBottom: 4,
  },
  footnoteLine: {
    fontSize: 11,
    lineHeight: 16,
    color: "rgba(255,255,255,0.5)",
  },
  disclaimer: {
    marginTop: 10,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    color: "rgba(255,255,255,0.4)",
  },
  legalRow: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
  },
  legalItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  legalSep: {
    marginHorizontal: 8,
    color: "rgba(255,255,255,0.25)",
    fontSize: 11,
  },
  legalLink: {
    fontSize: 11,
    color: "rgba(165,243,252,0.75)",
  },
  restoreBtn: {
    marginTop: 12,
    alignItems: "center",
    paddingVertical: 10,
  },
  restoreBtnDisabled: {
    opacity: 0.4,
  },
  restoreBtnPressed: {
    opacity: 0.75,
  },
  restoreTxt: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(34,211,238,0.85)",
  },
  h1: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 3.2,
    color: "rgba(255,255,255,0.55)",
    textTransform: "uppercase",
  },
  planList: {
    gap: 10,
  },
  planBlock: {
    gap: 0,
  },
  planCard: {
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  planTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  planTopRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 1,
    flexWrap: "wrap",
    gap: 6,
  },
  scanLabel: {
    height: 18,
    paddingHorizontal: 6,
    justifyContent: "center",
    overflow: "hidden",
  },
  scanLabelLines: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.35,
    backgroundColor: "transparent",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(0,0,0,0.2)",
  },
  scanLabelText: {
    fontFamily: OXANIUM_800,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
    color: "#050508",
    textTransform: "uppercase",
  },
  trialZero: {
    marginTop: 4,
    fontFamily: JP_700,
    fontSize: 12,
    lineHeight: 16,
    color: UNITERZ_PRO_BADGE_GOLD.mid,
  },
  noAdsChip: {
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(244,223,154,0.4)",
    backgroundColor: "rgba(244,223,154,0.1)",
    justifyContent: "center",
  },
  noAdsChipText: {
    fontFamily: JP_600,
    fontSize: 10,
    lineHeight: 14,
    color: UNITERZ_PRO_BADGE_GOLD.bright,
    letterSpacing: 0.4,
  },
  planBadge: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 2,
    justifyContent: "center",
  },
  planBadgeMuted: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  planBadgeAccentText: {
    fontFamily: OXANIUM_800,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#120e08",
    textTransform: "uppercase",
  },
  planBadgeMutedText: {
    fontFamily: OXANIUM_700,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "rgba(255,255,255,0.7)",
    textTransform: "uppercase",
  },
  chevron: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "900",
    color: "rgba(255,255,255,0.35)",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 10,
  },
  price: {
    fontFamily: OXANIUM_800,
    fontSize: 32,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: -0.4,
  },
  period: {
    flexShrink: 1,
    fontFamily: OXANIUM_700,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: "rgba(255,255,255,0.55)",
  },
  blurb: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 16,
    color: "rgba(255,255,255,0.45)",
  },
  included: {
    borderWidth: 1,
    borderTopWidth: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  includedTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  featureIcon: {
    width: 24,
    height: 24,
    marginTop: 1,
    borderRadius: 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  featureCopy: {
    flex: 1,
    minWidth: 0,
  },
  featureTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    color: "rgba(255,255,255,0.9)",
  },
  featureDetail: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: "rgba(255,255,255,0.5)",
  },
  inlineCta: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    gap: 8,
  },
  primaryBtn: {
    borderRadius: 2,
    backgroundColor: "#fcd34d",
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.92,
  },
  primaryBtnDisabled: {
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  primaryBtnText: {
    fontFamily: OXANIUM_800,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: "#120e08",
    textTransform: "uppercase",
  },
  primaryBtnTextDisabled: {
    color: "rgba(255,255,255,0.5)",
  },
  afterTrial: {
    textAlign: "center",
    fontSize: 11,
    lineHeight: 16,
    color: "rgba(255,255,255,0.5)",
  },
  secondaryBtn: {
    paddingVertical: 8,
    alignItems: "center",
  },
  secondaryBtnPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
  },
  secondaryBtnText: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.45)",
    textTransform: "uppercase",
  },
  secondaryBtnTextPressed: {
    color: "rgba(255,255,255,0.85)",
  },
  micro: {
    textAlign: "center",
    fontSize: 10,
    lineHeight: 15,
    color: "rgba(255,255,255,0.35)",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 40,
  },
  modalCard: {
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(252,211,77,0.35)",
    backgroundColor: "rgba(8,10,16,0.99)",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  modalTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.8,
    color: "#ffffff",
    textAlign: "center",
    textTransform: "uppercase",
  },
  modalSub: {
    marginTop: 8,
    fontSize: 12,
    color: "rgba(255,255,255,0.5)",
    textAlign: "center",
  },
  modalPoints: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(0,0,0,0.3)",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  modalPointRow: {
    flexDirection: "row",
    gap: 10,
  },
  modalPointDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#fcd34d",
    marginTop: 7,
  },
  modalPointText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: "rgba(255,255,255,0.8)",
  },
  modalConfirm: {
    marginTop: 16,
    borderRadius: 2,
    backgroundColor: "#fcd34d",
    paddingVertical: 12,
    alignItems: "center",
  },
  modalConfirmPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.92,
  },
  modalConfirmText: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: "#120e08",
    textTransform: "uppercase",
  },
  modalBack: {
    marginTop: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  modalBackPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.75,
  },
  modalBackText: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: "rgba(255,255,255,0.4)",
    textTransform: "uppercase",
  },
  successWrap: {
    alignItems: "center",
    width: "100%",
    marginTop: -20,
  },
  successHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  successCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#00F5FF",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#00F5FF",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
      default: {},
    }),
  },
  successCheckText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#050508",
  },
  successTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 1.8,
    color: "#ecfeff",
    textTransform: "uppercase",
  },
  successFrameOuter: {
    width: "100%",
    maxWidth: 360,
    paddingTop: 8,
    paddingLeft: 8,
    paddingRight: 7,
    paddingBottom: 7,
  },
  successCornerTL: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 18,
    height: 18,
    borderLeftWidth: 3,
    borderTopWidth: 3,
    borderColor: "#00F5FF",
    zIndex: 20,
  },
  successCornerBR: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 18,
    height: 18,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: "#00F5FF",
    zIndex: 20,
  },
  successPlate: {
    ...StyleSheet.absoluteFillObject,
    top: 8,
    left: 8,
    backgroundColor: "#00F5FF",
    zIndex: 0,
  },
  successCard: {
    borderWidth: 2.5,
    borderColor: "#ffffff",
    backgroundColor: "#04080f",
    zIndex: 10,
  },
  successStrip: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: 2.5,
    borderBottomColor: "#ffffff",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  successStripEyebrow: {
    fontFamily: OXANIUM_700,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "rgba(0,0,0,0.55)",
    textTransform: "uppercase",
  },
  successStripTitle: {
    fontFamily: OXANIUM_800,
    marginTop: 2,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
    color: "#000000",
    textTransform: "uppercase",
  },
  successStripMeta: {
    borderLeftWidth: 2.5,
    borderLeftColor: "rgba(0,0,0,0.15)",
    paddingLeft: 10,
    justifyContent: "center",
  },
  successStripMetaText: {
    fontFamily: OXANIUM_700,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "rgba(0,0,0,0.7)",
    textTransform: "uppercase",
    textAlign: "right",
  },
  successBody: {
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
  },
  successBadgeBox: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 240,
    borderWidth: 1,
    borderColor: "rgba(34,211,238,0.35)",
    backgroundColor: "rgba(4,10,18,0.88)",
    paddingHorizontal: 12,
    paddingVertical: 20,
    alignItems: "center",
    gap: 10,
  },
  successBrandCluster: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    overflow: "hidden",
  },
  successBrandLogo: {
    position: "relative",
    width: 168,
    maxWidth: "100%",
    overflow: "hidden",
    alignItems: "center",
  },
  successBrandSheen: {
    position: "absolute",
    top: -14,
    bottom: -14,
    left: 0,
    width: 56,
    zIndex: 4,
  },
  successHair: {
    width: 56,
    height: 1,
    backgroundColor: "#00F5FF",
  },
  successStatus: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: "rgba(207,250,254,0.7)",
    textTransform: "uppercase",
    textAlign: "center",
  },
  successPrice: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    color: "#00F5FF",
  },
  successMeta: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(34,211,238,0.3)",
    paddingTop: 12,
    gap: 6,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  metaLabel: {
    fontFamily: OXANIUM_700,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
    color: "rgba(255,255,255,0.4)",
    textTransform: "uppercase",
  },
  metaValue: {
    flex: 1,
    textAlign: "right",
    fontFamily: OXANIUM_700,
    fontSize: 11,
    fontWeight: "700",
    color: "rgba(255,255,255,0.85)",
  },
  successPrimary: {
    marginTop: 12,
    borderRadius: 2,
    backgroundColor: "#00F5FF",
    paddingVertical: 12,
    alignItems: "center",
  },
  successPrimaryPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
  successPrimaryText: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "#050508",
    textTransform: "uppercase",
  },
  successSecondary: {
    marginTop: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  successSecondaryText: {
    fontFamily: OXANIUM_700,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "rgba(255,255,255,0.45)",
    textTransform: "uppercase",
  },
});
