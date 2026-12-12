/**
 * __DEV__ — スポンサー案内の見た目確認。
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import MobilePageShell from "../../profile/mobileScreens/MobilePageShell";
import { JP_600, JP_700 } from "../../profile/reports/reportThemeNative";
import PostPredictSponsorModalNative, {
  type PostPredictSponsorAdCopy,
} from "./PostPredictSponsorModalNative";
import {
  LiningFeedCardNative,
  LiningLargeBannerNative,
  LiningSlimBannerNative,
} from "./LiningSponsorFormatMocksNative";
import {
  BallersFeedCardNative,
  BallersLargeBannerNative,
  BallersSlimBannerNative,
} from "./BallersSponsorFormatMocksNative";
import {
  ToppsFeedCardNative,
  ToppsLargeBannerNative,
  ToppsSlimBannerNative,
} from "./ToppsSponsorFormatMocksNative";
import {
  WowFeedCardNative,
  WowLargeBannerNative,
  WowSlimBannerNative,
} from "./WowSponsorFormatMocksNative";

const LINING_COURT = require("../../../../assets/ads/li-ning-curry-court.jpg");
const LINING_JACKET = require("../../../../assets/ads/li-ning-curry-jacket.jpg");
const LINING_RED = "#E10600";
const LINING_CTA = "シューズをチェック";
const LINING_BODY = "NBAの興奮を、あなたの足元に。";

const WOW_LOCKUP = require("../../../../assets/ads/way-of-wade-campaign.jpg");
const WOW_WIDE = require("../../../../assets/ads/way-of-wade-wide.jpg");
const WOW_COURT = require("../../../../assets/ads/way-of-wade-court.jpg");
const WOW_BODY = "Way of Wade。日本公式オンラインストアへ。";
const WOW_CTA = "公式サイトを見る";

const WOW_PATTERNS: { id: string; label: string; title: string; ad: PostPredictSponsorAdCopy }[] =
  [
    {
      id: "wow-1",
      label: "WAY OF WADE 1",
      title: "NBAを観る。予想する。そして、自分もコートへ。",
      ad: {
        hero: WOW_WIDE,
        heroLabel: "Way of Wade（掲載例）",
        title: "NBAを観る。予想する。そして、自分もコートへ。",
        body: WOW_BODY,
        cta: WOW_CTA,
      },
    },
    {
      id: "wow-2",
      label: "WAY OF WADE 2",
      title: "コートで、自分だけの道を切り拓け。",
      ad: {
        hero: WOW_COURT,
        heroLabel: "Way of Wade（掲載例）",
        title: "コートで、自分だけの道を切り拓け。",
        body: WOW_BODY,
        cta: WOW_CTA,
      },
    },
    {
      id: "wow-3",
      label: "WAY OF WADE 3",
      title: "次のプレーを、Way of Wadeと。",
      ad: {
        hero: WOW_LOCKUP,
        heroLabel: "Way of Wade（掲載例）",
        title: "次のプレーを、Way of Wadeと。",
        body: WOW_BODY,
        cta: WOW_CTA,
        heroResizeMode: "contain",
      },
    },
  ];

const BALLERS_COURT = require("../../../../assets/ads/nba-ballers-mystery-bg-wide.jpg");
const BALLERS_UNBOX = require("../../../../assets/ads/nba-ballers-mystery-bg-ball.jpg");
const BALLERS_GOLD = "#F0B429";
const BALLERS_CTA = "NBA Ballersをチェック";

const BALLERS_PATTERNS: { id: string; label: string; title: string; ad: PostPredictSponsorAdCopy }[] =
  [
    {
      id: "ballers-1",
      label: "NBA BALLERS 1",
      title: "憧れのNBAスターを、手のひらに。",
      ad: {
        hero: BALLERS_COURT,
        heroLabel: "NBA Ballers（掲載例）",
        title: "憧れのNBAスターを、手のひらに。",
        body: "自分だけのドリームチームを作ろう。",
        cta: BALLERS_CTA,
        ctaBackground: BALLERS_GOLD,
        ctaLabelColor: "#1a1204",
        heroResizeMode: "contain",
      },
    },
    {
      id: "ballers-2",
      label: "NBA BALLERS 2",
      title: "勝者を予想した。次は、誰を引き当てる？",
      ad: {
        hero: BALLERS_UNBOX,
        heroLabel: "NBA Ballers（掲載例）",
        title: "勝者を予想した。次は、誰を引き当てる？",
        body: "開けるまで、誰が出るかわからない。",
        cta: BALLERS_CTA,
        ctaBackground: BALLERS_GOLD,
        ctaLabelColor: "#1a1204",
        heroResizeMode: "contain",
      },
    },
  ];

const TOPPS_STACK = require("../../../../assets/ads/topps-chrome-stack.jpg");
const TOPPS_CARD = require("../../../../assets/ads/topps-foil-card.jpg");
const TOPPS_BODY = "予想した選手を、カードで手元に。";
const TOPPS_CTA = "ラインナップを見る";

const TOPPS_PATTERNS: { id: string; label: string; title: string; ad: PostPredictSponsorAdCopy }[] =
  [
    {
      id: "topps-1",
      label: "TOPPS 1",
      title: "今夜の試合が、1枚になる。",
      ad: {
        hero: TOPPS_STACK,
        heroLabel: "Topps（掲載例）",
        title: "今夜の試合が、1枚になる。",
        body: TOPPS_BODY,
        cta: TOPPS_CTA,
        cardChrome: true,
      },
    },
    {
      id: "topps-2",
      label: "TOPPS 2",
      title: "その一枚を、手元に。",
      ad: {
        hero: TOPPS_CARD,
        heroLabel: "Topps（掲載例）",
        title: "その一枚を、手元に。",
        body: TOPPS_BODY,
        cta: TOPPS_CTA,
        cardChrome: true,
      },
    },
  ];

const LINING_PATTERNS: { id: string; label: string; title: string; ad: PostPredictSponsorAdCopy }[] =
  [
    {
      id: "lining-1",
      label: "LI-NING 1",
      title: "予想の次は、自分のプレーを。",
      ad: {
        hero: LINING_COURT,
        heroLabel: "Li-Ning（掲載例）",
        title: "予想の次は、自分のプレーを。",
        body: LINING_BODY,
        cta: LINING_CTA,
        ctaBackground: LINING_RED,
        ctaLabelColor: "#fff8f6",
      },
    },
    {
      id: "lining-2",
      label: "LI-NING 2",
      title: "その一歩が、ゲームを変える。",
      ad: {
        hero: LINING_JACKET,
        heroLabel: "Li-Ning（掲載例）",
        title: "その一歩が、ゲームを変える。",
        body: LINING_BODY,
        cta: LINING_CTA,
        ctaBackground: LINING_RED,
        ctaLabelColor: "#fff8f6",
      },
    },
  ];

/** 提案スクショ用。撮ったら false。 */
const WOW_DEV_OPEN_MODAL = false;
const LINING_DEV_OPEN_MODAL = false;

export default function PostPredictSponsorPreviewScreenNative({
  onClose,
}: {
  onClose: () => void;
}) {
  const [ad, setAd] = useState<PostPredictSponsorAdCopy | "2k" | null>(
    LINING_DEV_OPEN_MODAL
      ? LINING_PATTERNS[0].ad
      : WOW_DEV_OPEN_MODAL
        ? WOW_PATTERNS[1].ad
        : null
  );

  return (
    <MobilePageShell title="予想完了広告" onClose={onClose} eyebrow="DEV">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        <Text style={styles.section}>NBA BALLERS</Text>
        <Text style={styles.hint}>集める、と開ける。提案用。</Text>
        <BallersSlimBannerNative />
        <BallersLargeBannerNative />
        <BallersFeedCardNative />

        <Text style={[styles.section, styles.sectionGap]}>TOPPS FORMATS</Text>
        <Text style={styles.hint}>カード。バッシュとは別。提案用。</Text>
        <ToppsSlimBannerNative />
        <ToppsLargeBannerNative />
        <ToppsFeedCardNative />

        <Text style={[styles.section, styles.sectionGap]}>LI-NING FORMATS</Text>
        <Text style={styles.hint}>Way of Wade とは別ビジュアル。提案用。</Text>
        <LiningSlimBannerNative />
        <LiningLargeBannerNative />
        <LiningFeedCardNative />

        <Text style={[styles.section, styles.sectionGap]}>WAY OF WADE FORMATS</Text>
        <Text style={styles.hint}>モーダル以外の形。提案用。</Text>
        <WowSlimBannerNative />
        <WowLargeBannerNative />
        <WowFeedCardNative />

        <Text style={[styles.section, styles.sectionGap]}>MODAL</Text>
        <Text style={styles.hint}>予想完了直後の枠。</Text>
        {BALLERS_PATTERNS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setAd(p.ad)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <Text style={styles.rowLabel}>{p.label}</Text>
            <Text style={styles.rowTitle}>{p.title}</Text>
          </Pressable>
        ))}
        {TOPPS_PATTERNS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setAd(p.ad)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <Text style={styles.rowLabel}>{p.label}</Text>
            <Text style={styles.rowTitle}>{p.title}</Text>
          </Pressable>
        ))}
        {LINING_PATTERNS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setAd(p.ad)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <Text style={styles.rowLabel}>{p.label}</Text>
            <Text style={styles.rowTitle}>{p.title}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setAd("2k")}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <Text style={styles.rowLabel}>2K MOBILE</Text>
          <Text style={styles.rowTitle}>予想の次は、自分でプレイ。</Text>
        </Pressable>
        {WOW_PATTERNS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setAd(p.ad)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <Text style={styles.rowLabel}>{p.label}</Text>
            <Text style={styles.rowTitle}>{p.title}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <PostPredictSponsorModalNative
        visible={ad != null}
        ad={ad === "2k" ? undefined : ad ?? undefined}
        onCta={() => setAd(null)}
        onClose={() => setAd(null)}
      />
    </MobilePageShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 14,
  },
  section: {
    color: "#00f5ff",
    fontFamily: JP_700,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  sectionGap: {
    marginTop: 10,
  },
  hint: {
    color: "rgba(255,255,255,0.45)",
    fontFamily: JP_600,
    fontSize: 12,
    marginTop: -6,
  },
  row: {
    borderWidth: 1,
    borderColor: "rgba(0,245,255,0.28)",
    backgroundColor: "rgba(0,245,255,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowPressed: {
    backgroundColor: "rgba(0,245,255,0.14)",
  },
  rowLabel: {
    color: "#00f5ff",
    fontFamily: JP_700,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  rowTitle: {
    color: "rgba(255,255,255,0.92)",
    fontFamily: JP_700,
    fontSize: 15,
  },
});
