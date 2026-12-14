/**
 * トレードマシン — みんなの案フィード。
 */
import { StyleSheet, Text, View } from "react-native";
import {
  NBA_TRADE_MACHINE_POST_MOCKS,
  nbaTradeMachinePostMatchesTeam,
  type NbaTradeMachinePost,
} from "../../../../../../../lib/predict/nbaTradeMachinePost";
import TradeMachinePostCardNative from "./TradeMachinePostCardNative";
import { TRADE_JA_BODY_FONT, TRADE_JA_FONT } from "./tradeMachineFonts";

type Props = {
  posts?: readonly NbaTradeMachinePost[];
  teamAbbr?: string | null;
  nowMs?: number;
  onPressPost?: (post: NbaTradeMachinePost) => void;
};

export default function TradeMachinePostFeedNative({
  posts = NBA_TRADE_MACHINE_POST_MOCKS,
  teamAbbr = null,
  nowMs = Date.now(),
  onPressPost,
}: Props) {
  const rows = [...posts]
    .filter((p) => nbaTradeMachinePostMatchesTeam(p, teamAbbr))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  if (rows.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>まだ案がない</Text>
        <Text style={styles.emptyBody}>
          マシンで組んだトレードを投稿すると、ここに並びます。
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {rows.map((post) => (
        <TradeMachinePostCardNative
          key={post.id}
          post={post}
          nowMs={nowMs}
          onPress={onPressPost}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  empty: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    gap: 8,
    alignItems: "center",
  },
  emptyTitle: {
    fontFamily: TRADE_JA_FONT,
    fontSize: 15,
    color: "rgba(244,246,248,0.75)",
  },
  emptyBody: {
    fontFamily: TRADE_JA_BODY_FONT,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(244,246,248,0.45)",
    textAlign: "center",
  },
});
