import { doc, getDoc, type Firestore } from "firebase/firestore";
import { DECEMBER_2026_EVENT_NOTICES } from "../campaigns/december2026Campaign";
import {
  isEventNoticeLiveAt,
  type EventNoticeContent,
} from "./eventNoticeTypes";

/**
 * 起動モーダルはコードの showModal ではなく Firestore
 * `announcements/{id}.showModal` を見る。オンにした次の起動から出る。
 */
export async function loadRemoteEventModalQueue(
  db: Firestore
): Promise<EventNoticeContent[]> {
  try {
    const snaps = await Promise.all(
      DECEMBER_2026_EVENT_NOTICES.map((event) =>
        getDoc(doc(db, "announcements", event.id))
      )
    );
    const out: EventNoticeContent[] = [];
    for (let i = 0; i < DECEMBER_2026_EVENT_NOTICES.length; i++) {
      const snap = snaps[i];
      if (!snap?.exists()) continue;
      if (snap.data()?.showModal !== true) continue;
      const event = DECEMBER_2026_EVENT_NOTICES[i];
      if (!event) continue;
      if (!isEventNoticeLiveAt(event)) continue;
      out.push({ ...event, showModal: true });
    }
    return out;
  } catch (e) {
    console.warn("[event-modal] remote queue failed", e);
    return [];
  }
}
