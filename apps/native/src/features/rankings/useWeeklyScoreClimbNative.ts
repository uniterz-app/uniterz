import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { rankClimbSlotKey } from "../../../../../lib/rankings/rankClimbSlot";
import {
  buildWeeklyScoreClimbDevMock,
  type WeeklyScoreClimb,
} from "../../../../../lib/rankings/weeklyScoreClimbTypes";
import { fetchWeeklyScoreClimbNative } from "./fetchWeeklyScoreClimbNative";
import {
  hasSeenRankClimbNative,
  markRankClimbSeenNative,
} from "./rankClimbSeenNative";

type ActiveClimb = Extract<WeeklyScoreClimb, { play: true }> & {
  /** __DEV__ の仮データ */
  preview?: boolean;
};

/**
 * ランキングタブ表示中に、未視聴の順位演出があれば返す。
 * PICK UP 週間スコアの前日比のみ（API 側の定義どおり）。
 */
export function useWeeklyScoreClimbNative(active: boolean): {
  climb: ActiveClimb | null;
  dismiss: () => void;
} {
  const [uid, setUid] = useState<string | null>(auth.currentUser?.uid ?? null);
  const [climb, setClimb] = useState<ActiveClimb | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? null);
    });
  }, []);

  useEffect(() => {
    if (!active || !uid) {
      setClimb(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const remote = await fetchWeeklyScoreClimbNative();
      if (cancelled) return;
      let next: ActiveClimb | null = null;
      if (remote?.play === true) {
        const seen = await hasSeenRankClimbNative(uid, remote.slotKey);
        if (!seen) next = remote;
      } else if (__DEV__) {
        const slotKey = `dev-${rankClimbSlotKey()}`;
        const seen = await hasSeenRankClimbNative(uid, slotKey);
        if (!seen) {
          next = { ...buildWeeklyScoreClimbDevMock(slotKey), preview: true };
        }
      }
      if (!cancelled) setClimb(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [active, uid]);

  const dismiss = useCallback(() => {
    const current = climb;
    setClimb(null);
    if (!uid || !current) return;
    void markRankClimbSeenNative(uid, current.slotKey);
  }, [climb, uid]);

  return { climb, dismiss };
}
