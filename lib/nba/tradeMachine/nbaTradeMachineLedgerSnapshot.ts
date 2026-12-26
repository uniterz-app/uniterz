/**
 * トレードマシン台帳の Firestore スナップショット。
 * 管理画面手入力 → `nbaTradeMachineLedger/{season}` → 公開 GET はここだけ。
 */
import { recordOperation } from "@/lib/admin/operationLog";
import type { Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import {
  NBA_EAST_TEAM_IDS,
  NBA_WEST_TEAM_IDS,
} from "@/lib/nba/nbaConferenceTeams";
import {
  emptyNbaTradeMachineTeamLedger,
  type NbaTradeMachineHardCap,
  type NbaTradeMachineLedgerPublic,
  type NbaTradeMachineLedgerSnapshot,
  type NbaTradeMachineTeamLedger,
  type NbaTradeMachineTpeEntry,
} from "@/lib/predict/nbaTradeMachineLedger";
import {
  buildNbaTradeMachineLedgerCuratedTeams,
  NBA_TRADE_MACHINE_LEDGER_AS_OF_JST,
} from "@/lib/predict/nbaTradeMachineLedgerCurated";

export const NBA_TRADE_MACHINE_LEDGER_COLLECTION = "nbaTradeMachineLedger";

const ALL_TEAM_IDS: readonly string[] = [
  ...NBA_EAST_TEAM_IDS,
  ...NBA_WEST_TEAM_IDS,
];

const HARD_CAP = new Set<NbaTradeMachineHardCap>([
  "none",
  "first_apron",
  "second_apron",
]);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TPES_PER_TEAM = 12;

function str(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

function money(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function parseTpe(raw: unknown, teamId: string, index: number): NbaTradeMachineTpeEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const amount = money(o.amount);
  if (amount <= 0) return null;
  const expiresRaw = str(o.expiresDay);
  const expiresDay = DAY_RE.test(expiresRaw) ? expiresRaw : null;
  const label = str(o.label);
  const id = str(o.id) || `${teamId}-tpe-${index + 1}`;
  return { id, amount, expiresDay, label };
}

export function parseNbaTradeMachineTeamLedger(
  raw: unknown
): NbaTradeMachineTeamLedger | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const teamId = str(o.teamId);
  if (!teamId.startsWith("nba-")) return null;
  if (!ALL_TEAM_IDS.includes(teamId)) return null;
  const hardRaw = str(o.hardCap) as NbaTradeMachineHardCap;
  const hardCap = HARD_CAP.has(hardRaw) ? hardRaw : "none";
  const tpesRaw = Array.isArray(o.tpes) ? o.tpes : [];
  const tpes: NbaTradeMachineTpeEntry[] = [];
  for (const row of tpesRaw) {
    if (tpes.length >= MAX_TPES_PER_TEAM) break;
    const tpe = parseTpe(row, teamId, tpes.length);
    if (tpe) tpes.push(tpe);
  }
  return {
    teamId,
    tpes,
    cashSentUsd: money(o.cashSentUsd),
    cashReceivedUsd: money(o.cashReceivedUsd),
    hardCap,
    note: str(o.note).slice(0, 200),
  };
}

function normalizeTeams(
  rows: readonly NbaTradeMachineTeamLedger[]
): NbaTradeMachineTeamLedger[] {
  const byId = new Map(rows.map((r) => [r.teamId, r]));
  return ALL_TEAM_IDS.map(
    (teamId) => byId.get(teamId) ?? emptyNbaTradeMachineTeamLedger(teamId)
  );
}

export function publicNbaTradeMachineLedgerPayload(
  doc: NbaTradeMachineLedgerSnapshot | null,
  seasonKey: string
): NbaTradeMachineLedgerPublic {
  if (!doc) {
    return {
      seasonKey,
      asOfJst: null,
      updatedAtMs: null,
      teams: normalizeTeams([]),
    };
  }
  return {
    seasonKey: doc.seasonKey,
    asOfJst: doc.asOfJst || null,
    updatedAtMs: doc.updatedAtMs > 0 ? doc.updatedAtMs : null,
    teams: normalizeTeams(doc.teams),
  };
}

export async function loadNbaTradeMachineLedgerSnapshot(
  db: Firestore,
  seasonKey: string
): Promise<NbaTradeMachineLedgerSnapshot | null> {
  const snap = await db
    .collection(NBA_TRADE_MACHINE_LEDGER_COLLECTION)
    .doc(seasonKey)
    .get();
  if (!snap.exists) return null;
  const data = snap.data() as Record<string, unknown>;
  const teamsRaw = Array.isArray(data.teams) ? data.teams : [];
  const teams: NbaTradeMachineTeamLedger[] = [];
  for (const row of teamsRaw) {
    const parsed = parseNbaTradeMachineTeamLedger(row);
    if (parsed) teams.push(parsed);
  }
  return {
    seasonKey,
    asOfJst: str(data.asOfJst),
    updatedAtMs:
      typeof data.updatedAtMs === "number" && Number.isFinite(data.updatedAtMs)
        ? data.updatedAtMs
        : 0,
    teams: normalizeTeams(teams),
  };
}

export async function writeNbaTradeMachineLedgerSnapshot(
  db: Firestore,
  params: {
    seasonKey: string;
    asOfJst?: string;
    teams?: unknown;
    /** true のときコード内の JJNBA 由来 TPE を入れる（現金・HC は空） */
    seed?: boolean;
    actorUid?: string;
  }
): Promise<NbaTradeMachineLedgerSnapshot> {
  let parsed: NbaTradeMachineTeamLedger[] = [];
  let asOfJst = str(params.asOfJst);
  if (params.seed) {
    parsed = buildNbaTradeMachineLedgerCuratedTeams();
    if (!asOfJst) asOfJst = NBA_TRADE_MACHINE_LEDGER_AS_OF_JST;
  } else {
    const teamsRaw = Array.isArray(params.teams) ? params.teams : [];
    for (const row of teamsRaw) {
      const t = parseNbaTradeMachineTeamLedger(row);
      if (t) parsed.push(t);
    }
  }
  const teams = normalizeTeams(parsed);
  const updatedAtMs = Date.now();
  const doc: NbaTradeMachineLedgerSnapshot = {
    seasonKey: params.seasonKey,
    asOfJst,
    updatedAtMs,
    teams,
  };
  const ref = db.collection(NBA_TRADE_MACHINE_LEDGER_COLLECTION).doc(params.seasonKey);
  const payload = { ...doc, updatedAt: FieldValue.serverTimestamp() };
  if (params.actorUid === undefined) {
    await ref.set(payload, { merge: false });
  } else {
    const batch = db.batch();
    batch.set(ref, payload, { merge: false });
    recordOperation(db, batch, params.actorUid, params.seasonKey, {
      action: params.seed ? "ledger.seed" : "ledger.save", teamCount: teams.length,
    });
    await batch.commit();
  }
  return doc;
}

export { ALL_TEAM_IDS as NBA_TRADE_MACHINE_LEDGER_TEAM_IDS };
