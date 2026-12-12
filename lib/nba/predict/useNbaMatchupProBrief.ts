"use client";

/**
 * 対戦カードの Pro Insight を公開 API から読む。
 * 新 UI: narrative（試合共通）。旧 brief は互換で残す。
 * Pro 限定 — Authorization 必須。
 */
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import type { PredictProBrief } from "@/lib/predict/predictProBrief";
import type { ProInsightNarrativeBrief } from "@/lib/predict/proInsightNarrativeTypes";
import {
  sanitizeProInsightPredictKit,
  type ProInsightPredictKit,
} from "@/lib/nba/insights/predictKit/predictKitTypes";
import { sanitizeProBriefForDisplay } from "@/lib/predict/validateProBrief";
import {
  sanitizeProInsightNarrativeForDisplay,
  type ProInsightNarrativeStatus,
} from "@/lib/predict/validateProInsightNarrative";

export function useNbaMatchupProBrief(opts: {
  gameId?: string | null;
  /** @deprecated 旧 HOME/AWAY。プレビュー用 */
  override?: PredictProBrief | null;
  /** ナラティブ上書き（Dev / ゲート以外のプレビュー） */
  narrativeOverride?: ProInsightNarrativeBrief | null;
  enabled?: boolean;
  /** Native: EXPO_PUBLIC_UNITERZ_API_BASE_URL */
  apiBaseUrl?: string | null;
}): {
  brief: PredictProBrief | null;
  narrative: ProInsightNarrativeBrief | null;
  /** 予想の材料（あればナラティブの代わりに出す） */
  predictKit: ProInsightPredictKit | null;
  status: ProInsightNarrativeStatus;
  loading: boolean;
  /** 生成時刻（ISO）。INSIGHT 未読マークの更新番号 */
  updatedAt: string | null;
} {
  const enabled = opts.enabled !== false;
  const override = opts.override;
  const narrativeOverride = opts.narrativeOverride;
  const gameId = (opts.gameId ?? "").trim();
  const apiBase = (opts.apiBaseUrl ?? "").replace(/\/$/, "");
  const hasNarrativeOverride = narrativeOverride != null;
  const hasBriefOverride = override != null;
  const want =
    enabled && !hasNarrativeOverride && !hasBriefOverride && !!gameId;
  const fetchScope = `${gameId}|${apiBase}`;

  const [brief, setBrief] = useState<PredictProBrief | null>(() =>
    hasBriefOverride ? sanitizeProBriefForDisplay(override) : null
  );
  const [narrative, setNarrative] = useState<ProInsightNarrativeBrief | null>(
    () =>
      hasNarrativeOverride
        ? sanitizeProInsightNarrativeForDisplay(narrativeOverride)
        : null
  );
  const [status, setStatus] = useState<ProInsightNarrativeStatus>(() =>
    hasNarrativeOverride ? "ready" : "empty"
  );
  const [predictKit, setPredictKit] = useState<ProInsightPredictKit | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [readyScope, setReadyScope] = useState<string | null>(() =>
    hasNarrativeOverride || hasBriefOverride ? fetchScope : null
  );

  useEffect(() => {
    if (hasNarrativeOverride || hasBriefOverride) setPredictKit(null);
    if (hasNarrativeOverride) {
      setNarrative(sanitizeProInsightNarrativeForDisplay(narrativeOverride));
      setStatus("ready");
      setBrief(hasBriefOverride ? sanitizeProBriefForDisplay(override) : null);
      setReadyScope(fetchScope);
      return;
    }
    if (hasBriefOverride) {
      setBrief(sanitizeProBriefForDisplay(override));
      setNarrative(null);
      setStatus("empty");
      setReadyScope(fetchScope);
      return;
    }
    if (!enabled || !gameId) {
      return;
    }

    let cancelled = false;
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const applyEmpty = () => {
      setBrief(null);
      setNarrative(null);
      setPredictKit(null);
      setUpdatedAt(null);
      setStatus("empty");
    };
    const load = async (user: { getIdToken: () => Promise<string> }) => {
      const path = `/api/nba/matchup-insight?gameId=${encodeURIComponent(gameId)}`;
      const url = apiBase ? `${apiBase}${path}` : path;
      for (let i = 0; i < 6; i++) {
        if (cancelled) return;
        if (i > 0) await sleep(1_200);
        try {
          const token = await user.getIdToken();
          const res = await fetch(url, {
            cache: "no-store",
            credentials: "same-origin",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            if (res.status === 401 || res.status === 403) continue;
            break;
          }
          const json = (await res.json()) as {
            ok?: boolean;
            brief?: PredictProBrief | null;
            narrative?: unknown;
            predictKit?: unknown;
            status?: ProInsightNarrativeStatus;
            updatedAt?: unknown;
          };
          if (cancelled) return;
          const nextNarrative = sanitizeProInsightNarrativeForDisplay(
            json.narrative
          );
          const nextKit = sanitizeProInsightPredictKit(json.predictKit);
          setNarrative(nextNarrative);
          setPredictKit(nextKit);
          setUpdatedAt(
            (nextNarrative || nextKit) && typeof json.updatedAt === "string"
              ? json.updatedAt
              : null
          );
          setBrief(sanitizeProBriefForDisplay(json.brief) ?? null);
          setStatus(
            json.status === "ready" ||
              json.status === "pending" ||
              json.status === "empty"
              ? json.status
              : nextNarrative
                ? "ready"
                : "empty"
          );
          setReadyScope(fetchScope);
          return;
        } catch {
          continue;
        }
      }
      if (!cancelled) {
        applyEmpty();
        setReadyScope(fetchScope);
      }
    };
    const unsub = auth.onIdTokenChanged((user) => {
      if (!user) return;
      void load(user);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [
    enabled,
    gameId,
    override,
    narrativeOverride,
    hasBriefOverride,
    hasNarrativeOverride,
    apiBase,
    fetchScope,
  ]);

  const resolvedNarrative = hasNarrativeOverride
    ? sanitizeProInsightNarrativeForDisplay(narrativeOverride)
    : narrative;
  const resolvedBrief = hasBriefOverride
    ? sanitizeProBriefForDisplay(override)
    : brief;
  const resolvedStatus: ProInsightNarrativeStatus = hasNarrativeOverride
    ? "ready"
    : status;
  const loading = Boolean(want && readyScope !== fetchScope);

  return {
    brief: resolvedBrief,
    narrative: resolvedNarrative,
    predictKit: hasNarrativeOverride || hasBriefOverride ? null : predictKit,
    status: resolvedStatus,
    loading,
    updatedAt: hasNarrativeOverride || hasBriefOverride ? null : updatedAt,
  };
}
