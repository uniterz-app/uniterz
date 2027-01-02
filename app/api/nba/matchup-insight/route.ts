import { NextResponse } from "next/server";
import { clientErrorResponse } from "@/lib/security/clientErrorResponse";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebaseAdmin";
import type { PredictProBrief } from "@/lib/predict/predictProBrief";
import { sanitizeProBriefForDisplay } from "@/lib/predict/validateProBrief";
import {
  readProInsightNarrativeMeta,
  resolveProInsightNarrativeStatus,
  sanitizeProInsightNarrativeForDisplay,
} from "@/lib/predict/validateProInsightNarrative";
import { requireUidFromRequest } from "@/lib/communities/serverAuth";
import { assertProUser } from "@/lib/pro/assertProUser";
import {
  MATCHUP_INSIGHT_CACHE_REVALIDATE_SEC,
  MATCHUP_INSIGHT_CACHE_TAG,
} from "@/lib/nba/predict/matchupInsightCache";
import {
  GAME_PRO_INSIGHT_FIELDS,
  gameProInsightRef,
  loadGameProInsight,
} from "@/lib/nba/insights/gameProInsightStore";
import { buildProInsightPreviewTeaser } from "@/lib/predict/proInsightPreviewTeaser";
import { sanitizeProInsightPredictKit } from "@/lib/nba/insights/predictKit/predictKitTypes";
import {
  PRO_PICK_REVIEW_GAME_FIELDS,
  buildProPickReview,
  finishedNbaScore,
} from "@/lib/nba/insights/predictKit/proPickReview";
import {
  hasProPickGameUnlock,
  proPickFirstFreeAvailable,
} from "@/lib/pro/proPickGameAccess";

async function loadMatchupInsightPayload(gameId: string) {
  const db = getAdminDb();
  // league の判定と、旧データ（games 上の Pro Insight 項目）のフォールバックだけ読む
  const [snap] = await db.getAll(db.collection("games").doc(gameId), {
    fieldMask: ["league", ...GAME_PRO_INSIGHT_FIELDS],
  });
  if (!snap.exists) return { kind: "not_found" as const };

  const game = snap.data() as Record<string, unknown>;
  if (String(game.league ?? "").toLowerCase() !== "nba") {
    return { kind: "not_nba" as const };
  }
  const data = await loadGameProInsight(db, gameId, game);

  const narrative = sanitizeProInsightNarrativeForDisplay(
    data.proInsightNarrative
  );
  const narrativeMeta = readProInsightNarrativeMeta(
    data.proInsightNarrative,
    data.proInsightFacts
  );
  const status = resolveProInsightNarrativeStatus({
    narrative,
    pendingBatch: narrativeMeta.pendingBatch === true,
  });

  const brief = sanitizeProBriefForDisplay(
    data.proBrief as PredictProBrief | null | undefined
  );
  const predictKit = sanitizeProInsightPredictKit(data.predictKit);

  const narrativeAtMs =
    (typeof narrativeMeta.generatedAtMs === "number"
      ? narrativeMeta.generatedAtMs
      : null) ??
    (data.proBriefUpdatedAt &&
    typeof (data.proBriefUpdatedAt as { toMillis?: () => number }).toMillis ===
      "function"
      ? (data.proBriefUpdatedAt as { toMillis: () => number }).toMillis()
      : null);
  // アプリの未読の点はこの時刻で判定する。予想の材料を作った / 直したときも点が付くよう新しい方
  const kitAtMs =
    predictKit && typeof data.predictKitAtMs === "number" ? data.predictKitAtMs : null;
  const updatedAtMs =
    kitAtMs != null && narrativeAtMs != null
      ? Math.max(kitAtMs, narrativeAtMs)
      : (kitAtMs ?? narrativeAtMs);

  return {
    kind: "ok" as const,
    body: {
      ok: true,
      gameId,
      status,
      narrative,
      narrativeMeta,
      /** 予想の材料（新しいアプリはこれがあればナラティブの代わりに出す） */
      predictKit,
      /** @deprecated 旧 HOME/AWAY。新 UI は narrative を使う */
      brief,
      updatedAt:
        updatedAtMs != null ? new Date(updatedAtMs).toISOString() : null,
    },
  };
}

/** 答え合わせ。確定前の試合は、有料の予想を読む前に null で返す */
async function loadProPickReview(gameId: string) {
  const db = getAdminDb();
  const [snap] = await db.getAll(db.collection("games").doc(gameId), {
    fieldMask: [...PRO_PICK_REVIEW_GAME_FIELDS],
  });
  const game = snap.data() as Record<string, unknown> | undefined;
  if (!finishedNbaScore(game)) return null;
  const [insight] = await db.getAll(gameProInsightRef(db, gameId), { fieldMask: ["predictKit"] });
  return buildProPickReview(game, insight?.data()?.predictKit);
}

/**
 * GET /api/nba/matchup-insight?gameId=
 *
 * Firestore gameProInsights/{id}（クライアント読み取り不可）:
 *   - proInsightNarrative … 新 UI（試合共通スナップショット · Pro 限定）
 *   - proBrief … 旧 HOME/AWAY テンプレ（互換のため残す）
 *   - predictKit … 予想の材料（Pro 限定。無料のティーザーには載せない）
 *
 * クライアントは narrative を優先。未生成は status: "empty" | "pending"。
 * Free + `teaser=1`: PREVIEW の第 1 段落と、予想の材料があるか・今季の的中率・未読点用 updatedAt だけ `{ locked: true, teaser, hasKit, kitRecord, updatedAt }`。
 *   予想の中身（確率・スコア・得点王）は返さない。どちらも無い試合は 403。
 * `review=1`: 終わった試合の答え合わせだけ `{ review }`。ログインしていれば無料にも返す。確定前は `review: null`。
 * Pro 判定は毎回。試合共通部分は unstable_cache（書き込み側 ingest で tag を捨てる）。
 */
export async function GET(req: Request) {
  try {
    let uid: string;
    try {
      uid = await requireUidFromRequest(req);
    } catch {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const gameId = (searchParams.get("gameId") ?? "").trim();
    if (!gameId) {
      return NextResponse.json(
        { ok: false, error: "gameId_required" },
        { status: 400 }
      );
    }

    if (searchParams.get("review") === "1") {
      const review = await unstable_cache(
        () => loadProPickReview(gameId),
        ["pro-pick-review", "v1", gameId],
        {
          revalidate: MATCHUP_INSIGHT_CACHE_REVALIDATE_SEC,
          tags: [MATCHUP_INSIGHT_CACHE_TAG],
        }
      )();
      return NextResponse.json(
        { ok: true, gameId, review },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const isPro = await assertProUser(uid);
    const wantsTeaser = searchParams.get("teaser") === "1";

    // Free でも、この試合を解除済み（初回の無料 / 広告）なら Pro と同じ中身を返す
    const db = getAdminDb();
    const unlocked = !isPro && (await hasProPickGameUnlock(db, uid, gameId));
    const hasAccess = isPro || unlocked;
    const noStore = { headers: { "Cache-Control": "private, no-store" } };
    if (!hasAccess && !wantsTeaser) {
      return NextResponse.json(
        { ok: false, error: "pro_required", locked: true },
        { status: 403, ...noStore }
      );
    }
    if (unlocked && wantsTeaser) {
      // 解除済みの Free は、クライアントが通常の取得（teaser なし）に切り替える
      return NextResponse.json(
        { ok: true, gameId, locked: false, unlocked: true },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const result = await unstable_cache(
      () => loadMatchupInsightPayload(gameId),
      ["matchup-insight", "v2", gameId],
      {
        revalidate: MATCHUP_INSIGHT_CACHE_REVALIDATE_SEC,
        tags: [MATCHUP_INSIGHT_CACHE_TAG],
      }
    )();

    if (result.kind !== "ok") {
      return NextResponse.json(
        { ok: false, error: result.kind },
        { status: 404, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (!hasAccess) {
      const teaser = buildProInsightPreviewTeaser(result.body.narrative);
      const hasKit = result.body.predictKit != null;
      if (!teaser && !hasKit) {
        return NextResponse.json(
          { ok: false, error: "pro_required", locked: true },
          { status: 403, ...noStore }
        );
      }
      // 初回の無料解除が使えるか（ボタンの文言を「無料」にするため）
      const firstFreeAvailable = hasKit
        ? await proPickFirstFreeAvailable(db, uid)
        : false;
      return NextResponse.json(
        {
          ok: true,
          gameId,
          locked: true,
          teaser,
          hasKit,
          kitRecord: result.body.predictKit?.record ?? null,
          firstFreeAvailable,
          /** 無料のタブ未読点用。中身は出さない */
          updatedAt: hasKit ? result.body.updatedAt : null,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    return NextResponse.json(result.body, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return clientErrorResponse(e, "GET /api/nba/matchup-insight");
  }
}
