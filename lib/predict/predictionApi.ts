import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import {
  schedulePredictionAlert,
  type PredictionOperation as Operation,
  type PredictionStage as Stage,
} from "@/lib/observability/predictionAlert";

// 例外本文には UID やドキュメントパスが入り得るため、固定項目と数値コードだけを記録。
export function logPredictionFailure(operation: Operation, stage: Stage, error?: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  const grpcCode = typeof code === "number" && Number.isInteger(code) && code >= 1 && code <= 16
    ? code : undefined;
  console.error(JSON.stringify({ event: "prediction_failure", operation, stage, grpcCode }));
  schedulePredictionAlert(operation, stage, grpcCode);
}

export class PredictionRequestError extends Error {
  constructor(readonly status: 400 | 401 | 403 | 404, message: string) {
    super(message);
  }
}

const tokenErrors = new Set([
  "auth/argument-error", "auth/invalid-id-token", "auth/id-token-expired",
  "auth/id-token-revoked", "auth/user-disabled", "auth/user-not-found",
]);

export async function requirePredictionUid(req: Request): Promise<string> {
  const auth = req.headers.get("authorization");
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) throw new PredictionRequestError(401, "unauthorized");
  try {
    return (await getAdminAuth().verifyIdToken(token)).uid;
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    if (typeof code === "string" && tokenErrors.has(code)) {
      throw new PredictionRequestError(401, "unauthorized");
    }
    throw new PredictionServiceError("auth", error);
  }
}

export class PredictionServiceError extends Error {
  constructor(readonly stage: "auth" | "kickoff", cause: unknown) {
    super(stage, { cause });
  }
}

export function predictionErrorResponse(operation: Operation, error: unknown) {
  if (error instanceof PredictionRequestError) {
    return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
  }
  if (error instanceof PredictionServiceError) {
    logPredictionFailure(operation, error.stage, error.cause);
  } else {
    logPredictionFailure(operation, "request", error);
  }
  if (error instanceof PredictionServiceError && error.stage === "auth") {
    return NextResponse.json({ ok: false, error: "auth_config" }, { status: 500 });
  }
  const message = operation === "create" || operation === "batch" ? "server_error" : "server error";
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}
