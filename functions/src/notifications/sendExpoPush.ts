import { randomUUID } from "node:crypto";
import { userDataIsPro } from "../shared/userPlanActive";
import { Expo, ExpoPushMessage, ExpoPushTicket } from "expo-server-sdk";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  buildPushNotificationCopy,
  normalizePushLanguage,
  type GameMatchupCopyInput,
  type PushLanguage,
  type PushNotificationData,
  type PushNotificationType,
} from "./pushNotificationCopy";
import {
  isPushTypeEnabledForPrefs,
  isPushTypeProOnly,
  isRetiredPushType,
  parsePushNotificationPrefs,
  type PushNotificationPrefs,
} from "./pushNotificationPrefs";
import { sendPushChunks } from "./sendPushChunks";

const expo = new Expo();

export type SendTarget = {
  uid: string;
  data?: PushNotificationData;
};

type TokenRecord = {
  uid: string;
  tokenId: string;
  expoPushToken: string;
};

async function loadTokensForUids(uids: string[]): Promise<TokenRecord[]> {
  const firestore = getFirestore();
  const unique = [...new Set(uids.filter(Boolean))];
  if (unique.length === 0) return [];

  const out: TokenRecord[] = [];
  const chunkSize = 10;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const snaps = await Promise.all(
      chunk.map((uid) =>
        firestore.collection(`users/${uid}/pushTokens`).get()
      )
    );
    for (let j = 0; j < chunk.length; j++) {
      const uid = chunk[j];
      for (const doc of snaps[j].docs) {
        const token = doc.data()?.expoPushToken;
        if (typeof token === "string" && Expo.isExpoPushToken(token)) {
          out.push({ uid, tokenId: doc.id, expoPushToken: token });
        }
      }
    }
  }
  return out;
}

function userPlanIsPro(data: Record<string, unknown> | undefined): boolean {
  return userDataIsPro(data);
}

async function loadUserPushContexts(
  uids: string[]
): Promise<
  Map<
    string,
    { language: PushLanguage; prefs: PushNotificationPrefs; isPro: boolean }
  >
> {
  const firestore = getFirestore();
  const unique = [...new Set(uids.filter(Boolean))];
  const map = new Map<
    string,
    { language: PushLanguage; prefs: PushNotificationPrefs; isPro: boolean }
  >();
  const chunkSize = 30;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const userRefs = chunk.map((uid) => firestore.doc(`users/${uid}`));
    const prefsRefs = chunk.map((uid) =>
      firestore.doc(`users/${uid}/private/notificationPrefs`)
    );
    const [userSnaps, prefsSnaps] = await Promise.all([
      firestore.getAll(...userRefs),
      firestore.getAll(...prefsRefs),
    ]);
    const prefsByUid = new Map<string, unknown>();
    for (let j = 0; j < chunk.length; j += 1) {
      const uid = chunk[j]!;
      const prefSnap = prefsSnaps[j];
      if (prefSnap?.exists) {
        prefsByUid.set(uid, prefSnap.data()?.prefs);
      }
    }
    for (const snap of userSnaps) {
      const data = snap.data() as Record<string, unknown> | undefined;
      const prefsRaw =
        prefsByUid.get(snap.id) ?? data?.notificationPrefs;
      map.set(snap.id, {
        language: normalizePushLanguage(data?.language),
        prefs: parsePushNotificationPrefs(prefsRaw),
        isPro: userPlanIsPro(data),
      });
    }
  }
  return map;
}

async function deleteInvalidTokens(records: TokenRecord[]): Promise<void> {
  const firestore = getFirestore();
  const batch = firestore.batch();
  let ops = 0;
  for (const rec of records) {
    batch.delete(firestore.doc(`users/${rec.uid}/pushTokens/${rec.tokenId}`));
    ops++;
    if (ops >= 400) {
      await batch.commit();
      ops = 0;
    }
  }
  if (ops > 0) await batch.commit();
}

export async function sendExpoPushToUids(input: {
  type: PushNotificationType;
  targets: SendTarget[];
  matchup?: GameMatchupCopyInput;
  /** uid ごとに文面が違うとき（`matchup` より優先） */
  matchupByUid?: Map<string, GameMatchupCopyInput>;
  predictionDeadlineMinutes?: 10 | 30 | 60;
  /** 送り直しの待ち時間の合計（ミリ秒）。時間に余裕のある cron だけ延ばす */
  retryBudgetMs?: number;
}): Promise<{ sent: number; skipped: number; failed: number }> {
  if (isRetiredPushType(input.type)) {
    return { sent: 0, skipped: input.targets.length, failed: 0 };
  }

  const uids = input.targets.map((t) => t.uid);
  const userContexts = await loadUserPushContexts(uids);

  // 設定・プランで送らない人の pushTokens は読まない
  const eligibleUids = uids.filter((uid) => {
    const ctx = userContexts.get(uid);
    if (!ctx || !isPushTypeEnabledForPrefs(ctx.prefs, input.type)) {
      return false;
    }
    if (isPushTypeProOnly(input.type) && !ctx.isPro) return false;
    if (input.predictionDeadlineMinutes != null) {
      const deadlineMinutes = ctx.isPro
        ? ctx.prefs.predictionDeadlineMinutes
        : 30;
      if (deadlineMinutes !== input.predictionDeadlineMinutes) return false;
    }
    return true;
  });

  const tokens = await loadTokensForUids(eligibleUids);
  if (tokens.length === 0) {
    return { sent: 0, skipped: input.targets.length, failed: 0 };
  }

  const dataByUid = new Map(input.targets.map((t) => [t.uid, t.data]));

  const messages: ExpoPushMessage[] = [];
  const tokenByMessage = new Map<ExpoPushMessage, TokenRecord>();
  for (const rec of tokens) {
    const ctx = userContexts.get(rec.uid);
    if (!ctx) continue;
    const data = dataByUid.get(rec.uid) ?? { type: input.type };
    const matchupForCopy =
      input.type === "unit_reward" &&
      typeof data.amount === "string" &&
      data.amount
        ? {
            detail: [data.label, `+${data.amount} Unit`]
              .filter((x): x is string => typeof x === "string" && x.length > 0)
              .join(" "),
          }
        : input.matchupByUid?.get(rec.uid) ?? input.matchup;
    const copy = buildPushNotificationCopy(
      input.type,
      ctx.language,
      matchupForCopy
    );
    // 受け付け済みなのに 5xx が返ると送り直しで 2 通になる。同じ ID なら端末で 1 通に置き換わる
    const messageId = randomUUID();
    const message: ExpoPushMessage = {
      to: rec.expoPushToken,
      sound: "default",
      title: copy.title,
      body: copy.body,
      ...(copy.subtitle ? { subtitle: copy.subtitle } : {}),
      data: data as Record<string, unknown>,
      collapseId: messageId,
      tag: messageId,
    };
    messages.push(message);
    tokenByMessage.set(message, rec);
  }

  const { delivered, failedMessages, lastError } = await sendPushChunks<
    ExpoPushMessage,
    ExpoPushTicket
  >({
    chunks: expo.chunkPushNotifications(messages),
    send: (chunk) => expo.sendPushNotificationsAsync(chunk),
    retryBudgetMs: input.retryBudgetMs,
  });
  const invalid: TokenRecord[] = [];
  let sent = 0;

  for (const chunk of delivered) {
    chunk.tickets.forEach((ticket, i) => {
      if (ticket.status === "ok") {
        sent++;
        return;
      }
      const rec = tokenByMessage.get(chunk.messages[i]!);
      if (rec && ticket.details?.error === "DeviceNotRegistered") {
        invalid.push(rec);
      }
    });
  }

  if (invalid.length > 0) {
    await deleteInvalidTokens(invalid);
  }

  if (failedMessages > 0) {
    // 1 組も送れなければ従来どおり投げる（呼び出し元が「送信済み」にせず、次の回で送れる）
    if (delivered.length === 0) throw lastError;
    // 一部だけ失敗したときに投げると、次の回で送れた人にも重複する
    console.error(
      `[sendExpoPush] partly failed type=${input.type} failed=${failedMessages} of=${messages.length}`,
      lastError
    );
  }

  return {
    sent,
    skipped: Math.max(0, input.targets.length - sent),
    failed: failedMessages,
  };
}

export async function markGamePushNotified(
  gameId: string,
  field:
    | "pushNotifiedStartAt"
    | "pushNotifiedFinalAt"
    | "pushNotifiedDeadline60At"
    | "pushNotifiedDeadline30At"
    | "pushNotifiedDeadline10At"
): Promise<void> {
  await getFirestore()
    .doc(`games/${gameId}`)
    .set({ [field]: FieldValue.serverTimestamp() }, { merge: true });
}

export function uniqueAuthorTargetsFromPosts(
  docs: FirebaseFirestore.QueryDocumentSnapshot[],
  type: PushNotificationType,
  gameId: string
): SendTarget[] {
  const byUid = new Map<string, SendTarget>();
  for (const doc of docs) {
    const uid = doc.data()?.authorUid;
    if (typeof uid !== "string" || !uid) continue;
    if (!byUid.has(uid)) {
      byUid.set(uid, {
        uid,
        data: { type, gameId, postId: doc.id },
      });
    }
  }
  return [...byUid.values()];
}
