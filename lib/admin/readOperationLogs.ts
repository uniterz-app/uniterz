import { FieldPath, type Firestore } from "firebase-admin/firestore";

const labels = new Map([
  ["redemption.update", "商品交換の更新"], ["partner.create", "紹介コードの発行"],
  ["partner.active", "紹介コードの切替"], ["battle.create", "大会の作成"],
  ["battle.phase", "大会の進行"], ["ledger.seed", "台帳の初期投入"], ["ledger.save", "台帳の保存"],
]);
const fields = new Map([
  ["status", "状態"], ["trackingNumber", "追跡番号"], ["trackingCarrier", "配送会社"],
  ["orderReference", "注文番号"], ["adminNote", "管理メモ"],
]);
const states = new Map([
  ["draft","下書き"], ["pending","申請中"], ["needs_revision","要修正"], ["approved","承認済み"],
  ["ordered","注文済み"], ["shipped","発送済み"], ["completed","完了"], ["cancelled","取消"],
  ["rejected","却下"], ["announced","予告"], ["recruiting","募集中"], ["locking","確定処理中"],
  ["battle","対戦中"], ["settling","集計中"], ["final","結果確定"], ["closed","終了"],
]);
function state(value: unknown) {
  if (typeof value === "boolean") return value ? "有効" : "無効";
  return typeof value === "string" ? states.get(value) ?? "不明" : "不明";
}
function count(value: unknown) {
  return Number.isSafeInteger(value) ? String(value) : "不明";
}
function describe(data: Record<string, unknown>) {
  switch (data.action) {
    case "partner.create": return count(data.units) + " Unit";
    case "ledger.seed":
    case "ledger.save": return count(data.teamCount) + " チーム";
    case "battle.create": return state(data.to);
    case "redemption.update": {
      const changes = Array.isArray(data.fields)
        ? data.fields.map(key => fields.get(key)).filter(Boolean).join("・") : "";
      return [state(data.from) + " → " + state(data.to), changes].filter(Boolean).join(" / ");
    }
    default: return state(data.from) + " → " + state(data.to);
  }
}

export const pageSize = 25;
export async function readOperationLogs(db: Firestore, cursor: string | null) {
  const logs = db.collection("admin_operation_logs");
  let query = logs.orderBy("at", "desc").orderBy(FieldPath.documentId(), "desc");
  if (cursor !== null) {
    if (!/^[a-zA-Z0-9]{20}$/.test(cursor)) return null;
    const last = await logs.doc(cursor).get();
    if (!last.exists || !last.get("at")) return null;
    query = query.startAfter(last);
  }
  const { docs } = await query.limit(pageSize + 1).get();
  const rows = docs.slice(0, pageSize).map(doc => {
    const data = doc.data();
    const title = labels.get(data.action);
    const partner = title && data.action.startsWith("partner.");
    const target = partner
      ? typeof data.codeHash === "string" && /^[a-f0-9]{64}$/.test(data.codeHash)
        ? "コード識別子 " + data.codeHash.slice(0, 12) : "—"
      : title && typeof data.targetId === "string" ? data.targetId : "—";
    return {
      id: doc.id, at: data.at?.toDate?.().toISOString() ?? null,
      actorUid: typeof data.actorUid === "string" ? data.actorUid : "—",
      title: title ?? "未対応の操作", target, detail: title ? describe(data) : "—",
    };
  });
  return { rows, next: docs.length > pageSize ? rows[pageSize - 1].id : null };
}
export type LogPage = NonNullable<Awaited<ReturnType<typeof readOperationLogs>>>;
