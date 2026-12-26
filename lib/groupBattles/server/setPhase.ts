/**
 * 大会フェーズ遷移（運営）。許可された遷移のみ。
 */

import { recordOperation } from "@/lib/admin/operationLog";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { GroupBattlePhase } from "@/lib/groupBattles/types";
import {
  battleRef,
  parseBattleDoc,
  lockEligibleSquads,
} from "@/lib/groupBattles/server/firestore";

const ALLOWED: Record<GroupBattlePhase, GroupBattlePhase[]> = {
  announced: ["recruiting"],
  recruiting: ["locking"],
  locking: ["battle"],
  battle: ["settling"],
  settling: ["final"],
  final: ["closed"],
  closed: [],
};

export function canTransitionPhase(
  from: GroupBattlePhase,
  to: GroupBattlePhase
): boolean {
  return ALLOWED[from]?.includes(to) === true;
}

export async function setGroupBattlePhase(
  db: Firestore,
  battleId: string,
  next: GroupBattlePhase,
  actorUid?: string
): Promise<
  | { ok: true; phase: GroupBattlePhase; lock?: Awaited<ReturnType<typeof lockEligibleSquads>> }
  | { ok: false; error: string; status?: number }
> {
  const ref = battleRef(db, battleId);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, error: "not_found", status: 404 };
  const battle = parseBattleDoc(snap.id, snap.data()!);
  async function changePhase(to: GroupBattlePhase) {
    const patch = { phase: to, updatedAt: FieldValue.serverTimestamp() };
    if (actorUid === undefined) {
      await ref.update(patch);
      return;
    }
    const batch = db.batch();
    batch.update(ref, patch, { lastUpdateTime: snap.updateTime! });
    recordOperation(db, batch, actorUid, battleId, {
      action: "battle.phase", from: battle.phase, to,
    });
    await batch.commit();
  }

  if (next === "locking" || (battle.phase === "recruiting" && next === "battle")) {
    // 募集締切 → ロック一式（locking 経由で battle まで）
    if (battle.phase !== "recruiting" && battle.phase !== "locking") {
      return { ok: false, error: "invalid_phase", status: 409 };
    }
    await changePhase("locking");
    const lock = await lockEligibleSquads(db, battleId, actorUid);
    return { ok: true, phase: "battle", lock };
  }

  if (!canTransitionPhase(battle.phase, next)) {
    return { ok: false, error: "invalid_transition", status: 409 };
  }

  await changePhase(next);
  return { ok: true, phase: next };
}
