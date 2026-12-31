import { NextResponse } from "next/server";
import Stripe from "stripe";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { revalidateRankingUserFields } from "@/lib/rankings/rankingCommentCache";

/* =====================
   Stripe（遅延初期化）
===================== */
function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

/* =====================
   Firebase Admin（遅延初期化）
===================== */
function getDb() {
  if (!getApps().length) {
    if (
      !process.env.FIREBASE_PROJECT_ID ||
      !process.env.FIREBASE_CLIENT_EMAIL ||
      !process.env.FIREBASE_PRIVATE_KEY
    ) {
      throw new Error("Firebase Admin env vars are not set");
    }

    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    });
  }

  return getFirestore();
}

/* =====================
   Webhook: Subscription Update
===================== */
export async function POST(req: Request) {
  const stripe = getStripe();
  const db = getDb();

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  const body = await req.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type !== "customer.subscription.updated") {
    return NextResponse.json({ received: true });
  }

  const sub = event.data.object as Stripe.Subscription;


  /* =====================
     user 特定
  ===================== */
  const { resolveUidByStripeSubscriptionId, resolveUidByStripeCustomerId, patchCurrentBilling } =
    await import("@/lib/billing/userBillingSecure");
  const activated = event.data.previous_attributes?.status === "incomplete" && sub.status === "active";
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const uid = await resolveUidByStripeSubscriptionId(db, sub.id) ??
    (activated ? await resolveUidByStripeCustomerId(db, customerId) : null);
  if (!uid) return NextResponse.json({ received: true });

  /* =====================
     解約予約判定（Stripe仕様準拠）
  ===================== */
  const hasCancelReservation =
    sub.cancel_at_period_end === true ||
    typeof sub.cancel_at === "number" ||
    sub.cancellation_details?.reason === "cancellation_requested";

  /* =====================
     proUntil 決定
  ===================== */
  let proUntilSec: number | null = null;

  if (typeof sub.cancel_at === "number") {
    proUntilSec = sub.cancel_at;
  } else {
    proUntilSec = (sub as any).current_period_end ?? sub.items.data[0]?.current_period_end;
  }

  if (!proUntilSec) {
    console.error("[SUBSCRIPTION] no valid proUntil source");
    return NextResponse.json({ received: true });
  }

  /* =====================
     Firestore 更新
  ===================== */
  if (sub.status !== "active" && sub.status !== "trialing") {
    return NextResponse.json({ received: true });
  }
  // 初回決済が保留のまま作成された場合、支払い完了時に初めて付与する。
  if (activated && proUntilSec * 1000 > Date.now()) {
    const { applyProEntitlement } = await import("@/lib/billing/applyProEntitlement");
    const price = sub.items.data[0]?.price.id;
    await applyProEntitlement(db, uid, {
      planType: price && price === process.env.STRIPE_PRICE_ANNUAL ? "annual" : "monthly",
      proUntil: new Date(proUntilSec * 1000),
      cancelAtPeriodEnd: hasCancelReservation,
      billing: { billingProvider: "stripe", stripeCustomerId: customerId, stripeSubscriptionId: sub.id },
    });
    return NextResponse.json({ received: true });
  }
  const updateData: Record<string, unknown> = {
    cancelAtPeriodEnd: hasCancelReservation,
    proUntil: Timestamp.fromMillis(proUntilSec * 1000),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const applied = await patchCurrentBilling(db, uid, { provider: "stripe", id: sub.id }, updateData);
  if (!applied) return NextResponse.json({ received: true });
  revalidateRankingUserFields();

  console.log("[SUBSCRIPTION] User updated:", uid);

  return NextResponse.json({ received: true });
}
