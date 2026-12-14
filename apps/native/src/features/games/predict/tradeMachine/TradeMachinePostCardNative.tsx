/**
 * トレードマシン — みんなの案フィード用カード。
 * 誰が組んだか・成立／不可・GETS の要約を出す。
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NbaTradeMachinePost } from "../../../../../../../lib/predict/nbaTradeMachinePost";
import { teamColorRgba } from "../../../../../../../lib/team-colors";
import { RankingsAvatarNative } from "../../../rankings/RankingsAvatarAndTabs";
import {
  tradeMachineGlowStyle,
  tradeMachineMark,
  tradeMachineReadOnDark,
} from "./tradeMachineColors";
import {
  TRADE_JA_BODY_FONT,
  TRADE_JA_FONT,
  TRADE_METRIC_FONT,
  TRADE_TAB_FONT,
} from "./tradeMachineFonts";

type Props = {
  post: NbaTradeMachinePost;
  nowMs?: number;
  onPress?: (post: NbaTradeMachinePost) => void;
};

const PASS = "#3DFF9A";
const FAIL = "#FF5C7A";

function formatAge(createdAtMs: number, nowMs: number): string {
  const ago = Math.max(0, nowMs - createdAtMs);
  const h = Math.round(ago / (60 * 60 * 1000));
  if (h < 1) return "たった今";
  if (h < 24) return `${h}時間前`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}日前`;
  const dt = new Date(createdAtMs);
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}`;
}

function GetsBlock({
  teamId,
  abbr,
  fromParts,
}: NbaTradeMachinePost["receives"][number]) {
  const mark = tradeMachineMark(teamId);
  const accent = tradeMachineReadOnDark(mark);
  return (
    <View
      style={[
        styles.gets,
        {
          borderColor: teamColorRgba(accent, 0.45),
          backgroundColor: teamColorRgba(accent, 0.08),
        },
      ]}
    >
      <View style={styles.getsHead}>
        <Text style={[styles.getsLabel, { color: accent }]}>GETS</Text>
        <Text style={[styles.getsAbbr, { color: accent }]}>{abbr}</Text>
      </View>
      {fromParts.map((part) => (
        <View key={`${abbr}:${part.fromAbbr}`} style={styles.fromPart}>
          <Text style={styles.fromTag}>from {part.fromAbbr}</Text>
          {part.assets.map((asset, i) => (
            <View
              key={`${asset.label}:${i}`}
              style={styles.assetRow}
            >
              <View style={[styles.assetRail, { backgroundColor: accent }]} />
              <Text style={styles.assetLabel} numberOfLines={1}>
                {asset.label}
              </Text>
              {asset.meta ? (
                <Text style={styles.assetMeta}>{asset.meta}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export default function TradeMachinePostCardNative({
  post,
  nowMs = Date.now(),
  onPress,
}: Props) {
  const passed = post.verdict === "pass";
  const accent = passed ? PASS : FAIL;
  const dual = post.receives.length === 2;
  const body = (
    <View
      style={[
        styles.card,
        tradeMachineGlowStyle(accent, "soft"),
        { borderColor: `${accent}73` },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.avatarWrap}>
          <RankingsAvatarNative
            photoURL={post.authorPhotoURL}
            label={post.authorName}
            size={28}
            square
          />
        </View>
        <Text style={styles.author} numberOfLines={1}>
          {post.authorName}
        </Text>
        <Text style={styles.age}>{formatAge(post.createdAtMs, nowMs)}</Text>
      </View>

      <View style={styles.matchup}>
        {post.teamAbbrs.map((abbr, i) => (
          <View key={`${abbr}:${i}`} style={styles.matchupPart}>
            {i > 0 ? <Text style={styles.swap}>⇄</Text> : null}
            <Text style={styles.matchupAbbr}>{abbr}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.verdictPill, { borderColor: `${accent}99` }]}>
        <View style={[styles.verdictDot, { backgroundColor: accent }]} />
        <Text style={[styles.verdictTitle, { color: accent }]} numberOfLines={1}>
          {post.verdictTitle}
        </Text>
      </View>

      {!passed && post.failReason ? (
        <Text style={styles.failReason}>{post.failReason}</Text>
      ) : null}

      {post.receives.length > 0 ? (
        <View style={dual ? styles.getsRow : styles.getsStack}>
          {post.receives.map((recv) => (
            <View
              key={recv.teamId}
              style={dual ? styles.getsHalf : undefined}
            >
              <GetsBlock {...recv} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      onPress={() => onPress(post)}
      accessibilityRole="button"
      accessibilityLabel={`${post.authorName}のトレード案`}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 2,
    backgroundColor: "rgba(8,10,16,0.94)",
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatarWrap: {
    width: 28,
    height: 28,
    borderRadius: 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  author: {
    flex: 1,
    fontFamily: TRADE_JA_FONT,
    fontSize: 13,
    color: "rgba(244,246,248,0.9)",
  },
  age: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 11,
    color: "rgba(244,246,248,0.4)",
  },
  matchup: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  matchupPart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  matchupAbbr: {
    fontFamily: TRADE_TAB_FONT,
    fontSize: 28,
    letterSpacing: 1,
    color: "#F4F6F8",
  },
  swap: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 16,
    color: "rgba(0,245,255,0.75)",
    marginHorizontal: 6,
  },
  verdictPill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  verdictDot: { width: 6, height: 6 },
  verdictTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 12,
    letterSpacing: 0.3,
  },
  failReason: {
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 12,
    lineHeight: 17,
    color: "rgba(255,180,190,0.9)",
    textAlign: "center",
  },
  getsRow: {
    flexDirection: "row",
    gap: 8,
  },
  getsStack: {
    gap: 8,
  },
  getsHalf: {
    flex: 1,
    minWidth: 0,
  },
  gets: {
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 8,
    paddingTop: 7,
    paddingBottom: 8,
    gap: 6,
  },
  getsHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 6,
  },
  getsLabel: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 10,
    letterSpacing: 1,
  },
  getsAbbr: {
    fontFamily: TRADE_TAB_FONT,
    fontSize: 18,
    letterSpacing: 0.8,
  },
  fromPart: { gap: 3 },
  fromTag: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 9,
    letterSpacing: 0.4,
    color: "rgba(244,246,248,0.38)",
  },
  assetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  assetRail: {
    width: 2,
    alignSelf: "stretch",
    minHeight: 12,
  },
  assetLabel: {
    flex: 1,
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 12,
    color: "rgba(244,246,248,0.9)",
  },
  assetMeta: {
    fontFamily: TRADE_METRIC_FONT,
    fontSize: 10,
    color: "rgba(244,246,248,0.5)",
  },
});
