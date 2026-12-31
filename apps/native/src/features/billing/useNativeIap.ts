import { configuredApi, demo } from "../../lib/networkTarget";
import { useCallback, useEffect, useState } from "react";
import { cyberAlert } from "../../components/cyberAlert";
import { AppState, Platform } from "react-native";
import {
  initConnection,
  endConnection,
  getProducts,
  getSubscriptions,
  requestPurchase,
  requestSubscription,
  getAvailablePurchases,
  finishTransaction,
  purchaseUpdatedListener,
  purchaseErrorListener,
  PurchaseStateAndroid,
  type Product,
  type ProductPurchase,
  type Subscription,
  type SubscriptionAndroid,
  type PurchaseError,
} from "react-native-iap";
import {
  IAP_ALL_SKUS,
  IAP_ONE_TIME_SKUS,
  IAP_SUBSCRIPTION_SKUS,
  isSubscriptionPlan,
  productIdForPlan,
  type ProIapPlan,
} from "./iapProductIds";
import { auth } from "../../lib/firebase";
import { invalidateProfileUserDocNative } from "../profile/profileUserDocCacheNative";
import { trackProPurchaseNative } from "./proFunnelNative";
import { L, resolveLocalizedLang, type LocalizedLang } from "../../../../../lib/i18n/localize";

const API_BASE = configuredApi?.replace(/\/$/, "") ?? "";

type CatalogItem = Subscription | Product;

function iapCopy(lang: LocalizedLang) {
  return {
    errorTitle: L(lang, {
      ja: "購入エラー",
      en: "Purchase error",
      ko: "구매 오류",
      zh: "购买错误",
      es: "Error de compra",
      pt: "Erro na compra",
      fr: "Erreur d'achat",
    }),
    verifyFailed: L(lang, {
      ja: "購入の検証に失敗しました。アプリを開き直すと自動で再確認します。",
      en: "We couldn't verify the purchase. It will be checked again when you reopen the app.",
      ko: "구매를 확인하지 못했습니다. 앱을 다시 열면 자동으로 다시 확인합니다.",
      zh: "无法验证此次购买。重新打开应用时会自动再次确认。",
      es: "No pudimos verificar la compra. Se volverá a comprobar al reabrir la app.",
      pt: "Não foi possível verificar a compra. Ela será verificada novamente ao reabrir o app.",
      fr: "Impossible de vérifier l'achat. Il sera revérifié à la réouverture de l'application.",
    }),
    purchaseFailed: L(lang, {
      ja: "購入処理に失敗しました。",
      en: "The purchase failed.",
      ko: "구매 처리에 실패했습니다.",
      zh: "购买处理失败。",
      es: "La compra no se pudo completar.",
      pt: "A compra falhou.",
      fr: "L'achat a échoué.",
    }),
    storeUnavailable: L(lang, {
      ja: "ストアに接続できませんでした。時間をおいて再度お試しください。",
      en: "Couldn't connect to the store. Please try again later.",
      ko: "스토어에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
      zh: "无法连接应用商店。请稍后再试。",
      es: "No se pudo conectar con la tienda. Inténtalo de nuevo más tarde.",
      pt: "Não foi possível conectar à loja. Tente novamente mais tarde.",
      fr: "Impossible de se connecter à la boutique. Réessayez plus tard.",
    }),
    trialUnavailable: L(lang, {
      ja: "このアカウントでは無料お試しを利用できません。お試しなしで購入してください。",
      en: "A free trial isn't available for this account. Please purchase without the trial.",
      ko: "이 계정은 무료 체험을 이용할 수 없습니다. 체험 없이 구매해 주세요.",
      zh: "此账户无法使用免费试用。请不使用试用直接购买。",
      es: "La prueba gratuita no está disponible para esta cuenta. Compra sin prueba.",
      pt: "O teste gratuito não está disponível para esta conta. Compre sem o teste.",
      fr: "L'essai gratuit n'est pas disponible pour ce compte. Achetez sans essai.",
    }),
    planUnavailable: L(lang, {
      ja: "プラン情報を取得できませんでした。",
      en: "Couldn't load the plan details.",
      ko: "플랜 정보를 불러오지 못했습니다.",
      zh: "无法加载方案详情。",
      es: "No se pudieron cargar los detalles del plan.",
      pt: "Não foi possível carregar os detalhes do plano.",
      fr: "Impossible de charger les détails de l'abonnement.",
    }),
    pendingTitle: L(lang, {
      ja: "支払い待ち",
      en: "Payment pending",
      ko: "결제 대기 중",
      zh: "等待付款",
      es: "Pago pendiente",
      pt: "Pagamento pendente",
      fr: "Paiement en attente",
    }),
    pendingBody: L(lang, {
      ja: "お支払いが完了すると自動で Pro になります。",
      en: "Pro will be activated automatically once the payment is completed.",
      ko: "결제가 완료되면 자동으로 Pro가 됩니다.",
      zh: "付款完成后将自动开通 Pro。",
      es: "Pro se activará automáticamente cuando se complete el pago.",
      pt: "O Pro será ativado automaticamente quando o pagamento for concluído.",
      fr: "Pro sera activé automatiquement une fois le paiement effectué.",
    }),
    nothingToRestore: L(lang, {
      ja: "復元可能な購入がありません。",
      en: "There are no purchases to restore.",
      ko: "복원할 수 있는 구매가 없습니다.",
      zh: "没有可恢复的购买。",
      es: "No hay compras que restaurar.",
      pt: "Não há compras para restaurar.",
      fr: "Aucun achat à restaurer.",
    }),
    noValidPurchase: L(lang, {
      ja: "有効な購入が見つかりませんでした。",
      en: "No active purchase was found.",
      ko: "유효한 구매를 찾지 못했습니다.",
      zh: "未找到有效的购买。",
      es: "No se encontró una compra activa.",
      pt: "Nenhuma compra ativa foi encontrada.",
      fr: "Aucun achat actif trouvé.",
    }),
    restored: L(lang, {
      ja: "購入を復元しました。",
      en: "Your purchase has been restored.",
      ko: "구매를 복원했습니다.",
      zh: "已恢复购买。",
      es: "Tu compra se ha restaurado.",
      pt: "Sua compra foi restaurada.",
      fr: "Votre achat a été restauré.",
    }),
    restoreErrorTitle: L(lang, {
      ja: "エラー",
      en: "Error",
      ko: "오류",
      zh: "错误",
      es: "Error",
      pt: "Erro",
      fr: "Erreur",
    }),
    restoreFailed: L(lang, {
      ja: "復元に失敗しました。",
      en: "Restore failed.",
      ko: "복원에 실패했습니다.",
      zh: "恢复失败。",
      es: "No se pudo restaurar.",
      pt: "A restauração falhou.",
      fr: "Échec de la restauration.",
    }),
  };
}

function androidSubscriptionOffers(products: CatalogItem[], sku: string) {
  const item = products.find((p) => p.productId === sku) as
    | Partial<SubscriptionAndroid>
    | undefined;
  return item?.subscriptionOfferDetails ?? [];
}

/**
 * Google Play 定期購入は offerToken 必須。
 * 無料トライアル（offerId あり）は対象者にだけ返る。trial=false は基本プラン（offerId なし）。
 */
function androidOfferToken(
  products: CatalogItem[],
  sku: string,
  trial: boolean
): string | null {
  const offers = androidSubscriptionOffers(products, sku);
  const offer = trial
    ? offers.find((o) => o.offerId != null)
    : (offers.find((o) => o.offerId == null) ?? offers[0]);
  return offer?.offerToken ?? null;
}

/** ストアの現地価格。定期購入は基本プランの最後の課金フェーズ（トライアル後の通常価格） */
function catalogPrice(products: CatalogItem[], sku: string): string | null {
  const item = products.find((p) => p.productId === sku) as
    | Record<string, unknown>
    | undefined;
  if (!item) return null;
  if (typeof item.localizedPrice === "string" && item.localizedPrice) {
    return item.localizedPrice;
  }
  const oneTime = item.oneTimePurchaseOfferDetails as
    | { formattedPrice?: string }
    | undefined;
  if (oneTime?.formattedPrice) return oneTime.formattedPrice;
  const offers = item.subscriptionOfferDetails as
    | Array<{
        offerId?: string | null;
        pricingPhases?: { pricingPhaseList?: Array<{ formattedPrice?: string }> };
      }>
    | undefined;
  const base = offers?.find((o) => o.offerId == null) ?? offers?.[0];
  const phases = base?.pricingPhases?.pricingPhaseList ?? [];
  return phases[phases.length - 1]?.formattedPrice ?? null;
}

/** endConnection は iOS の購入イベント送出を全体で止めるので、最後の利用者が外れたときだけ呼ぶ */
let iapConnectionUsers = 0;
let iapConnectionPromise: Promise<boolean> | null = null;
type PurchaseOutcome = "ok" | "pending" | "cancelled" | "failed";

type PurchaseWaiter = {
  sku: string;
  lang: LocalizedLang;
  resolve: (outcome: PurchaseOutcome) => void;
};

/** 購入画面が待っている購入。null のときに届いた購入（後から完了した支払い・未完了の取引）は黙って処理する */
let pendingPurchase: PurchaseWaiter | null = null;

/**
 * 同じ取引はイベント・request の戻り値・起動時の再送で何度も届く。
 * キーに uid を含め、別アカウントの結果を使い回さない。
 */
const verifiedKeys = new Set<string>();
/** サーバーが受け付けなかった取引。購入画面からの操作以外では送り直さない */
const rejectedKeys = new Set<string>();
const verifyingKeys = new Map<string, Promise<PurchaseOutcome>>();
/** 通信などの失敗で未確認の取引。アプリに戻ったときに送り直す */
const unverifiedPurchases = new Map<string, ProductPurchase>();

/** 待っている購入画面に結果を 1 回だけ返す。知らせが必要な結果はここで出す */
function settlePurchase(
  waiter: PurchaseWaiter,
  outcome: PurchaseOutcome,
  failure: "verify" | "store" = "store"
) {
  if (pendingPurchase !== waiter) return;
  pendingPurchase = null;
  waiter.resolve(outcome);
  const copy = iapCopy(waiter.lang);
  if (outcome === "pending") cyberAlert(copy.pendingTitle, copy.pendingBody);
  if (outcome === "failed") {
    cyberAlert(
      copy.errorTitle,
      failure === "verify" ? copy.verifyFailed : copy.purchaseFailed
    );
  }
}

function outcomeForStoreError(code: string | undefined): PurchaseOutcome {
  if (code === "E_USER_CANCELLED") return "cancelled";
  // iOS の「承認と購入のリクエスト」。承認されると後から購入が届く
  if (code === "E_DEFERRED_PAYMENT") return "pending";
  return "failed";
}

function retainIapConnection(): { ready: Promise<boolean>; release: () => void } {
  iapConnectionUsers += 1;
  if (!iapConnectionPromise) {
    iapConnectionPromise = initConnection()
      .then(() => true)
      .catch(() => {
        iapConnectionPromise = null;
        return false;
      });
  }
  let released = false;
  return {
    ready: iapConnectionPromise,
    release: () => {
      if (released) return;
      released = true;
      iapConnectionUsers -= 1;
      if (iapConnectionUsers === 0) {
        iapConnectionPromise = null;
        void endConnection();
      }
    },
  };
}

function purchaseKey(purchase: ProductPurchase): string | null {
  const id = purchase.transactionId || purchase.purchaseToken;
  const uid = auth.currentUser?.uid;
  return id && uid ? `${uid}:${id}` : null;
}

function isOurPurchase(
  purchase: ProductPurchase | null | undefined
): purchase is ProductPurchase {
  return (IAP_ALL_SKUS as readonly string[]).includes(purchase?.productId ?? "");
}

function isAndroidPendingPurchase(purchase: ProductPurchase): boolean {
  return (
    Platform.OS === "android" &&
    purchase.purchaseStateAndroid === PurchaseStateAndroid.PENDING
  );
}

/** サーバーが理由を返して断った（通信エラーや 5xx とは分ける） */
class IapVerifyRejectedError extends Error {
  constructor(readonly reason: string) {
    super(`verify rejected: ${reason}`);
  }
}

async function verifyOnServer(purchase: ProductPurchase): Promise<void> {
  const user = auth.currentUser;
  if (!user || !API_BASE) throw new Error("not ready");

  const token = await user.getIdToken();
  const endpoint =
    Platform.OS === "ios" ? "/api/iap/apple/verify" : "/api/iap/google/verify";

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      productId: purchase.productId,
      transactionReceipt: purchase.transactionReceipt,
      purchaseToken: purchase.purchaseToken,
      transactionId: purchase.transactionId,
      signedTransactionInfo:
        typeof (purchase as { signedTransactionInfo?: string })
          .signedTransactionInfo === "string"
          ? (purchase as { signedTransactionInfo?: string }).signedTransactionInfo
          : undefined,
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    if (body?.error && (res.status === 400 || res.status === 409)) {
      throw new IapVerifyRejectedError(body.error);
    }
    throw new Error("verify failed");
  }
  // 復元時の Android 購入は承認済みで、finishTransaction が reject する
  if (Platform.OS !== "android" || !purchase.isAcknowledgedAndroid) {
    await finishTransaction({ purchase, isConsumable: false }).catch((e) => {
      if (Platform.OS !== "android") throw e;
    });
  }
  invalidateProfileUserDocNative(user.uid);
}

async function verifyPurchaseOnce(
  purchase: ProductPurchase,
  key: string | null
): Promise<PurchaseOutcome> {
  try {
    await verifyOnServer(purchase);
    if (key) {
      verifiedKeys.add(key);
      rejectedKeys.delete(key);
      unverifiedPurchases.delete(key);
    }
    return "ok";
  } catch (e) {
    if (!(e instanceof IapVerifyRejectedError)) {
      if (key) unverifiedPurchases.set(key, purchase);
      return "failed";
    }
    if (e.reason === "pending") return "pending";
    if (key) {
      rejectedKeys.add(key);
      unverifiedPurchases.delete(key);
    }
    // 期限切れ・返金済みは付与するものがない。残すと iOS が起動のたびに送り直す
    if (Platform.OS === "ios" && (e.reason === "expired" || e.reason === "revoked")) {
      await finishTransaction({ purchase, isConsumable: false }).catch(() => {});
    }
    return "failed";
  }
}

/** 同じ取引が処理中なら、その結果を一緒に待つ */
function processPurchase(
  purchase: ProductPurchase,
  retryRejected: boolean
): Promise<PurchaseOutcome> {
  if (isAndroidPendingPurchase(purchase)) return Promise.resolve("pending");
  const key = purchaseKey(purchase);
  if (key) {
    if (verifiedKeys.has(key)) return Promise.resolve("ok");
    const running = verifyingKeys.get(key);
    if (running) return running;
    if (!retryRejected && rejectedKeys.has(key)) return Promise.resolve("failed");
  }
  const run = verifyPurchaseOnce(purchase, key).finally(() => {
    if (key) verifyingKeys.delete(key);
  });
  if (key) verifyingKeys.set(key, run);
  return run;
}

/** `waiter` は購入ボタンの request が直接返した購入のときだけ渡す */
async function handlePurchase(
  purchase: ProductPurchase | null | undefined,
  waiter: PurchaseWaiter | null = null
): Promise<void> {
  if (!isOurPurchase(purchase)) return;
  const target =
    waiter ?? (pendingPurchase?.sku === purchase.productId ? pendingPurchase : null);
  const outcome = await processPurchase(purchase, target != null);
  if (target) settlePurchase(target, outcome, "verify");
}

let listenerUsers = 0;
let listenerSubs: { remove: () => void }[] = [];

function retainPurchaseListeners(): () => void {
  listenerUsers += 1;
  if (listenerSubs.length === 0) {
    listenerSubs = [
      purchaseUpdatedListener(
        (purchase) => {
          void handlePurchase(purchase as ProductPurchase);
        },
        () => {}
      ),
      purchaseErrorListener((error: PurchaseError) => {
        const waiter = pendingPurchase;
        if (!waiter) return;
        if (error.productId && error.productId !== waiter.sku) return;
        settlePurchase(waiter, outcomeForStoreError(error.code));
      }),
    ];
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    listenerUsers -= 1;
    if (listenerUsers === 0) {
      for (const sub of listenerSubs) sub.remove();
      listenerSubs = [];
    }
  };
}

/**
 * ストアに接続し、購入の受け取り口を開く。
 * iOS は接続した瞬間に未完了の取引が届くので、先に受け取り口を開く。Android は接続後でないと開けない。
 */
function openStore(): { ready: Promise<boolean>; close: () => void } {
  let closed = false;
  let releaseListeners =
    Platform.OS === "ios" ? retainPurchaseListeners() : null;
  const conn = retainIapConnection();
  const ready = conn.ready.then((ok) => {
    if (closed || !ok) return false;
    releaseListeners ??= retainPurchaseListeners();
    return true;
  });
  return {
    ready,
    close: () => {
      if (closed) return;
      closed = true;
      releaseListeners?.();
      conn.release();
    },
  };
}

/** Android で未承認のまま残った購入（コンビニ払いの完了など）を拾ってサーバーへ送る */
async function processUnacknowledgedAndroidPurchases(): Promise<void> {
  if (Platform.OS !== "android") return;
  const purchases = await getAvailablePurchases().catch(() => []);
  for (const p of purchases) {
    if (p.isAcknowledgedAndroid) continue;
    if (p.purchaseStateAndroid !== PurchaseStateAndroid.PURCHASED) continue;
    await handlePurchase(p);
  }
}

async function retryUnverifiedPurchases(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  for (const [key, purchase] of [...unverifiedPurchases]) {
    if (key.startsWith(`${uid}:`)) await handlePurchase(purchase);
  }
}

/** ログイン中は常駐し、購入画面の外で届く購入（後払いの完了・確認に失敗した取引）を処理する */
export function useNativeIapBackgroundPurchases(enabled: boolean) {
  useEffect(() => {
    if (demo || !enabled) return;
    let alive = true;
    const store = openStore();
    const sweep = () => {
      void store.ready.then(async (ok) => {
        if (!alive || !ok) return;
        await retryUnverifiedPurchases();
        await processUnacknowledgedAndroidPurchases();
      });
    };
    sweep();
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") sweep();
    });
    return () => {
      alive = false;
      appState.remove();
      store.close();
    };
  }, [enabled]);
}

export function useNativeIap(language?: string | null) {
  const lang = resolveLocalizedLang(language);
  const [ready, setReady] = useState(false);
  const [products, setProducts] = useState<CatalogItem[]>([]);
  const [purchasing, setPurchasing] = useState(false);

  useEffect(() => {
    if (demo) return;
    let alive = true;
    const store = openStore();
    void (async () => {
      try {
        if (!(await store.ready)) throw new Error("iap connection failed");
        if (!alive) return;
        // iOS の react-native-iap は商品取得を 1 本しか保持せず、並列だと先行分が E_CANCELED になる
        const subs = await getSubscriptions({ skus: [...IAP_SUBSCRIPTION_SKUS] });
        const oneTime = await getProducts({ skus: [...IAP_ONE_TIME_SKUS] });
        if (alive) {
          setProducts([...subs, ...oneTime]);
          setReady(true);
        }
      } catch {
        if (alive) setReady(false);
      }
    })();
    return () => {
      alive = false;
      store.close();
    };
  }, []);

  /** Android はストアがトライアル対象者にだけ特典を返す。iOS / 未取得は null（判定不可） */
  const trialOfferAvailable = useCallback(
    (plan: ProIapPlan): boolean | null => {
      if (!isSubscriptionPlan(plan)) return false;
      if (Platform.OS !== "android" || !ready) return null;
      return androidOfferToken(products, productIdForPlan(plan), true) != null;
    },
    [ready, products]
  );

  const purchase = useCallback(
    async (plan: ProIapPlan, opts?: { trial?: boolean }) => {
      const copy = iapCopy(lang);
      if (purchasing) return false;
      const trialTap = isSubscriptionPlan(plan) && opts?.trial === true;
      if (!ready) {
        trackProPurchaseNative("store_unavailable", plan, trialTap);
        cyberAlert(copy.errorTitle, copy.storeUnavailable);
        return false;
      }
      setPurchasing(true);
      trackProPurchaseNative("purchase_tap", plan, trialTap);
      try {
        const sku = productIdForPlan(plan);
        let offerToken: string | null = null;
        if (Platform.OS === "android" && isSubscriptionPlan(plan)) {
          const trial = opts?.trial === true;
          offerToken = androidOfferToken(products, sku, trial);
          if (!offerToken) {
            trackProPurchaseNative("purchase_error", plan, trialTap);
            cyberAlert(
              copy.errorTitle,
              trial ? copy.trialUnavailable : copy.planUnavailable
            );
            return false;
          }
        }
        const outcome = await new Promise<PurchaseOutcome>((resolve) => {
          pendingPurchase?.resolve("cancelled");
          const waiter: PurchaseWaiter = { sku, lang, resolve };
          pendingPurchase = waiter;
          const req =
            Platform.OS === "android"
              ? offerToken
                ? requestSubscription({ subscriptionOffers: [{ sku, offerToken }] })
                : requestPurchase({ skus: [sku] })
              : isSubscriptionPlan(plan)
                ? requestSubscription({ sku })
                : requestPurchase({ sku });
          void req
            .then((result) => {
              const purchased = (Array.isArray(result) ? result[0] : result) as
                | ProductPurchase
                | null
                | undefined;
              if (purchased?.productId) void handlePurchase(purchased, waiter);
            })
            .catch((e: { code?: string } | null) => {
              settlePurchase(waiter, outcomeForStoreError(e?.code));
            });
        });
        // 支払い待ちは成功でも失敗でもないので記録しない
        if (outcome === "ok") trackProPurchaseNative("purchase_done", plan, trialTap);
        if (outcome === "cancelled") {
          trackProPurchaseNative("purchase_cancel", plan, trialTap);
        }
        if (outcome === "failed") {
          trackProPurchaseNative("purchase_error", plan, trialTap);
        }
        return outcome === "ok";
      } catch {
        trackProPurchaseNative("purchase_error", plan, trialTap);
        cyberAlert(copy.errorTitle, copy.purchaseFailed);
        return false;
      } finally {
        setPurchasing(false);
      }
    },
    [lang, ready, purchasing, products]
  );

  const restore = useCallback(async () => {
    const copy = iapCopy(lang);
    if (!ready || purchasing) return false;
    setPurchasing(true);
    try {
      const purchases = await getAvailablePurchases();
      const valid = purchases.filter((p) =>
        IAP_ALL_SKUS.includes(p.productId as (typeof IAP_ALL_SKUS)[number])
      );
      if (valid.length === 0) {
        cyberAlert("", copy.nothingToRestore);
        return false;
      }
      // 期限切れの古い取引はサーバーが 409 を返すので、1 件でも通れば復元成功
      let restored = 0;
      for (const p of valid) {
        try {
          await verifyOnServer(p);
          restored += 1;
        } catch (err) {
          if (__DEV__) console.warn("[iap restore]", p.productId, err);
        }
      }
      if (restored === 0) {
        cyberAlert("", copy.noValidPurchase);
        return false;
      }
      cyberAlert("", copy.restored);
      return true;
    } catch {
      cyberAlert(copy.restoreErrorTitle, copy.restoreFailed);
      return false;
    } finally {
      setPurchasing(false);
    }
  }, [lang, ready, purchasing]);

  const storePrice = useCallback(
    (plan: ProIapPlan): string | null =>
      catalogPrice(products, productIdForPlan(plan)),
    [products]
  );

  return {
    ready,
    products,
    purchasing,
    purchase,
    restore,
    trialOfferAvailable,
    storePrice,
  };
}
