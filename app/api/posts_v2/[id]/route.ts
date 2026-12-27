// app/api/posts_v2/[id]/route.ts
export const runtime = "nodejs";

import { NextResponse, NextRequest } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import {
  normalizeNbaTopScorerCandidates,
  normalizeNbaTopScorerPick,
  validateNbaTopScorerPickForGame,
} from "@/lib/nba/topScorer";
import {
  normalizeWcGoalScorerPick,
  validateWcGoalScorerPickForGame,
  type WcGoalScorerPick,
} from "@/lib/legacyWcWebShims";
import { isWcKnockoutGame } from "@/lib/legacyWcWebShims";
import {
  parsePredictionPayload,
  type ParsedPredictionPayload,
} from "@/lib/predict/parsePredictionPayload";
import { FieldValue } from "firebase-admin/firestore";
import { GAME_PREDICTORS_COLLECTION } from "@/lib/games/server/gamePredictors";
import {
  logPredictionFailure,
  predictionErrorResponse,
  PredictionRequestError,
  PredictionServiceError,
  requirePredictionUid,
} from "@/lib/predict/predictionApi";
import { gameKickoffLockFromData, loadGameKickoffLock } from "@/lib/predict/gameKickoffLock";
import {
  applyLiveMarketDelta,
  parseMarketSide,
  readLiveMarketCounts,
  swapLiveMarketSide,
} from "@/lib/predict/liveGameMarket";
import {
  applyMarginPickDelta,
  marginPickSlotFromPrediction,
  marginPickSlotKey,
  readMarginPickCounts,
} from "@/lib/predict/marginPickCounts";
import { recomputeReferralActivePredictDays } from "@/lib/referral/recomputeReferralActivePredictDays";

/* ========= 試合開始判定 ========= */
async function assertPostUnlockedByLiveGame(
  gameId: unknown,
  fallbackStartAtMillis?: unknown
): Promise<void> {
  const id = String(gameId ?? "").trim();
  if (id) {
    const lock = await loadGameKickoffLock(getAdminDb(), id).catch((error) => {
      throw new PredictionServiceError("kickoff", error);
    });
    if (!lock.ok) {
      throw new PredictionRequestError(403, lock.error);
    }
    if (lock.locked) {
      throw new PredictionRequestError(403, "locked");
    }
    return;
  }
  // gameId 欠落は fail-closed
  if (typeof fallbackStartAtMillis === "number" && Number.isFinite(fallbackStartAtMillis) && Date.now() < fallbackStartAtMillis) {
    return;
  }
  throw new PredictionRequestError(403, "locked");
}

/* ========= 投稿取得（編集・削除） ========= */
async function getOwnedPostForWrite(tx: FirebaseFirestore.Transaction, uid: string, postId: string) {
  if (!postId || typeof postId !== "string" || postId.startsWith("(")) {
    throw new PredictionRequestError(400, "invalid id");
  }

  const ref = getAdminDb().collection("posts").doc(postId);
  const snap = await tx.get(ref);

  if (!snap.exists) {
    throw new PredictionRequestError(404, "not found");
  }

  const data = snap.data() || {};

  if (data.authorUid !== uid) {
    throw new PredictionRequestError(403, "forbidden");
  }

  return { ref, data };
}

async function getWritableGame(tx: FirebaseFirestore.Transaction, data: FirebaseFirestore.DocumentData) {
  const gameId = typeof data.gameId === "string" ? data.gameId.trim() : "";
  if (!gameId) {
    await assertPostUnlockedByLiveGame(null, data.startAtMillis);
    return null;
  }
  const gameRef = getAdminDb().collection("games").doc(gameId);
  const gameSnap = await tx.get(gameRef);
  if (!gameSnap.exists) throw new PredictionRequestError(403, "game_not_found");
  const gameData = gameSnap.data() ?? {};
  const lock = gameKickoffLockFromData(gameData);
  if (!lock.ok) throw new PredictionRequestError(403, lock.error);
  if (lock.locked) throw new PredictionRequestError(403, "locked");
  return { gameId, gameRef, gameData };
}

/* ========= GET ========= */
export async function GET(req: NextRequest, ctx: any) {
  const params = await ctx.params; // ★ここ重要
  try {
    const uid = await requirePredictionUid(req);

    const ref = getAdminDb().collection("posts").doc(params.id);
    const snap = await ref.get();

    if (!snap.exists) {
      return NextResponse.json({ ok: true, exists: false });
    }

    const data = snap.data() || {};
    const mine = data.authorUid === uid;
    if (!mine) {
      return NextResponse.json({ ok: true, exists: false });
    }

    let editable = false;
    if (Number(data.schemaVersion) === 2) {
      try {
        await assertPostUnlockedByLiveGame(data.gameId, data.startAtMillis);
        editable = true;
      } catch (error) {
        if (!(error instanceof PredictionRequestError)) {
          logPredictionFailure("read", "kickoff", error instanceof PredictionServiceError ? error.cause : error);
        }
        editable = false;
      }
    }

    const payload: Record<string, unknown> = {
      ok: true,
      exists: true,
      mine: true,
      editable,
    };
    if (data.prediction) payload.prediction = data.prediction;
    if (typeof data.comment === "string") payload.comment = data.comment;
    return NextResponse.json(payload);
  } catch (e) {
    return predictionErrorResponse("read", e);
  }
}

type PredictionPatch = ParsedPredictionPayload & {
  goalScorer?: WcGoalScorerPick;
};

/* ========= PATCH ========= */
export async function PATCH(req: NextRequest, ctx: any) {
  const params = await ctx.params; // ★ここ重要
  try {
    const uid = await requirePredictionUid(req);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object")
      return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });

    return await getAdminDb().runTransaction(async (tx) => {
      const { ref, data } = await getOwnedPostForWrite(tx, uid, params.id);
      if (Number(data.schemaVersion) !== 2)
        throw new PredictionRequestError(403, "forbidden");
      const game = await getWritableGame(tx, data);
      const g = game?.gameData;
      if (body.prediction != null) {
        const league = String(data.league ?? "").toLowerCase();
        const homeTeamId = g?.home?.teamId ?? g?.homeTeamId ?? data.home?.teamId ?? null;
        const awayTeamId = g?.away?.teamId ?? g?.awayTeamId ?? data.away?.teamId ?? null;

        const isKnockout = isWcKnockoutGame({
          league,
          knockout: g?.knockout ?? null,
          roundLabel: g?.roundLabel ?? null,
          wcStage: g?.wcStage ?? data.wcStage ?? null,
        });

        const parsed = parsePredictionPayload(body.prediction, data.league, isKnockout);
        if (!parsed.ok) {
          return NextResponse.json(
            { ok: false, error: parsed.error },
            { status: 400 }
          );
        }

        const rawGoalScorer = parsed.rawGoalScorer;
        const goalScorerPick =
          league === "nba"
            ? normalizeNbaTopScorerPick(rawGoalScorer)
            : normalizeWcGoalScorerPick(rawGoalScorer);
        const predRaw = body.prediction;
        const allowsGoalScorer = league === "wc" || league === "nba";
        const hasGoalScorerField =
          allowsGoalScorer &&
          predRaw !== null &&
          typeof predRaw === "object" &&
          "goalScorer" in (predRaw as object);

        if (
          allowsGoalScorer &&
          rawGoalScorer != null &&
          rawGoalScorer !== undefined &&
          !goalScorerPick
        ) {
          return NextResponse.json(
            { ok: false, error: "goalScorer invalid" },
            { status: 400 }
          );
        }
        if (!allowsGoalScorer && goalScorerPick) {
          return NextResponse.json(
            { ok: false, error: "goalScorer only allowed for wc or nba" },
            { status: 400 }
          );
        }
        if (goalScorerPick) {
          if (league === "nba") {
            const candidates = normalizeNbaTopScorerCandidates(
              g?.topScorerCandidates
            );
            const v = validateNbaTopScorerPickForGame(
              goalScorerPick,
              homeTeamId,
              awayTeamId,
              candidates.length > 0 ? candidates : null
            );
            if (!v.ok) {
              return NextResponse.json({ ok: false, error: v.error }, { status: 400 });
            }
          } else {
            const v = validateWcGoalScorerPickForGame(
              goalScorerPick,
              homeTeamId,
              awayTeamId,
              parsed.prediction.score
            );
            if (!v.ok) {
              return NextResponse.json({ ok: false, error: v.error }, { status: 400 });
            }
          }
        }

        const prediction: PredictionPatch = { ...parsed.prediction };
        const updates: FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData> = {
          updatedAt: FieldValue.serverTimestamp(),
        };

        // prediction 全体を置き換えるため、解除時は選手を含めない。
        // 同時に prediction.goalScorer を削除すると Firestore の更新パスが競合する。
        if (hasGoalScorerField && goalScorerPick) prediction.goalScorer = goalScorerPick;
        updates.prediction = prediction;
        if (typeof body.comment === "string") {
          updates.comment = body.comment.slice(0, 2000);
        }
        tx.update(ref, updates);

        const prevSide = parseMarketSide(
          (data.prediction as { winner?: unknown } | undefined)?.winner
        );
        const nextSide = parseMarketSide(prediction.winner);
        const prevMargin = marginPickSlotFromPrediction(data.prediction);
        const nextMargin = marginPickSlotFromPrediction(prediction);
        const sideChanged = prevSide && nextSide && prevSide !== nextSide;
        const marginChanged = marginPickSlotKey(prevMargin) !== marginPickSlotKey(nextMargin);
        if (game && (sideChanged || marginChanged)) {
          const { gameRef, gameData } = game;
          const patch =
            sideChanged && prevSide && nextSide
              ? swapLiveMarketSide(readLiveMarketCounts(gameData), prevSide, nextSide)
              : null;
          let marginPickCounts = readMarginPickCounts(gameData);
          if (marginChanged) {
            marginPickCounts = applyMarginPickDelta(marginPickCounts, prevMargin, -1);
            marginPickCounts = applyMarginPickDelta(marginPickCounts, nextMargin, 1);
          }
          tx.set(
            gameRef,
            {
              ...(patch
                ? {
                    marketPickCounts: patch.marketPickCounts,
                    market: patch.market,
                    marketBias: patch.marketBias,
                  }
                : {}),
              ...(marginChanged
                ? { marginPickCounts }
                : {}),
            },
            { merge: true }
          );
        }

        return NextResponse.json({ ok: true });
      }

      if (typeof body.comment !== "string")
        return NextResponse.json(
          { ok: false, error: "comment required" },
          { status: 400 }
        );

      tx.update(ref, {
        comment: body.comment.slice(0, 2000),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return NextResponse.json({ ok: true });
    });
  } catch (e) {
    return predictionErrorResponse("edit", e);
  }
}

/* ========= DELETE ========= */
export async function DELETE(req: NextRequest, ctx: any) {
  const params = await ctx.params; // ★ここで Promise → { id } に変換

  try {
    const uid = await requirePredictionUid(req);

    // 投稿削除と票数の変更を同時に確定する。競合時は所有者・開始時刻も再判定。
    const db = getAdminDb();
    await db.runTransaction(async (tx) => {
      const { ref, data } = await getOwnedPostForWrite(tx, uid, params.id);
      const game = await getWritableGame(tx, data);
      tx.delete(ref);
      if (!game) return;
      const { gameId, gameRef, gameData } = game;
      const predictorsRef = db.collection(GAME_PREDICTORS_COLLECTION).doc(gameId);
      const side = parseMarketSide(data.prediction?.winner);
      const prevCount =
        typeof gameData.predictorCount === "number" ? gameData.predictorCount : 0;
      const patch = side
        ? applyLiveMarketDelta(readLiveMarketCounts(gameData), side, -1)
        : null;
      const marginPickCounts = applyMarginPickDelta(
        readMarginPickCounts(gameData),
        marginPickSlotFromPrediction(data.prediction),
        -1
      );
      tx.set(
        predictorsRef,
        { uids: FieldValue.arrayRemove(uid) },
        { merge: true }
      );
      tx.set(
        gameRef,
        {
          ...(Array.isArray(gameData.predictorUids)
            ? { predictorUids: FieldValue.arrayRemove(uid) }
            : {}),
          predictorCount: Math.max(0, prevCount - 1),
          marginPickCounts,
          ...(patch
            ? {
                marketPickCounts: patch.marketPickCounts,
                market: patch.market,
                marketBias: patch.marketBias,
              }
            : {}),
        },
        { merge: true }
      );
    });

    // 削除後に招待日数を現存 posts から再集計（§5）
    try {
      await recomputeReferralActivePredictDays(getAdminDb(), uid);
    } catch (err) {
      logPredictionFailure("delete", "referral_day", err);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return predictionErrorResponse("delete", e);
  }
}
