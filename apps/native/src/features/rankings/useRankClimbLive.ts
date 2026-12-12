/**
 * ランキングを開いたときの順位演出。
 * PICK UP 週間スコア。16:00 の集計ごとに 1 回。端末に見た印を残す。
 */
import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "../../lib/firebase";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import { rankClimbShouldPlay, rankClimbSlotKey } from "../../../../../lib/rankings/rankClimbSlot";
import type { RankClimbLive } from "./RankAscentConceptsNative";
import {
  getTutorialLivePhaseNativeMemory,
  readTutorialLivePhaseNative,
  subscribeTutorialLivePhaseNative,
} from "../tutorial/tutorialLivePhaseNative";

const SEEN_KEY = "rank-climb-seen:v1";
const CACHE_KEY = "rank-climb-cache:v1";

type Cache = {
  uid: string;
  slotKey: string;
  play: boolean;
  live: RankClimbLive | null;
};

type Seen = { uid: string; slots: string[] };

function cacheKey(uid: string): string {
  return `${CACHE_KEY}:${uid}`;
}

function seenKey(uid: string): string {
  return `${SEEN_KEY}:${uid}`;
}

async function readSeen(uid: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(seenKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Seen;
    return parsed?.uid === uid && Array.isArray(parsed.slots) ? parsed.slots : [];
  } catch {
    return [];
  }
}

async function writeSeen(uid: string, slotKey: string): Promise<void> {
  const prev = await readSeen(uid);
  const slots = [slotKey, ...prev.filter((slot) => slot !== slotKey)].slice(0, 14);
  await AsyncStorage.setItem(seenKey(uid), JSON.stringify({ uid, slots } satisfies Seen));
}

async function readCache(uid: string, slotKey: string): Promise<Cache | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Cache;
    if (parsed?.uid !== uid || parsed.slotKey !== slotKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeCache(cache: Cache): Promise<void> {
  await AsyncStorage.setItem(cacheKey(cache.uid), JSON.stringify(cache));
}

type ApiClimb = {
  ok?: boolean;
  play?: boolean;
  slotKey?: string | null;
  fromRank?: number;
  toRank?: number;
  me?: { name?: string; photo?: string | null; points?: number };
  rows?: Array<{ rank?: number; name?: string; photo?: string | null; points?: number }>;
};

function liveFromApi(json: ApiClimb): RankClimbLive | null {
  if (!json.play || json.fromRank == null || json.toRank == null || !json.me?.name) return null;
  if (!rankClimbShouldPlay(json.fromRank, json.toRank)) return null;
  if (typeof json.me.points !== "number") return null;
  const rows: RankClimbLive["rows"] = [];
  for (const row of json.rows ?? []) {
    if (
      typeof row.rank !== "number" ||
      typeof row.name !== "string" ||
      typeof row.points !== "number"
    ) {
      continue;
    }
    rows.push({
      rank: row.rank,
      name: row.name,
      photo: typeof row.photo === "string" ? row.photo : null,
      points: row.points,
    });
  }
  return {
    from: json.fromRank,
    to: json.toRank,
    me: {
      name: json.me.name,
      photo: typeof json.me.photo === "string" ? json.me.photo : null,
      points: json.me.points,
    },
    rows,
  };
}

export function useRankClimbLive(enabled: boolean): {
  live: RankClimbLive | null;
  finish: () => void;
} {
  const [live, setLive] = useState<RankClimbLive | null>(null);
  const [tutorialBlock, setTutorialBlock] = useState(
    () => getTutorialLivePhaseNativeMemory() === "rankings"
  );
  const [slot, setSlot] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void readTutorialLivePhaseNative().then((phase) => {
      if (alive) setTutorialBlock(phase === "rankings");
    });
    const unsub = subscribeTutorialLivePhaseNative((phase) => {
      setTutorialBlock(phase === "rankings");
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!enabled || tutorialBlock) return;
    const uid = auth.currentUser?.uid;
    const base = getUniterzApiBaseUrl();
    if (!uid || !base) return;
    const expected = rankClimbSlotKey(new Date());
    let alive = true;
    void (async () => {
      const seen = await readSeen(uid);
      const cached = await readCache(uid, expected);
      if (!alive) return;
      if (cached) {
        if (cached.play && cached.live && !seen.includes(expected)) {
          setSlot(expected);
          setLive(cached.live);
        }
        return;
      }
      try {
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        if (!token || !alive) return;
        const res = await fetch(`${base.replace(/\/$/, "")}/api/rankings/climb`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const json = (await res.json()) as ApiClimb;
        if (!alive || !json.ok) return;
        const serverSlot = typeof json.slotKey === "string" ? json.slotKey : null;
        if (serverSlot !== expected) return;
        const next = liveFromApi(json);
        const play = next != null && !seen.includes(expected);
        await writeCache({ uid, slotKey: expected, play, live: play ? next : null });
        if (!alive) return;
        if (play && next) {
          setSlot(expected);
          setLive(next);
        }
      } catch {
        /* 取れなければランキングをそのまま出す */
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled, tutorialBlock]);

  const finish = useCallback(() => {
    const uid = auth.currentUser?.uid;
    const done = slot;
    setLive(null);
    if (!uid || !done) return;
    void writeSeen(uid, done);
    void readCache(uid, done).then((cached) => {
      if (!cached) return;
      return writeCache({ ...cached, play: false, live: null });
    });
  }, [slot]);

  return { live: tutorialBlock ? null : live, finish };
}
