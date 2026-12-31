/**
 * users/{uid} の onSnapshot を uid 単位で共有（多重購読を 1 本にまとめる）。
 */
import { doc, onSnapshot, type DocumentData, type Unsubscribe } from "firebase/firestore";
import { db } from "@/lib/firebase";

/**
 * `fromCache`: サーバー未確認のローカル結果（オフライン起動など）。
 * `error`: 購読エラー。どちらも data が null でも「doc が無い」とは限らない
 */
export type UserDocLiveMeta = { fromCache: boolean; error: boolean };

type Listener = (data: DocumentData | null, meta: UserDocLiveMeta) => void;

type Hub = {
  listeners: Set<Listener>;
  unsub: Unsubscribe | null;
  /** 「doc が無い」がキャッシュだけの答えのとき、サーバーの確認を待つ購読 */
  confirmUnsub: Unsubscribe | null;
  last: DocumentData | null | undefined;
  lastMeta: UserDocLiveMeta;
};

const hubs = new Map<string, Hub>();

/**
 * 「無い（キャッシュ）」→「無い（サーバー確認済み）」は中身が変わらないため、
 * 通常の onSnapshot では通知されない。同じ doc の購読を重ねて確認だけ受け取る
 * （購読先が同じなので、サーバーからの読み取りは増えない）。
 */
function confirmMissingDoc(uid: string, hub: Hub): void {
  if (hub.confirmUnsub) return;
  hub.confirmUnsub = onSnapshot(
    doc(db, "users", uid),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) return;
      hub.confirmUnsub?.();
      hub.confirmUnsub = null;
      // doc が見つかった場合は本体の購読が通知する
      if (snap.exists() || hubs.get(uid) !== hub) return;
      hub.last = null;
      hub.lastMeta = { fromCache: false, error: false };
      for (const l of hub.listeners) l(null, hub.lastMeta);
    },
    () => {
      hub.confirmUnsub = null;
    }
  );
}

export function subscribeUserDocLive(
  uid: string,
  listener: Listener
): () => void {
  let hub = hubs.get(uid);
  if (!hub) {
    hub = {
      listeners: new Set(),
      unsub: null,
      confirmUnsub: null,
      last: undefined,
      lastMeta: { fromCache: false, error: false },
    };
    hubs.set(uid, hub);
  }

  hub.listeners.add(listener);
  if (hub.last !== undefined) {
    listener(hub.last, hub.lastMeta);
  }

  if (!hub.unsub) {
    const ref = doc(db, "users", uid);
    hub.unsub = onSnapshot(
      ref,
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        const h = hubs.get(uid);
        if (!h) return;
        h.last = data;
        h.lastMeta = { fromCache: snap.metadata.fromCache, error: false };
        if (data) {
          h.confirmUnsub?.();
          h.confirmUnsub = null;
        } else if (snap.metadata.fromCache) {
          confirmMissingDoc(uid, h);
        }
        for (const l of h.listeners) l(data, h.lastMeta);
      },
      () => {
        const h = hubs.get(uid);
        if (!h) return;
        h.last = null;
        h.lastMeta = { fromCache: false, error: true };
        for (const l of h.listeners) l(null, h.lastMeta);
      }
    );
  }

  return () => {
    const h = hubs.get(uid);
    if (!h) return;
    h.listeners.delete(listener);
    if (h.listeners.size === 0) {
      h.unsub?.();
      h.confirmUnsub?.();
      hubs.delete(uid);
    }
  };
}
