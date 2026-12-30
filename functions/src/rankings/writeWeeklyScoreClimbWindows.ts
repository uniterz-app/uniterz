/**
 * PICK UP 週間スコアの、前日順位から今日順位までに並んでいた人。
 * 順位演出がこの列を流す。公開の上位100人一覧とは別 doc。変動がない人は書かない。
 */
import { FieldValue, type CollectionReference, type Firestore } from "firebase-admin/firestore";

const META_DOC = "weekly_standard_points";
const BATCH_MAX = 400;
/**
 * 1 回の commit の上限は 10 MiB で、rows の自動インデックスの分も数えられる。
 * 本文はその余裕を見て小さく区切る（2026-12 に「Transaction too big」でたびたび失敗した）
 */
const BATCH_BYTES = 2 * 1024 * 1024;
const DOC_BUDGET = 900_000;

export type ClimbSourcePerson = {
  uid: string;
  name: string;
  photo: string | null;
  points: number;
  rank: number;
};

type Slim = { r: number; n: string; a: string | null; p: number };

function clipName(raw: string): string {
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name) return "user";
  return name.length > 32 ? name.slice(0, 32) : name;
}

function clipPhoto(raw: string | null): string | null {
  if (!raw) return null;
  const photo = raw.trim();
  if (!photo || photo.length > 400) return null;
  return photo;
}

function pointsOf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(1));
}

function slimOf(person: ClimbSourcePerson): Slim {
  return {
    r: person.rank,
    n: clipName(person.name),
    a: clipPhoto(person.photo),
    p: pointsOf(person.points),
  };
}

/** 端の顔は残し、遠い行の画像から外して 1 doc に収める */
function fitRows(rows: Slim[], from: number, to: number): Slim[] {
  if (JSON.stringify(rows).length <= DOC_BUDGET) return rows;
  let next = rows;
  for (const edge of [240, 80, 24, 0]) {
    next = next.map((row) => {
      if (row.a == null) return row;
      const near = Math.min(Math.abs(row.r - from), Math.abs(row.r - to));
      if (near > edge) return { ...row, a: null };
      return row;
    });
    if (JSON.stringify(next).length <= DOC_BUDGET) return next;
  }
  return next;
}

type ClimbJob = { uid: string; body: Record<string, unknown> };

function chunkJobs(jobs: ClimbJob[]): ClimbJob[][] {
  const chunks: ClimbJob[][] = [];
  let chunk: ClimbJob[] = [];
  let bytes = 0;
  for (const job of jobs) {
    const size = Buffer.byteLength(JSON.stringify(job.body));
    if (chunk.length > 0 && (chunk.length >= BATCH_MAX || bytes + size > BATCH_BYTES)) {
      chunks.push(chunk);
      chunk = [];
      bytes = 0;
    }
    chunk.push(job);
    bytes += size;
  }
  if (chunk.length > 0) chunks.push(chunk);
  return chunks;
}

function isTooBigError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const { code, message } = err as { code?: unknown; message?: unknown };
  return code === 3 && /too (big|large)|exceeds the (limit|maximum)/i.test(String(message));
}

/** 見積もりが外れて上限を超えたら、半分ずつに割って書き直す（set なので書き直しても同じ結果） */
async function commitJobs(
  firestore: Firestore,
  windows: CollectionReference,
  jobs: ClimbJob[]
): Promise<void> {
  const batch = firestore.batch();
  for (const job of jobs) batch.set(windows.doc(job.uid), job.body);
  try {
    await batch.commit();
  } catch (err) {
    if (jobs.length < 2 || !isTooBigError(err)) throw err;
    const half = Math.ceil(jobs.length / 2);
    await commitJobs(firestore, windows, jobs.slice(0, half));
    await commitJobs(firestore, windows, jobs.slice(half));
  }
}

export async function writeWeeklyScoreClimbWindows(
  firestore: Firestore,
  opts: {
    slotKey: string;
    label: string;
    prevRanks: Record<string, number> | null;
    people: ClimbSourcePerson[];
  }
): Promise<{ written: number }> {
  const byRank = new Map<number, ClimbSourcePerson>();
  for (const person of opts.people) {
    if (person.rank < 1 || byRank.has(person.rank)) continue;
    byRank.set(person.rank, person);
  }

  const jobs: ClimbJob[] = [];
  const prevRanks = opts.prevRanks;
  if (prevRanks) {
    for (const person of opts.people) {
      const prev = prevRanks[person.uid];
      if (typeof prev !== "number" || !Number.isFinite(prev) || prev < 1) continue;
      const from = Math.floor(prev);
      const to = person.rank;
      if (to < 1 || from === to) continue;
      if (Math.abs(from - to) < 50 && to > 20) continue;
      const lo = Math.max(1, Math.min(from, to) - 6);
      const hi = Math.max(from, to) + 6;
      const rows: Slim[] = [];
      for (let rank = lo; rank <= hi; rank += 1) {
        const other = byRank.get(rank);
        if (!other || other.uid === person.uid) continue;
        rows.push(slimOf(other));
      }
      jobs.push({
        uid: person.uid,
        body: {
          slotKey: opts.slotKey,
          label: opts.label,
          fromRank: from,
          toRank: to,
          me: slimOf(person),
          rows: fitRows(rows, from, to),
          updatedAt: FieldValue.serverTimestamp(),
        },
      });
    }
  }

  const meta = firestore.collection("rank_climb_meta").doc(META_DOC);
  const windows = firestore.collection("rank_climb_windows");
  await meta.set({
    slotKey: opts.slotKey,
    label: opts.label,
    period: "weekly",
    division: "standard",
    metric: "totalPoints",
    updatedAt: FieldValue.serverTimestamp(),
  });
  let written = 0;
  for (const chunk of chunkJobs(jobs)) {
    await commitJobs(firestore, windows, chunk);
    written += chunk.length;
  }
  console.log(
    `[writeWeeklyScoreClimbWindows] slot=${opts.slotKey} written=${written} people=${opts.people.length}`
  );
  return { written };
}
