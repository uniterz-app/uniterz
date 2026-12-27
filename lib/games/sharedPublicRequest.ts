/** 公開データの通信だけを共有する。完了後は成功・失敗ともに保持しない。 */
export function sharePublicRequest<T>(
  pending: Map<string, Promise<T>>,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const existing = pending.get(key);
  if (existing) return existing;
  const request = load().finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

export function abortError() {
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}

/** 画面を閉じた呼び出し元だけ待機を終了する。 */
export function waitForPublicRequest<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return request;
  return new Promise((resolve, reject) => {
    const cancel = () => reject(abortError());
    signal.addEventListener("abort", cancel, { once: true });
    if (signal.aborted) cancel();
    request.then(
      value => { signal.removeEventListener("abort", cancel); resolve(value); },
      error => { signal.removeEventListener("abort", cancel); reject(error); },
    );
  });
}

/** 通信が止まっても同じキーが永久に待機中にならないようにする。 */
export async function withPublicTimeout<T>(load: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    return await load(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}
