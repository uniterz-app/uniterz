import { createHash } from "node:crypto";
import { FieldValue, type Firestore, type Transaction, type WriteBatch } from "firebase-admin/firestore";
import type { RedemptionRequestStatus } from "@/lib/redemption/redemptionTypes";
import type { GroupBattlePhase } from "@/lib/groupBattles/types";

type Operation =
  | { action: "redemption.update"; from: RedemptionRequestStatus; to: RedemptionRequestStatus; fields: string[] }
  | { action: "partner.create"; units: number }
  | { action: "partner.active"; from: boolean; to: boolean }
  | { action: "battle.create"; to: GroupBattlePhase }
  | { action: "battle.phase"; from: GroupBattlePhase; to: GroupBattlePhase }
  | { action: "ledger.seed" | "ledger.save"; teamCount: number };

// Only server-selected attributes. Never pass a request body or a user document.
export function recordOperation(
  db: Firestore,
  writer: WriteBatch | Transaction,
  actorUid: string,
  targetId: string,
  operation: Operation
) {
  if (!actorUid || !targetId) throw new Error("missing_audit_identity");
  const partner = operation.action.startsWith("partner.");
  writer.create(db.collection("admin_operation_logs").doc(), {
    actorUid,
    at: FieldValue.serverTimestamp(),
    ...(partner
      ? { codeHash: createHash("sha256").update(targetId).digest("hex") }
      : { targetId }),
    ...operation,
  });
}
