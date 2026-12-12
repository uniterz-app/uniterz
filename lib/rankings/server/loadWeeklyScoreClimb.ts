import { getAdminDb } from "@/lib/firebaseAdmin";
import { rankClimbShouldPlay } from "@/lib/rankings/rankClimbSlot";

export type WeeklyScoreClimbPerson = {
  rank: number;
  name: string;
  photo: string | null;
  points: number;
};

export type WeeklyScoreClimb =
  | { play: false; slotKey: string | null }
  | {
      play: true;
      slotKey: string;
      fromRank: number;
      toRank: number;
      me: { name: string; photo: string | null; points: number };
      rows: WeeklyScoreClimbPerson[];
    };

function str(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text : null;
}

function num(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}

function personOf(raw: unknown): WeeklyScoreClimbPerson | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as { r?: unknown; n?: unknown; a?: unknown; p?: unknown };
  const rank = num(row.r);
  const name = str(row.n);
  const points = num(row.p);
  if (rank == null || rank < 1 || !name || points == null) return null;
  return { rank: Math.floor(rank), name, photo: str(row.a), points };
}

/** PICK UP 週間スコア。自分の doc と、今日の集計日だけ。 */
export async function loadWeeklyScoreClimb(uid: string): Promise<WeeklyScoreClimb> {
  const db = getAdminDb();
  const [metaSnap, mineSnap] = await Promise.all([
    db.collection("rank_climb_meta").doc("weekly_standard_points").get(),
    db.collection("rank_climb_windows").doc(uid).get(),
  ]);
  const metaKey = str(metaSnap.data()?.slotKey);
  if (!metaKey || !mineSnap.exists) return { play: false, slotKey: metaKey };
  const data = mineSnap.data() ?? {};
  if (str(data.slotKey) !== metaKey) return { play: false, slotKey: metaKey };
  const fromRank = num(data.fromRank);
  const toRank = num(data.toRank);
  const me = personOf(data.me);
  if (
    fromRank == null ||
    toRank == null ||
    !rankClimbShouldPlay(fromRank, toRank) ||
    !me
  ) {
    return { play: false, slotKey: metaKey };
  }
  const rows: WeeklyScoreClimbPerson[] = [];
  if (Array.isArray(data.rows)) {
    for (const raw of data.rows) {
      const person = personOf(raw);
      if (person) rows.push(person);
    }
  }
  return {
    play: true,
    slotKey: metaKey,
    fromRank: Math.floor(fromRank),
    toRank: Math.floor(toRank),
    me: { name: me.name, photo: me.photo, points: me.points },
    rows,
  };
}
