import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { clientErrorResponse } from "@/lib/security/clientErrorResponse";
import { requireUidFromRequest } from "@/lib/communities/serverAuth";
import { assertProUser } from "@/lib/pro/assertProUser";
import { gameProInsightRef } from "@/lib/nba/insights/gameProInsightStore";
import {
  MATCHUP_INSIGHT_CACHE_REVALIDATE_SEC,
  MATCHUP_INSIGHT_CACHE_TAG,
} from "@/lib/nba/predict/matchupInsightCache";
import {
  PRO_PICK_SIDES_MAX_GAMES,
  PRO_PICK_SIDE_GAME_FIELDS,
  proPickSidesFor,
  toProPickSideEntry,
} from "@/lib/nba/insights/predictKit/proPickSplit";

async function loadEntries(ids: string[]) {
  const db = getAdminDb();
  const [games, insights] = await Promise.all([
    db.getAll(...ids.map((id) => db.collection("games").doc(id)), { fieldMask: [...PRO_PICK_SIDE_GAME_FIELDS] }),
    db.getAll(...ids.map((id) => gameProInsightRef(db, id)), {
      fieldMask: ["predictKit.favoredTeamId", "predictKit.winPct"],
    }),
  ]);
  return ids.flatMap((id, i) => toProPickSideEntry(id, games[i]?.data(), insights[i]?.data()?.predictKit) ?? []);
}

/**
 * GET /api/nba/pro-pick-sides?ids=a,b,c（1 日ぶん・20 件まで）
 * 一覧の印用。PRO PICK が選んだチームと勝つ確率だけ返す。確定前の試合は Pro にだけ。
 * 試合共通の部分は全員で使い回し、Pro 判定は毎回する。
 */
export async function GET(req: Request) {
  const noStore = { headers: { "Cache-Control": "private, no-store" } };
  try {
    let uid: string;
    try {
      uid = await requireUidFromRequest(req);
    } catch {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, ...noStore });
    }
    const raw = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const ids = [...new Set(raw)].sort();
    if (!ids.length || ids.length > PRO_PICK_SIDES_MAX_GAMES || ids.some((id) => !/^[\w-]{1,80}$/.test(id))) {
      return NextResponse.json({ ok: false, error: "ids_invalid" }, { status: 400, ...noStore });
    }
    const [isPro, entries] = await Promise.all([
      assertProUser(uid),
      unstable_cache(() => loadEntries(ids), ["pro-pick-sides", "v1", ...ids], {
        revalidate: MATCHUP_INSIGHT_CACHE_REVALIDATE_SEC,
        tags: [MATCHUP_INSIGHT_CACHE_TAG],
      })(),
    ]);
    return NextResponse.json({ ok: true, sides: proPickSidesFor(entries, isPro) }, noStore);
  } catch (e) {
    return clientErrorResponse(e, "GET /api/nba/pro-pick-sides");
  }
}
