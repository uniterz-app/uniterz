// functions/src/updateUserStreak.ts

import { FieldValue } from "firebase-admin/firestore";
import { predictionWin } from "./predictionWin";
import type { SettlementGameInput } from "./settlementGame";
import { leagueToSport } from "./settlementGame";
import {
  streakApplyMarkerRef,
  streakResultFromUserSnap,
} from "./updateUserStreakInternals";
import { nbaSeasonKeyFromDateJST } from "./rankings/nbaSeason";

/**
 * games/{gameId}: set `suppressStreakIncrementV2: true` to skip all streak writes for that game (no stats updates, no per-user markers).
 * Typical use: after the first streak apply, flip this on before re-finalizing to avoid a second increment.
 * If true before the first finalize, this game never updates streaks.
 */
export const SUPPRESS_STREAK_INCREMENT_V2_FIELD = "suppressStreakIncrementV2";

/** ユーザーごとに書き込み先が別なので並列でよい。onGameFinalV2 の 540 秒に収める */
const STREAK_UPDATE_CONCURRENCY = 20;

/** users / cumulative へ後から1回だけ写す連勝。確定トランザクションがまとめて書く */
export type StreakDenorm = {
  basketball: number;
  football: number;
  maxBasketball: number;
  maxFootball: number;
  maxLoseStreak: number;
  /** 今回の競技の連勝（負け中は 0）。cumulative.activeWinStreak にそのまま載せる */
  activeWinStreak: number;
  streakSeasonKeyBasketball: string | null;
};

export type UpdatedUserStreakResult = {
  uid: string;
  didWin: boolean;
  currentStreak: number;
  activeWinStreak: number;
  maxWinStreak: number;
  maxLoseStreak: number;
  denorm?: StreakDenorm;
};

/** 公開プロフィール（users）に載せる連勝 */
export function streakUsersPatch(denorm: StreakDenorm): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    streakBySport: { basketball: denorm.basketball, football: denorm.football },
    currentStreak: denorm.basketball,
    streakFootball: denorm.football,
    maxStreak: denorm.maxBasketball,
  };
  if (denorm.streakSeasonKeyBasketball) {
    patch.streakSeasonKeyBasketball = denorm.streakSeasonKeyBasketball;
  }
  patch.updatedAt = FieldValue.serverTimestamp();
  return patch;
}

/** 通算（cumulative_stats）に載せる連勝 */
export function streakCumulativePatch(denorm: StreakDenorm): Record<string, unknown> {
  const activeB = denorm.basketball > 0 ? denorm.basketball : 0;
  const activeF = denorm.football > 0 ? denorm.football : 0;
  return {
    ...streakUsersPatch(denorm),
    activeWinStreak: denorm.activeWinStreak,
    activeWinStreakBasketball: activeB,
    activeWinStreakFootball: activeF,
  };
}

type StreakBySportState = {
  basketball: number;
  football: number;
  maxBasketball: number;
  maxFootball: number;
};

function migrateStreakBySport(
  snap: FirebaseFirestore.DocumentSnapshot
): StreakBySportState {
  const sb = snap.get("streakBySport") as
    | { basketball?: number; football?: number }
    | undefined;
  const mb = snap.get("maxWinStreakBySport") as
    | { basketball?: number; football?: number }
    | undefined;

  if (sb && typeof sb === "object") {
    return {
      basketball: Number(sb.basketball ?? 0),
      football: Number(sb.football ?? 0),
      maxBasketball:
        typeof mb?.basketball === "number"
          ? mb.basketball
          : Number(snap.get("maxWinStreak") ?? 0),
      maxFootball:
        typeof mb?.football === "number" ? mb.football : 0,
    };
  }

  const legacy = snap.get("currentStreak") ?? 0;
  const maxLegacy = snap.get("maxWinStreak") ?? 0;
  return {
    basketball: typeof legacy === "number" ? legacy : 0,
    football: 0,
    maxBasketball: typeof maxLegacy === "number" ? maxLegacy : 0,
    maxFootball: 0,
  };
}

function toGameStartDate(v: unknown): Date | null {
  if (v && typeof v === "object" && typeof (v as { toDate?: () => Date }).toDate === "function") {
    try {
      return (v as { toDate: () => Date }).toDate();
    } catch {
      return null;
    }
  }
  if (v instanceof Date && Number.isFinite(v.getTime())) return v;
  if (typeof v === "number" && Number.isFinite(v)) return new Date(v);
  return null;
}

export async function updateUserStreak({
  db,
  gameId,
  settlementGame,
  postsSnap: postsSnapInput,
}: {
  db: FirebaseFirestore.Firestore;
  gameId: string;
  settlementGame: SettlementGameInput;
  /** fetchGameContext で取得済みの posts — 省略時のみ再クエリ */
  postsSnap?: FirebaseFirestore.QuerySnapshot;
}): Promise<Map<string, UpdatedUserStreakResult>> {
  const postsSnap =
    postsSnapInput ??
    (await db
      .collection("posts")
      .where("gameId", "==", gameId)
      .where("schemaVersion", "==", 2)
      .get());

  const userResult = new Map<string, boolean>();

  postsSnap.docs.forEach((d) => {
    const p = d.data();
    if (!p.authorUid) return;
    if (userResult.has(p.authorUid)) return;

    const isWin = predictionWin(p.prediction, settlementGame);
    userResult.set(p.authorUid, isWin);
  });

  const updatedMap = new Map<string, UpdatedUserStreakResult>();

  const gameSnap = await db.doc(`games/${gameId}`).get();
  const suppressStreakForGame =
    gameSnap.get(SUPPRESS_STREAK_INCREMENT_V2_FIELD) === true;

  const sportKey = leagueToSport(settlementGame.league);
  const basketballSeasonKey = nbaSeasonKeyFromDateJST(
    toGameStartDate(gameSnap.get("startAt")) ??
      toGameStartDate(gameSnap.get("startAtMs")) ??
      new Date()
  );

  if (suppressStreakForGame) {
    const entries = [...userResult.entries()];
    await Promise.all(
      entries.map(async ([uid, didWin]) => {
        const snap = await db.doc(`user_stats_v2/${uid}`).get();
        updatedMap.set(
          uid,
          streakResultFromUserSnap(uid, didWin, snap, sportKey)
        );
      })
    );
    return updatedMap;
  }

  const applyForUser = async (uid: string, didWin: boolean) => {
    const userRef = db.doc(`user_stats_v2/${uid}`);
    const markerRef = streakApplyMarkerRef(db, gameId, uid);

    const updated = await db.runTransaction<UpdatedUserStreakResult>(
      async (tx) => {
        const markerSnap = await tx.get(markerRef);
        if (markerSnap.exists) {
          const snap = await tx.get(userRef);
          const current = streakResultFromUserSnap(uid, didWin, snap, sportKey);
          // 採点は当時の連勝。プロフィールに写す denorm は最新のままにする。
          const saved = markerSnap.get("activeWinStreak");
          return Number.isSafeInteger(saved) && saved >= 0
            ? { ...current, activeWinStreak: saved }
            : current;
        }

        const snap = await tx.get(userRef);

        let maxLose = snap.get("maxLoseStreak") ?? 0;

        const st = migrateStreakBySport(snap);
        let curB = st.basketball;
        let curF = st.football;
        let maxB = st.maxBasketball;
        let maxF = st.maxFootball;

        /** NBA 連勝はシーズンをまたがない（26-27 に前シーズンを持ち込まない） */
        if (sportKey === "basketball") {
          const storedSeason = String(snap.get("streakSeasonKeyBasketball") ?? "");
          if (storedSeason !== basketballSeasonKey) {
            curB = 0;
          }
        }

        if (sportKey === "football") {
          if (didWin) {
            curF = curF > 0 ? curF + 1 : 1;
            if (curF > maxF) maxF = curF;
          } else {
            curF = curF < 0 ? curF - 1 : -1;
            if (Math.abs(curF) > maxLose) {
              maxLose = Math.abs(curF);
            }
          }
        } else {
          if (didWin) {
            curB = curB > 0 ? curB + 1 : 1;
            if (curB > maxB) maxB = curB;
          } else {
            curB = curB < 0 ? curB - 1 : -1;
            if (Math.abs(curB) > maxLose) {
              maxLose = Math.abs(curB);
            }
          }
        }

        const activeWinStreak =
          sportKey === "football"
            ? curF > 0
              ? curF
              : 0
            : curB > 0
              ? curB
              : 0;

        const currentForSport = sportKey === "football" ? curF : curB;
        const basketballSeasonPatch =
          sportKey === "basketball"
            ? { streakSeasonKeyBasketball: basketballSeasonKey }
            : {};

        tx.set(
          userRef,
          {
            streakBySport: { basketball: curB, football: curF },
            maxWinStreakBySport: { basketball: maxB, football: maxF },
            currentStreak: curB,
            streakFootball: curF,
            maxWinStreak: maxB,
            maxWinStreakFootball: maxF,
            maxLoseStreak: maxLose,
            maxStreak: maxB,
            ...basketballSeasonPatch,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        tx.set(markerRef, {
          activeWinStreak,
          appliedAt: FieldValue.serverTimestamp(),
        });

        const storedSeason = snap.get("streakSeasonKeyBasketball");
        return {
          uid,
          didWin,
          currentStreak: currentForSport,
          activeWinStreak,
          maxWinStreak: sportKey === "football" ? maxF : maxB,
          maxLoseStreak: maxLose,
          denorm: {
            basketball: curB,
            football: curF,
            maxBasketball: maxB,
            maxFootball: maxF,
            maxLoseStreak: maxLose,
            activeWinStreak,
            streakSeasonKeyBasketball:
              sportKey === "basketball"
                ? basketballSeasonKey
                : typeof storedSeason === "string" && storedSeason
                  ? storedSeason
                  : null,
          },
        };
      }
    );

    updatedMap.set(uid, updated);
  };

  const entries = [...userResult.entries()];
  for (let i = 0; i < entries.length; i += STREAK_UPDATE_CONCURRENCY) {
    const chunk = entries.slice(i, i + STREAK_UPDATE_CONCURRENCY);
    await Promise.all(
      chunk.map(([uid, didWin]) =>
        applyForUser(uid, didWin).catch((err) => {
          /** 失敗した投稿は呼び出し側で未確定のまま残す */
          console.error(
            `[updateUserStreak] STREAK_UPDATE_FAILED game=${gameId} uid=${uid}`,
            err
          );
        })
      )
    );
  }

  return updatedMap;
}
