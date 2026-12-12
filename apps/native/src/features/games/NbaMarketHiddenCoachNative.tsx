/**
 * 未予想の試合で、みんなの割合が出る位置をアカウントごとに 1 回だけ案内する。
 */
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFirebaseUser } from "../../auth/FirebaseUserProvider";
import NbaStatsWindowCoachNative from "./stats/NbaStatsWindowCoachNative";

const SEEN_ID = "nba-market-hidden-coach";

export default function NbaMarketHiddenCoachNative({
  active,
  language,
}: {
  active: boolean;
  language: string;
}) {
  const ref = useRef<View>(null);
  const { fUser, status } = useFirebaseUser();
  const uid = fUser?.uid ?? null;
  const [showSlot, setShowSlot] = useState(false);
  const ja = language === "ja";

  useEffect(() => {
    if (!active || status !== "ready" || !uid) {
      setShowSlot(false);
      return;
    }
    let cancelled = false;
    void AsyncStorage.getItem(`${SEEN_ID}:${uid}`)
      .then((seen) => {
        if (!cancelled) setShowSlot(!seen);
      })
      .catch(() => {
        if (!cancelled) setShowSlot(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, status, uid]);

  if (!showSlot) return null;

  return (
    <>
      <View ref={ref} collapsable={false} style={{ height: 28, marginTop: 6 }} />
      <NbaStatsWindowCoachNative
        targetRef={ref}
        active
        language={language}
        seenId={SEEN_ID}
        title={ja ? "みんなの割合は、まだ出ません" : "Crowd pick is hidden"}
        body={
          ja
            ? "予想を送るまで、この位置にみんなの割合は出ません。送ったあとと、試合が始まってからは、ここに出ます。試合が始まると、他の人の予想投稿も見られます。これまでは試合が終わるまで見えませんでした。"
            : "The crowd split stays hidden until you submit a pick. After you submit, and once the game starts, it shows here. Other people's picks can be opened after tip-off. They stayed hidden until the game ended before."
        }
        onDismiss={() => setShowSlot(false)}
      />
    </>
  );
}
