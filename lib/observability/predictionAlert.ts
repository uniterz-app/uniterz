import { after } from "next/server";

export type PredictionOperation = "create" | "batch" | "read" | "edit" | "delete";
export type PredictionStage = "auth" | "request" | "kickoff" | "write" | "market" | "league_flags"
  | "referral_day" | "referral_settle";

const cooldown = 300_000;
const retryDelay = 30_000;
// Firestore 障害でも通知可能にする。最大5操作×8段階、プロセス単位。
const nextAllowed = new Map<string, number>();

function failure(reason: "configuration" | "schedule" | "transport" | "http", status?: number) {
  // URL、レスポンス本文、例外にはWebhookの秘密情報が含まれる可能性がある。
  console.warn(JSON.stringify({ event: "prediction_alert_failed", reason, status }));
}

export function schedulePredictionAlert(
  operation: PredictionOperation,
  stage: PredictionStage,
  grpcCode?: number,
) {
  const url = process.env.PREDICTION_SLACK_WEBHOOK_URL?.trim();
  if (process.env.VERCEL_ENV !== "production" || !url) return;
  const now = Date.now();
  const key = operation + "/" + stage;
  if (now < (nextAllowed.get(key) ?? 0)) return;
  if (!/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(url)) {
    nextAllowed.set(key, now + cooldown);
    failure("configuration");
    return;
  }

  // 一括送信内の同時エラーも、after の登録前に抑止する。
  nextAllowed.set(key, now + cooldown);
  const text = [
    "【Uniterz 本番】予想投稿APIで障害を検知",
    "操作 " + operation + " / 処理 " + stage,
    grpcCode === undefined ? "" : "gRPC " + grpcCode,
    new Date(now).toISOString(),
    "サーバーログで prediction_failure を検索してください。",
  ].filter(Boolean).join("\n");
  try {
    after(async () => {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          redirect: "error",
          signal: AbortSignal.timeout(3000),
          cache: "no-store",
        });
        if (response.ok) return;
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay = Number.isFinite(retryAfter)
          ? Math.min(cooldown, Math.max(retryDelay, retryAfter * 1000)) : retryDelay;
        nextAllowed.set(key, Date.now() + delay);
        failure("http", response.status);
      } catch {
        nextAllowed.set(key, Date.now() + retryDelay);
        failure("transport");
      }
    });
  } catch {
    nextAllowed.set(key, now + retryDelay);
    failure("schedule");
  }
}
