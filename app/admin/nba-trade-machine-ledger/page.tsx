"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { auth } from "@/lib/firebase";
import { CURRENT_NBA_SEASON_KEY } from "@/lib/rankings/nbaSeason";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "@/lib/nba/nbaConferenceTeams";
import { TEAM_SHORT } from "@/lib/team-short";
import type {
  NbaTradeMachineHardCap,
  NbaTradeMachineTeamLedger,
  NbaTradeMachineTpeEntry,
} from "@/lib/predict/nbaTradeMachineLedger";
import { emptyNbaTradeMachineTeamLedger } from "@/lib/predict/nbaTradeMachineLedger";
import AdminGuard from "../_components/AdminGuard";

async function adminFetch(path: string, init?: RequestInit) {
  const user = auth.currentUser;
  if (!user) throw new Error("unauthorized");
  const token = await user.getIdToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? res.statusText);
  return data;
}

const API = "/api/admin/nba-trade-machine-ledger";
const ALL_IDS = [...NBA_EAST_TEAM_IDS, ...NBA_WEST_TEAM_IDS];

function abbrOf(teamId: string): string {
  return (TEAM_SHORT[teamId] ?? teamId.replace(/^nba-/, "")).toUpperCase();
}

function parseMoneyInput(raw: string): number {
  const t = raw.trim().replace(/,/g, "");
  if (!t) return 0;
  if (/m$/i.test(t)) {
    const n = Number.parseFloat(t.slice(0, -1));
    return Number.isFinite(n) ? Math.round(n * 1_000_000) : 0;
  }
  const n = Number.parseFloat(t);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function moneyLabel(n: number): string {
  if (!n) return "";
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
  }
  return String(n);
}

type RowState = {
  teamId: string;
  tpeText: string;
  cashSent: string;
  cashReceived: string;
  hardCap: NbaTradeMachineHardCap;
  note: string;
};

function tpesToText(tpes: readonly NbaTradeMachineTpeEntry[]): string {
  if (!tpes.length) return "";
  return tpes
    .map((t) => {
      const amt = moneyLabel(t.amount);
      const exp = t.expiresDay ? `@${t.expiresDay}` : "";
      const label = t.label ? ` ${t.label}` : "";
      return `${amt}${exp}${label}`.trim();
    })
    .join("\n");
}

/** 1行 = 額[M] [@期限] [ラベル] */
function textToTpes(teamId: string, text: string): NbaTradeMachineTpeEntry[] {
  const lines = text
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: NbaTradeMachineTpeEntry[] = [];
  lines.forEach((line, i) => {
    const m = line.match(
      /^([\d.,]+m?)\s*(@(\d{4}-\d{2}-\d{2}))?\s*(.*)$/i
    );
    if (!m) return;
    const amount = parseMoneyInput(m[1] ?? "");
    if (amount <= 0) return;
    out.push({
      id: `${teamId}-tpe-${i + 1}`,
      amount,
      expiresDay: m[3] && /^\d{4}-\d{2}-\d{2}$/.test(m[3]) ? m[3] : null,
      label: (m[4] ?? "").trim(),
    });
  });
  return out;
}

function ledgerToRows(
  teams: readonly NbaTradeMachineTeamLedger[]
): RowState[] {
  const byId = new Map(teams.map((t) => [t.teamId, t]));
  return ALL_IDS.map((teamId) => {
    const t = byId.get(teamId) ?? emptyNbaTradeMachineTeamLedger(teamId);
    return {
      teamId,
      tpeText: tpesToText(t.tpes),
      cashSent: moneyLabel(t.cashSentUsd),
      cashReceived: moneyLabel(t.cashReceivedUsd),
      hardCap: t.hardCap,
      note: t.note,
    };
  });
}

function rowsToTeams(rows: readonly RowState[]): NbaTradeMachineTeamLedger[] {
  return rows.map((r) => ({
    teamId: r.teamId,
    tpes: textToTpes(r.teamId, r.tpeText),
    cashSentUsd: parseMoneyInput(r.cashSent),
    cashReceivedUsd: parseMoneyInput(r.cashReceived),
    hardCap: r.hardCap,
    note: r.note.trim().slice(0, 200),
  }));
}

export default function AdminNbaTradeMachineLedgerPage() {
  const [asOfJst, setAsOfJst] = useState("");
  const [rows, setRows] = useState<RowState[]>(() => ledgerToRows([]));
  const [updatedAtMs, setUpdatedAtMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetch(
        `${API}?season=${encodeURIComponent(CURRENT_NBA_SEASON_KEY)}`
      );
      setAsOfJst(typeof data.asOfJst === "string" ? data.asOfJst : "");
      setRows(ledgerToRows(data.teams ?? []));
      setUpdatedAtMs(
        typeof data.updatedAtMs === "number" ? data.updatedAtMs : null
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = filter.trim().toUpperCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const abbr = abbrOf(r.teamId);
      return abbr.includes(q) || r.teamId.includes(q.toLowerCase());
    });
  }, [rows, filter]);

  const patchRow = (teamId: string, patch: Partial<RowState>) => {
    setRows((prev) =>
      prev.map((r) => (r.teamId === teamId ? { ...r, ...patch } : r))
    );
  };

  const save = async (seed: boolean) => {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const data = await adminFetch(API, {
        method: "POST",
        body: JSON.stringify(
          seed
            ? { seed: true, seasonKey: CURRENT_NBA_SEASON_KEY }
            : {
                seasonKey: CURRENT_NBA_SEASON_KEY,
                asOfJst: asOfJst.trim() || undefined,
                teams: rowsToTeams(rows),
              }
        ),
      });
      setSaved(
        seed
          ? `初期 TPE を入れました（${data.teamCount} チーム・現金/HC は空）`
          : `保存しました（${data.teamCount} チーム）`
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminGuard>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-white">
        <div>
          <h1 className="text-2xl font-semibold">トレードマシン台帳</h1>
          <p className="mt-1 text-sm text-white/55">
            既存 TPE・今季の送受現金・ハードキャップ。保存するとアプリの判定にすぐ入ります（再ビルド不要）。
            「初期 TPE を入れる」は JJNBA 2026-12-12 時点の一覧（現金・ハードキャップは空）。
          </p>
          <p className="mt-1 text-xs text-white/40">
            シーズン {CURRENT_NBA_SEASON_KEY}
            {updatedAtMs
              ? ` · 更新 ${new Date(updatedAtMs).toLocaleString("ja-JP", {
                  timeZone: "Asia/Tokyo",
                })}`
              : " · まだ Firestore に無い"}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="block space-y-1">
            <span className="text-xs uppercase tracking-wide text-white/45">
              取材時点（JST）
            </span>
            <input
              value={asOfJst}
              onChange={(e) => setAsOfJst(e.target.value)}
              placeholder="2026-12-14 12:00"
              className="w-56 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs uppercase tracking-wide text-white/45">
              チーム絞り込み
            </span>
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="LAL"
              className="w-32 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void save(false)}
            className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-40"
          >
            {busy ? "保存中…" : "保存"}
          </button>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void save(true)}
            className="rounded-lg border border-cyan-400/50 px-4 py-2 text-sm text-cyan-200 disabled:opacity-40"
          >
            初期 TPE を入れる
          </button>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void load()}
            className="rounded-lg border border-white/20 px-4 py-2 text-sm text-white/80 disabled:opacity-40"
          >
            再読込
          </button>
        </div>

        <p className="text-xs text-white/45">
          TPE は1行に1本。例:{" "}
          <code className="text-cyan-200/80">6.5M@2026-02-09 via Holiday</code>
          。現金は <code className="text-cyan-200/80">2M</code> またはドル額。
        </p>

        {error ? (
          <p className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-100">
            {saved}
          </p>
        ) : null}

        {loading ? (
          <p className="text-white/50">読み込み中…</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-white/[0.04] text-xs uppercase tracking-wide text-white/45">
                <tr>
                  <th className="px-3 py-2">Team</th>
                  <th className="px-3 py-2 min-w-[220px]">TPE</th>
                  <th className="px-3 py-2">送った現金</th>
                  <th className="px-3 py-2">受けた現金</th>
                  <th className="px-3 py-2">ハードキャップ</th>
                  <th className="px-3 py-2 min-w-[160px]">メモ</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={r.teamId}
                    className="border-t border-white/8 align-top"
                  >
                    <td className="px-3 py-2 font-semibold text-cyan-200">
                      {abbrOf(r.teamId)}
                    </td>
                    <td className="px-3 py-2">
                      <textarea
                        value={r.tpeText}
                        onChange={(e) =>
                          patchRow(r.teamId, { tpeText: e.target.value })
                        }
                        rows={2}
                        spellCheck={false}
                        placeholder="6.5M@2026-02-09"
                        className="w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={r.cashSent}
                        onChange={(e) =>
                          patchRow(r.teamId, { cashSent: e.target.value })
                        }
                        placeholder="0"
                        className="w-24 rounded border border-white/15 bg-black/40 px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={r.cashReceived}
                        onChange={(e) =>
                          patchRow(r.teamId, { cashReceived: e.target.value })
                        }
                        placeholder="0"
                        className="w-24 rounded border border-white/15 bg-black/40 px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={r.hardCap}
                        onChange={(e) =>
                          patchRow(r.teamId, {
                            hardCap: e.target.value as NbaTradeMachineHardCap,
                          })
                        }
                        className="rounded border border-white/15 bg-black/40 px-2 py-1 text-xs"
                      >
                        <option value="none">なし</option>
                        <option value="first_apron">第1エプロン</option>
                        <option value="second_apron">第2エプロン</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={r.note}
                        onChange={(e) =>
                          patchRow(r.teamId, { note: e.target.value })
                        }
                        className="w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
