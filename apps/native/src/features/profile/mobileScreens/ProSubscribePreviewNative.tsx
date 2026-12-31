/**
 * Web `ProSubscribePreview`（`/mobile/pro/subscribe`）本番 Get Pro 相当。
 * プランを選ぶ（最初は Monthly）→ 下に固定した購入ボタン → ストア購入（useNativeIap・サーバー検証）→ 成功。
 */
import type { ComponentProps } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  type ImageSourcePropType,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import {
  trackProPurchaseNative,
  trackProSubscribeViewNative,
} from "../../billing/proFunnelNative";
import { useBottomTabBarInsets } from "../../../navigation/useBottomTabBarInsets";
import {
  proSubscribePreviewPlanById,
  type ProSubscribeFeatureIcon,
  type ProSubscribePreviewPlan,
  type ProSubscribePreviewPlanId,
} from "../../../../../../lib/pro/proSubscribePreviewPlans";
import {
  proLegalLinkLabel,
  proSubscribeBackLabel,
  proSubscribeBuyLabel,
  proSubscribeBuyWithoutTrialLabel,
  proSubscribeCloseLabel,
  proSubscribeCtaPaidNote,
  proSubscribeCtaSeasonNote,
  proSubscribeCtaTrialNote,
  proSubscribeFeaturesTitle,
  proSubscribeHeroPaidTitle,
  proSubscribeHeroTrialSub,
  proSubscribeHeroTrialTitle,
  proSubscribeLessFeaturesLabel,
  proSubscribeMoreFeaturesLabel,
  proSubscribeNoAdsDetail,
  proSubscribeNoAdsTitle,
  proSubscribeOneTimeLabel,
  proSubscribeRecommendedLabel,
  proSubscribeRenewingPlanSub,
  proSubscribeSeasonPlanSub,
  proSubscribeTodayFreeLabel,
  proSubscribeTodayLabel,
  proSubscribeCancelInTrialValue,
  proSubscribeChooseSkinLabel,
  proSubscribeFreeThenPrefix,
  proSubscribeProcessingLabel,
  proSubscribeStartTrialLabel,
  proSubscribeSuccessTitle,
  proSubscribeTrialLiveMicroNote,
  purchaseDisclaimer,
  restorePurchasesLabel,
  seasonPassBlurb,
  seasonPassTargetLabel,
  trialConditionLines,
  trialConditionsTitle,
  type ProLegalLinkKind,
} from "../../../../../../lib/pro/proSubscribePurchaseCopy";
import { DATE_LOCALE } from "../../../../../../lib/i18n/language";
import { L, resolveLocalizedLang, type LocalizedLang } from "../../../../../../lib/i18n/localize";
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

type FeatureKey = ProSubscribeFeatureIcon | "noAds";
type FeatureItem = { key: FeatureKey; title: string; detail: string };

const PLAN_ORDER: readonly ProSubscribePreviewPlanId[] = [
  "monthly",
  "weekly",
  "season",
];

/** 最初から見せる機能。残りは「ほか N 個」で開く */
const TOP_FEATURES: readonly FeatureKey[] = [
  "insight",
  "noAds",
  "alert",
  "proLeague",
];

const FIRST_WEEK_FREE = {
  ja: "最初の7日は無料",
  en: "First 7 days free",
  ko: "첫 7일은 무료",
  zh: "前 7 天免费",
  es: "Primeros 7 días gratis",
  pt: "Primeiros 7 dias grátis",
  fr: "7 premiers jours gratuits",
};

const FEATURE_ICONS: Record<
  FeatureKey,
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
  /** 下部タブの上に重なる画面で開くとき（ルートのモーダルでは付けない） */
  aboveTabBar?: boolean;
  onClose: () => void;
  onOpenSkin?: (opts?: { fromTrial?: boolean }) => void;
};

function trialAvailableFor(planId: ProSubscribePreviewPlanId): boolean {
  return planId === "weekly" || planId === "monthly";
}

export default function ProSubscribePreviewNative({
  language,
  aboveTabBar = false,
  onClose,
  onOpenSkin,
}: Props) {
  const lang = resolveLocalizedLang(language);
  const seasonLabel = seasonPassTargetLabel(lang);
  const [planId, setPlanId] = useState<ProSubscribePreviewPlanId>("monthly");
  const [allFeatures, setAllFeatures] = useState(false);
  const trackedPlansRef = useRef(new Set<ProSubscribePreviewPlanId>(["monthly"]));
  const [phase, setPhase] = useState<Phase>("plans");
  const [checkoutKind, setCheckoutKind] = useState<CheckoutKind>("paid");
  const selected = proSubscribePreviewPlanById(planId);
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
  const { bottomContentReserveY, insets } = useBottomTabBarInsets();
  const scrollPadBottom = bottomContentReserveY + 24;
  const checkoutPadBottom = aboveTabBar
    ? bottomContentReserveY
    : Math.max(insets.bottom, 12) + 4;
  /** iOS のモーダルは画面上端から離れて出る。Android は全画面なので時計の下から始める */
  const topInset = Platform.OS === "android" && !aboveTabBar ? insets.top : 0;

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

  function selectPlan(id: ProSubscribePreviewPlanId) {
    setPlanId(id);
    if (trackedPlansRef.current.has(id)) return;
    trackedPlansRef.current.add(id);
    trackProPurchaseNative("plan_select", id, showTrialFor(id));
  }

  async function checkout(kind: CheckoutKind) {
    if (phase === "purchasing") return;
    setCheckoutKind(kind);
    setPhase("purchasing");
    const ok = await purchase(planId, { trial: kind === "trial" });
    setPhase(ok ? "success" : "plans");
  }

  /** ストアが「お試し対象外」と返したプランはお試し導線を出さない（判定不可のときは出す） */
  function showTrialFor(id: ProSubscribePreviewPlanId): boolean {
    return trialAvailableFor(id) && trialOfferAvailable(id) !== false;
  }

  if (phase === "success") {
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

  const trialSelected = showTrialFor(planId);
  const anyTrial = PLAN_ORDER.some(showTrialFor);
  const busy = phase === "purchasing" || iapBusy;
  const priceWithPeriod = `${priceFor(planId)} ${L(lang, selected.period)}`;
  const features = planFeatures(lang, selected);
  const shownFeatures = allFeatures
    ? features
    : features.slice(0, TOP_FEATURES.length);

  return (
    <View style={[styles.root, styles.sheet, { paddingTop: topInset }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Image
            source={GET_PRO_HERO}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <LinearGradient
            colors={["#080a10", "rgba(8,10,16,0)"]}
            start={{ x: 0.3, y: 0 }}
            end={{ x: 0.62, y: 0 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <Text style={styles.heroTitle} accessibilityRole="header">
            {anyTrial
              ? proSubscribeHeroTrialTitle(lang)
              : proSubscribeHeroPaidTitle(lang)}
          </Text>
          {anyTrial ? (
            <Text style={styles.heroSub}>{proSubscribeHeroTrialSub(lang)}</Text>
          ) : null}
        </View>

        <View style={styles.planList} accessibilityRole="radiogroup">
          {PLAN_ORDER.map((id) => {
            const plan = proSubscribePreviewPlanById(id);
            const on = planId === id;
            const season = id === "season";
            return (
              <Pressable
                key={id}
                disabled={busy}
                onPress={() => selectPlan(id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: busy }}
                style={({ pressed }) => [
                  styles.planRow,
                  on && styles.planRowOn,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on ? <View style={styles.radioDot} /> : null}
                </View>
                <View style={styles.planCopy}>
                  <View style={styles.planNameRow}>
                    <Text style={styles.planName}>{plan.label}</Text>
                    {plan.recommended ? (
                      <Text style={styles.recommended}>
                        {proSubscribeRecommendedLabel(lang)}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.planSub}>
                    {season
                      ? proSubscribeSeasonPlanSub(lang)
                      : showTrialFor(id)
                        ? L(lang, FIRST_WEEK_FREE)
                        : proSubscribeRenewingPlanSub(lang)}
                  </Text>
                </View>
                <View style={styles.planPriceCol}>
                  <Text style={styles.planPrice}>{priceFor(id)}</Text>
                  <Text style={styles.planUnit}>
                    {season
                      ? proSubscribeOneTimeLabel(lang)
                      : L(lang, plan.period)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.featureList}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {proSubscribeFeaturesTitle(lang)}
          </Text>
          {shownFeatures.map((f) => (
            <View key={f.key} style={styles.featureRow}>
              <MaterialCommunityIcons
                name={FEATURE_ICONS[f.key]}
                size={24}
                color={UNITERZ_PRO_BADGE_GOLD.bright}
              />
              <View style={styles.featureCopy}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureDetail}>{f.detail}</Text>
              </View>
            </View>
          ))}
          <Pressable
            onPress={() => setAllFeatures((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: allFeatures }}
            style={({ pressed }) => [styles.moreBtn, pressed && styles.pressed]}
          >
            <Text style={styles.moreBtnText}>
              {allFeatures
                ? proSubscribeLessFeaturesLabel(lang)
                : proSubscribeMoreFeaturesLabel(
                    lang,
                    features.length - TOP_FEATURES.length
                  )}
            </Text>
          </Pressable>
        </View>

        {trialSelected ? (
          <Pressable
            disabled={busy}
            onPress={() => void checkout("paid")}
            accessibilityRole="button"
            style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}
          >
            <Text style={styles.textBtnLabel}>
              {proSubscribeBuyWithoutTrialLabel(lang, selected.label)}
            </Text>
          </Pressable>
        ) : null}

        <PurchaseFootnotesNative
          lang={lang}
          seasonNote={planId === "season" ? seasonPassBlurb(lang) : null}
          restoreDisabled={!iapReady || busy}
          onRestore={() => void restore()}
        />
      </ScrollView>

      <View style={[styles.checkout, { paddingBottom: checkoutPadBottom }]}>
        <View style={styles.todayRow}>
          <Text style={styles.todayLabel}>{proSubscribeTodayLabel(lang)}</Text>
          <Text style={styles.todayValue}>
            {trialSelected ? proSubscribeTodayFreeLabel(lang) : priceFor(planId)}
          </Text>
        </View>
        <Pressable
          disabled={busy}
          onPress={() => void checkout(trialSelected ? "trial" : "paid")}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy }}
          style={({ pressed }) => [
            styles.primaryBtn,
            busy && styles.primaryBtnDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[styles.primaryBtnText, busy && styles.primaryBtnTextDisabled]}
          >
            {busy
              ? proSubscribeProcessingLabel(lang)
              : trialSelected
                ? proSubscribeStartTrialLabel(lang)
                : proSubscribeBuyLabel(lang, selected.label)}
          </Text>
        </Pressable>
        <Text style={styles.checkoutNote}>
          {planId === "season"
            ? proSubscribeCtaSeasonNote(lang)
            : trialSelected
              ? proSubscribeCtaTrialNote(lang, priceWithPeriod)
              : proSubscribeCtaPaidNote(lang, priceWithPeriod)}
        </Text>
      </View>

      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={proSubscribeCloseLabel(lang)}
        style={({ pressed }) => [
          styles.closeBtn,
          { top: topInset + 8 },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.closeCircle}>
          <MaterialCommunityIcons name="close" size={20} color="#ffffff" />
        </View>
      </Pressable>
    </View>
  );
}

function planFeatures(
  lang: LocalizedLang,
  plan: ProSubscribePreviewPlan
): FeatureItem[] {
  const items: FeatureItem[] = [
    ...plan.features.map((f) => ({
      key: f.icon,
      title: L(lang, f.title),
      detail: L(lang, f.detail),
    })),
    {
      key: "noAds",
      title: proSubscribeNoAdsTitle(lang),
      detail: proSubscribeNoAdsDetail(lang),
    },
  ];
  const rank = (k: FeatureKey) => {
    const i = TOP_FEATURES.indexOf(k);
    return i < 0 ? TOP_FEATURES.length : i;
  };
  return items.sort((a, b) => rank(a.key) - rank(b.key));
}

const LEGAL_URLS: Record<ProLegalLinkKind, string> = {
  terms: TERMS_URL,
  privacy: PRIVACY_POLICY_URL,
  tokushoho: TOKUSHOHO_URL,
};

function PurchaseFootnotesNative({
  lang,
  seasonNote,
  restoreDisabled,
  onRestore,
}: {
  lang: LocalizedLang;
  seasonNote: string | null;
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
      <Text style={styles.footnoteLine}>{proSubscribeTrialLiveMicroNote(lang)}</Text>
      {seasonNote ? <Text style={styles.footnoteLine}>· {seasonNote}</Text> : null}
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
  sheet: { backgroundColor: "#080a10" },
  scroll: { flex: 1 },
  body: { padding: 16, paddingBottom: 24, gap: 20 },
  pressed: { opacity: 0.72 },
  hero: { minHeight: 128, justifyContent: "center", overflow: "hidden", gap: 4 },
  heroImage: { position: "absolute", top: 0, bottom: 0, right: -56, width: "80%", height: "100%" },
  heroTitle: {
    fontFamily: JP_700,
    fontSize: 24,
    lineHeight: 32,
    color: UNITERZ_PRO_BADGE_GOLD.bright,
  },
  heroSub: {
    maxWidth: "60%",
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.86)",
  },
  closeBtn: {
    position: "absolute",
    right: 8,
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(8,10,16,0.78)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  footnotes: {
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.1)",
    gap: 6,
  },
  footnoteSectionTitle: {
    fontFamily: OXANIUM_800,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    color: "#ffffff",
    marginBottom: 4,
  },
  footnoteLine: {
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(255,255,255,0.7)",
  },
  disclaimer: {
    marginTop: 10,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    color: "rgba(255,255,255,0.7)",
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
    fontSize: 12,
    paddingVertical: 14,
    color: "#a5f3fc",
  },
  restoreBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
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
  planList: { gap: 8 },
  planRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: 2,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  planRowOn: {
    borderColor: UNITERZ_PRO_BADGE_GOLD.bright,
    backgroundColor: "rgba(244,223,154,0.1)",
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: UNITERZ_PRO_BADGE_GOLD.bright },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: UNITERZ_PRO_BADGE_GOLD.bright,
  },
  planCopy: { flex: 1, minWidth: 0 },
  planNameRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  planName: { fontFamily: OXANIUM_700, fontSize: 16, lineHeight: 22, color: "#ffffff" },
  recommended: {
    fontFamily: JP_700,
    fontSize: 11,
    lineHeight: 18,
    paddingHorizontal: 8,
    borderRadius: 2,
    overflow: "hidden",
    color: "#120e08",
    backgroundColor: UNITERZ_PRO_BADGE_GOLD.bright,
  },
  planSub: { fontSize: 12, lineHeight: 18, color: "rgba(255,255,255,0.7)" },
  planPriceCol: { alignItems: "flex-end" },
  planPrice: { fontFamily: OXANIUM_800, fontSize: 20, lineHeight: 26, color: "#ffffff" },
  planUnit: { fontSize: 12, lineHeight: 16, color: "rgba(255,255,255,0.7)" },
  featureList: { gap: 12 },
  sectionTitle: { fontFamily: JP_700, fontSize: 16, lineHeight: 24, color: "#ffffff" },
  featureRow: { flexDirection: "row", gap: 12 },
  featureCopy: { flex: 1, minWidth: 0 },
  featureTitle: { fontFamily: JP_700, fontSize: 14, lineHeight: 22, color: "#ffffff" },
  featureDetail: { fontSize: 13, lineHeight: 20, color: "rgba(255,255,255,0.7)" },
  moreBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  moreBtnText: { fontFamily: JP_600, fontSize: 13, color: "#ffffff" },
  textBtn: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  textBtnLabel: {
    fontFamily: JP_600,
    fontSize: 13,
    color: "rgba(255,255,255,0.86)",
    textDecorationLine: "underline",
  },
  checkout: {
    paddingTop: 12,
    paddingHorizontal: 16,
    gap: 8,
    backgroundColor: "#0e121b",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.14)",
  },
  todayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  todayLabel: { fontSize: 13, lineHeight: 20, color: "rgba(255,255,255,0.86)" },
  todayValue: {
    fontFamily: JP_700,
    fontSize: 18,
    lineHeight: 26,
    color: UNITERZ_PRO_BADGE_GOLD.bright,
  },
  primaryBtn: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 2,
    backgroundColor: "#fcd34d",
  },
  primaryBtnDisabled: { backgroundColor: "rgba(255,255,255,0.14)" },
  primaryBtnText: {
    fontFamily: JP_700,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    color: "#120e08",
  },
  primaryBtnTextDisabled: { color: "rgba(255,255,255,0.7)" },
  checkoutNote: {
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(255,255,255,0.76)",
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
