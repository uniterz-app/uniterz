"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { useFirebaseUser } from "@/lib/useFirebaseUser";
import type { LogPage } from "@/lib/admin/readOperationLogs";

const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Tokyo",
});
const button = "rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-40";

export default function OperationLogsPage() {
  const { fUser } = useFirebaseUser();
  return fUser ? <History key={fUser.uid} user={fUser} /> : null;
}

function History({ user }: { user: User }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const [page, setPage] = useState<LogPage | null>(null);
  const [error, setError] = useState("");
  const busy = !page && !error;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const cursor = cursors[cursors.length - 1];
      const token = await user.getIdToken();
      if (controller.signal.aborted) return;
      const response = await fetch("/api/admin/operation-logs" + (cursor ? "?cursor=" + cursor : ""), {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store", signal: controller.signal,
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setError("管理者権限を確認できません。再ログインしてください。");
          return;
        }
        throw new Error("load_failed");
      }
      const result: LogPage = await response.json();
      if (!controller.signal.aborted) setPage(result);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setError("履歴を取得できませんでした。「最新を表示」で再試行してください。");
    });
    return () => controller.abort();
  }, [user, cursors]);

  function navigate(next: string[]) {
    setPage(null);
    setError("");
    setCursors(next);
  }
  const next = page?.next;
  return (
    <section className="space-y-4">
      <Link href="/admin" className="text-sm text-cyan-300">← 管理画面</Link>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">管理操作ログ</h2>
        <button className={button} disabled={busy} onClick={() => navigate([])}>最新を表示</button>
      </div>
      <p className="text-sm text-white/60">商品交換・紹介コード・大会・台帳の手動変更を新しい順に表示します。時刻は日本時間です。</p>
      <div role="status">
        {busy && "読み込み中…"}
        {error && <p className="text-amber-300">{error}</p>}
        {page?.rows.length === 0 && "記録はありません。"}
      </div>
      <ol className="divide-y divide-white/10">
        {page?.rows.map(row => (
          <li key={row.id} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr]">
            <time className="text-sm tabular-nums text-white/70">{row.at ? dateFormat.format(new Date(row.at)) : "日時不明"}</time>
            <div className="min-w-0 space-y-1">
              <h3 className="font-semibold text-cyan-200">{row.title}</h3>
              <p>{row.detail}</p>
              <p className="break-all text-sm text-white/70">対象　{row.target}</p>
              <p className="break-all text-sm text-white/70">管理者 UID　{row.actorUid}</p>
            </div>
          </li>
        ))}
      </ol>
      <nav aria-label="履歴のページ" className="flex items-center justify-between">
        <button className={button} disabled={busy || !cursors.length} onClick={() => navigate(cursors.slice(0, -1))}>前へ</button>
        <span>{cursors.length + 1} ページ</span>
        <button className={button} disabled={!next} onClick={() => next && navigate([...cursors, next])}>次へ</button>
      </nav>
    </section>
  );
}
