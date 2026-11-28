/**
 * ルートのアプリ背景（AppPageBackground）の差し替え。
 * PRO LEAGUE ボード中は穴あきメタル。
 * NBA Cup は通常メッシュ + NBA 青→白→赤グラデ。
 */

export type AppPageAtmosphere = "default" | "pro-league" | "nba-cup";

let atmosphere: AppPageAtmosphere = "default";
/** 後勝ち。同じ kind を複数 acquire してもよい */
const stack: AppPageAtmosphere[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getAppPageAtmosphere(): AppPageAtmosphere {
  return stack.length > 0 ? stack[stack.length - 1]! : atmosphere;
}

export function setAppPageAtmosphere(next: AppPageAtmosphere) {
  if (atmosphere === next) return;
  atmosphere = next;
  emit();
}

/** 画面マウント／フォーカス中だけ全体背景を差し替える */
export function acquireAppPageAtmosphere(
  next: AppPageAtmosphere
): () => void {
  if (next === "default") {
    return () => {};
  }
  stack.push(next);
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const i = stack.lastIndexOf(next);
    if (i >= 0) stack.splice(i, 1);
    emit();
  };
}

export function subscribeAppPageAtmosphere(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
