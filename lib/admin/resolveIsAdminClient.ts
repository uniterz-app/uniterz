type TokenUser = {
  uid: string;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
};

// 同時に開始した確認だけ共有し、完了済みの許可は次の画面に持ち越さない。
const pending = new WeakMap<TokenUser, Map<string, Promise<boolean>>>();

export function resolveIsAdminClient(
  user: TokenUser,
  apiBaseUrl?: string | null
): Promise<boolean> {
  const base = (apiBaseUrl ?? "").replace(/\/$/, "");
  const requests = pending.get(user) ?? new Map<string, Promise<boolean>>();
  const previous = requests.get(base);
  if (previous) return previous;
  const request = checkSession(user, base).finally(() => requests.delete(base));
  requests.set(base, request);
  pending.set(user, requests);
  return request;
}

async function checkSession(user: TokenUser, base: string): Promise<boolean> {
  try {
    const token = await user.getIdToken();
    const res = await fetch(`${base}/api/admin/session`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const body = await res.json();
    if (body?.ok !== true || body.admin !== true) return false;
    await user.getIdToken(true);
    return true;
  } catch {
    return false;
  }
}
