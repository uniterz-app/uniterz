/**
 * Web `usePeriodRankingsBulk` 相当 — NBA Weekly / Monthly
 * 一覧は共有キャッシュ。My Rank は personalOnly overlay（top50 外対応）。
 */

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { getUniterzApiBaseUrl } from "../games/submitPredictionApi";
import type { RankingDivision } from "../../../../../lib/rankings/rankingDivision";
import type { RankingPeriod } from "../../../../../lib/rankings/rankingPeriod";
import type { BulkMetricPayload } from "./useNativeCumulativeRankingsBulk";
import { mergePeriodPersonalOverlay } from "../../../../../lib/rankings/mergePeriodPersonalOverlay";
import {
  appendRankingSnapshotGenerationParam,
  fetchRankingSnapshotGeneration,
} from "../../../../../lib/rankings/rankingSnapshotGenerationClient";

type PeriodBulkResult = {
  byMetric: Record<string, BulkMetricPayload>;
  availableLabels: string[];
  activeLabel: string | null;
  proRequired: boolean;
  snapshotGeneration: string | null;
  /** 通信できなかった。空のスナップショットとは分ける */
  loadFailed: boolean;
};

const emptyResult: PeriodBulkResult = {
  byMetric: {},
  availableLabels: [],
  activeLabel: null,
  proRequired: false,
  snapshotGeneration: null,
  loadFailed: false,
};

/** 世代キー付きなので長めでも安全（16:00 で key が変わる） */
const PERIOD_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PERSONAL_CACHE_TTL_MS = 60 * 1000;

type PeriodCacheEntry = { at: number; value: PeriodBulkResult };
const periodCache = new Map<string, PeriodCacheEntry>();
const periodInflight = new Map<string, Promise<PeriodBulkResult>>();

type PersonalCacheEntry = {
  at: number;
  byMetric: Record<string, BulkMetricPayload>;
};
const personalCache = new Map<string, PersonalCacheEntry>();
const personalInflight = new Map<
  string,
  Promise<Record<string, BulkMetricPayload>>
>();

export function clearPeriodRankingsClientCache(): void {
  periodCache.clear();
  periodInflight.clear();
  personalCache.clear();
  personalInflight.clear();
}

function periodResultHasRows(value: PeriodBulkResult): boolean {
  return Object.values(value.byMetric).some(
    (metric) => Array.isArray(metric?.rows) && metric.rows.length > 0
  );
}

function periodCacheKey(
  period: string,
  label: string | null,
  division: RankingDivision,
  generation: string
): string {
  return `${period}|${label ?? "current"}|${division}|${generation}`;
}

function personalCacheKey(
  uid: string,
  period: string,
  label: string | null,
  division: RankingDivision,
  generation: string
): string {
  return `${uid}|${periodCacheKey(period, label, division, generation)}`;
}

async function fetchPeriodPersonalOverlayNative(opts: {
  period: string;
  label: string | null;
  division: RankingDivision;
}): Promise<Record<string, BulkMetricPayload>> {
  const base = getUniterzApiBaseUrl();
  if (!base) return {};
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) return {};

  const params = new URLSearchParams({
    period: opts.period,
    personalOnly: "1",
  });
  if (opts.label) params.set("label", opts.label);
  if (opts.division === "open") params.set("division", "open");

  const res = await fetch(
    `${base}/api/period-ranking/bulk?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  if (!res.ok) return {};
  const json = (await res.json()) as {
    ok?: boolean;
    byMetric?: Record<string, BulkMetricPayload>;
  };
  if (!json?.ok) return {};
  return json.byMetric ?? {};
}

export function useNativePeriodRankingsBulk(
  period: Exclude<RankingPeriod, "season"> | null,
  label: string | null = null,
  division: RankingDivision = "standard"
) {
  const [uid, setUid] = useState<string | null>(null);
  const [listReady, setListReady] = useState(false);
  const [personalPending, setPersonalPending] = useState(false);
  const [byMetric, setByMetric] = useState<Record<string, BulkMetricPayload>>(
    {}
  );
  const [sharedByMetric, setSharedByMetric] = useState<
    Record<string, BulkMetricPayload>
  >({});
  const [availableLabels, setAvailableLabels] = useState<string[]>([]);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [proRequired, setProRequired] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null));
  }, []);

  /**
   * Pick Up ↔ PRO LEAGUE 切替で、旧 division の byMetric が1フレ残ると
   * Pro クロムに Pickup 順位が出る。描画前に必ず捨てる。
   */
  useLayoutEffect(() => {
    if (!period) {
      setByMetric({});
      setSharedByMetric({});
      setAvailableLabels([]);
      setActiveLabel(null);
      setProRequired(false);
      setPersonalPending(false);
      setListReady(true);
      return;
    }
    setListReady(false);
    setPersonalPending(false);
    setByMetric({});
    setSharedByMetric({});
    setProRequired(false);
  }, [period, label, division]);

  const loadShared = useCallback(async (): Promise<PeriodBulkResult> => {
    if (!period) return emptyResult;

    const base = getUniterzApiBaseUrl();
    const generation = await fetchRankingSnapshotGeneration(base);
    const key = periodCacheKey(period, label, division, generation);
    const cached = periodCache.get(key);
    if (
      cached &&
      periodResultHasRows(cached.value) &&
      Date.now() - cached.at < PERIOD_CACHE_TTL_MS
    ) {
      return cached.value;
    }

    const pending = periodInflight.get(key);
    const run =
      pending ??
      (async (): Promise<PeriodBulkResult> => {
        try {
          if (!base) return { ...emptyResult, loadFailed: true };
          const token =
            division === "open"
              ? await auth.currentUser?.getIdToken().catch(() => null)
              : null;
          const params = new URLSearchParams({ period });
          if (label) params.set("label", label);
          if (division === "open") params.set("division", "open");
          appendRankingSnapshotGenerationParam(params, generation);
          const res = await fetch(
            `${base}/api/period-ranking/bulk?${params.toString()}`,
            {
              headers: token
                ? { Authorization: `Bearer ${token}` }
                : undefined,
              cache: "no-store",
            }
          );
          const json = (await res.json()) as {
            ok?: boolean;
            error?: string;
            label?: string;
            byMetric?: Record<string, BulkMetricPayload>;
            availableLabels?: string[];
            snapshotGeneration?: string;
          };
          if (res.status === 403 && json?.error === "pro_required") {
            return { ...emptyResult, proRequired: true };
          }
          if (!res.ok || !json?.ok) return emptyResult;
          return {
            byMetric: json.byMetric ?? {},
            availableLabels: json.availableLabels ?? [],
            activeLabel: json.label ?? null,
            proRequired: false,
            snapshotGeneration: generation,
            loadFailed: false,
          };
        } catch {
          return { ...emptyResult, loadFailed: true };
        }
      })().finally(() => {
        periodInflight.delete(key);
      });

    if (!pending) periodInflight.set(key, run);

    const value = await run;
    if (value.snapshotGeneration !== null && periodResultHasRows(value)) {
      periodCache.set(key, { at: Date.now(), value });
    }
    return value;
  }, [period, label, division]);

  useEffect(() => {
    if (!period) return;
    let cancelled = false;
    void (async () => {
      const value = await loadShared();
      if (cancelled) return;
      setSharedByMetric(value.byMetric);
      setByMetric(value.byMetric);
      setAvailableLabels(value.availableLabels);
      setActiveLabel(value.activeLabel);
      setProRequired(value.proRequired);
      setLoadFailed(value.loadFailed);
      setListReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadShared, period]);

  useEffect(() => {
    if (!period || !listReady || proRequired) {
      setPersonalPending(false);
      return;
    }
    if (!uid) {
      setPersonalPending(false);
      return;
    }
    /** 一覧がホールド／空フォールバックした label に合わせる（MY RANK の期間ずれ防止） */
    const resolvedLabel = activeLabel ?? label;
    if (!resolvedLabel) {
      setPersonalPending(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      const base = getUniterzApiBaseUrl();
      const generation = await fetchRankingSnapshotGeneration(base);
      if (cancelled) return;
      const key = personalCacheKey(
        uid,
        period,
        resolvedLabel,
        division,
        generation
      );

      const hit = personalCache.get(key);
      if (hit && Date.now() - hit.at < PERSONAL_CACHE_TTL_MS) {
        if (cancelled) return;
        setByMetric(mergePeriodPersonalOverlay(sharedByMetric, hit.byMetric));
        setPersonalPending(false);
        return;
      }

      setPersonalPending(true);
      const pending = personalInflight.get(key);
      const run =
        pending ??
        fetchPeriodPersonalOverlayNative({
          period,
          label: resolvedLabel,
          division,
        }).finally(() => {
          personalInflight.delete(key);
        });
      if (!pending) personalInflight.set(key, run);

      try {
        const personal = await run;
        personalCache.set(key, { at: Date.now(), byMetric: personal });
        if (cancelled) return;
        setByMetric(mergePeriodPersonalOverlay(sharedByMetric, personal));
      } catch {
        if (!cancelled) setByMetric(sharedByMetric);
      } finally {
        if (!cancelled) setPersonalPending(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    period,
    label,
    activeLabel,
    division,
    uid,
    listReady,
    proRequired,
    sharedByMetric,
  ]);

  const ensureMetric = useCallback((_metric: string) => {
    /* period bulk loads all metrics at once */
  }, []);

  return {
    listReady: period ? listReady : true,
    personalPending: period ? personalPending : false,
    myUid: uid,
    byMetric: period ? byMetric : {},
    ensureMetric,
    availableLabels: period ? availableLabels : [],
    activeLabel,
    proRequired,
    loadFailed: period ? loadFailed : false,
  };
}
