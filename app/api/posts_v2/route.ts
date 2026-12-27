export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { predictionErrorResponse, requirePredictionUid } from "@/lib/predict/predictionApi";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { consumeUidActionRateLimit } from "@/lib/security/consumeUidRateLimit";
import {
  createPredictionPostV2,
  loadPredictionAuthorContext,
} from "@/lib/predict/createPredictionPostV2";
import { sanitizePredictionBody } from "@/lib/predict/batchPredict";

/* ========= POST /api/posts_v2 ========= */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
    }

    const parsed = sanitizePredictionBody(body);
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
    }

    const uid = await requirePredictionUid(req);

    const adminDb = getAdminDb();
    const rate = await consumeUidActionRateLimit(adminDb, uid, "posts_v2", 120);
    if (!rate.ok) {
      return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
    }

    const author = await loadPredictionAuthorContext(adminDb, uid);
    const created = await createPredictionPostV2({
      operation: "create",
      adminDb,
      uid,
      author,
      gameId: parsed.gameId,
      comment: parsed.comment,
      rawPrediction: parsed.rawPrediction,
      touchReferral: true,
    });
    if (!created.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: created.error,
          ...(created.existingId ? { existingId: created.existingId } : {}),
        },
        { status: created.status }
      );
    }
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (error) {
    return predictionErrorResponse("create", error);
  }
}
