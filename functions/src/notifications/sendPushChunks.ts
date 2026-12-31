/**
 * Expo への送信（最大 100 件の組ごと）。
 * - 一時的なエラー（429 / 5xx / 通信断）は間隔を広げて送り直す。SDK が自分で送り直すのは 429 だけ
 * - 1 組が失敗しても残りの組は送る
 * - 待ち時間の合計は呼び出しごとに上限を持つ（呼び出し元の関数の時間切れを防ぐ）
 */
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000];
export const DEFAULT_RETRY_BUDGET_MS = 15_000;

export type PushChunkResult<TMessage, TTicket> = {
  /** 送れた組だけ。messages と tickets は同じ並び */
  delivered: Array<{ messages: TMessage[]; tickets: TTicket[] }>;
  failedMessages: number;
  lastError: unknown;
};

export function isRetryablePushError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const status = (err as { statusCode?: unknown }).statusCode;
  if (typeof status === "number") return status === 429 || status >= 500;
  // undici の fetch は接続エラーを TypeError("fetch failed") で投げる
  return err instanceof TypeError && err.message === "fetch failed";
}

export async function sendPushChunks<TMessage, TTicket>(input: {
  chunks: TMessage[][];
  send: (chunk: TMessage[]) => Promise<TTicket[]>;
  retryBudgetMs?: number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<PushChunkResult<TMessage, TTicket>> {
  const sleep =
    input.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let budgetMs = input.retryBudgetMs ?? DEFAULT_RETRY_BUDGET_MS;
  const result: PushChunkResult<TMessage, TTicket> = {
    delivered: [],
    failedMessages: 0,
    lastError: null,
  };

  for (const messages of input.chunks) {
    for (let attempt = 0; ; attempt++) {
      try {
        const tickets = await input.send(messages);
        result.delivered.push({ messages, tickets });
        break;
      } catch (err) {
        const delay = RETRY_DELAYS_MS[attempt];
        if (delay == null || delay > budgetMs || !isRetryablePushError(err)) {
          result.failedMessages += messages.length;
          result.lastError = err;
          break;
        }
        budgetMs -= delay;
        await sleep(delay);
      }
    }
  }
  return result;
}
