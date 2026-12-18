import crypto from "node:crypto";
import { getAdminApp } from "./firebase.js";
import { verifyBearer } from "./_lib/auth.js";
import { applyCors, consumeFirestoreRateLimit, clientIp, json } from "./_lib/security.js";
import { validateVerifyPayment } from "./_lib/validation.js";
import { sendOrderEmail, sendOrderSms } from "./_lib/notify.js";

async function claimNotification(db, orderRef, channel) {
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef);
    if (!snapshot.exists) return false;
    const channelState = snapshot.data()?.notificationChannels?.[channel];
    const state = typeof channelState === "object" ? channelState.status : channelState;
    const updatedAt = typeof channelState === "object" ? Number(channelState.updatedAt || 0) : 0;
    if (state === "sent") return false;
    if (state === "sending" && (Date.now() - updatedAt) < 5 * 60 * 1000) return false;
    transaction.set(orderRef, {
      notificationChannels: {
        [channel]: { status: "sending", updatedAt: Date.now() },
      },
    }, { merge: true });
    return true;
  });
}

async function finishNotification(orderRef, channel, sent) {
  await orderRef.set({
    notificationChannels: {
      [channel]: { status: sent ? "sent" : "failed", updatedAt: Date.now() },
    },
  }, { merge: true });
}

async function sendNotifications(db, orderId, order, profile) {
  const orderRef = db.collection("orders").doc(orderId);
  const itemsText = (order.items || [])
    .map((item) => `${item.name} x${item.qty}`)
    .join(", ");
  const itemCount = (order.items || []).reduce((sum, item) => sum + Number(item.qty || 0), 0);

  if (await claimNotification(db, orderRef, "email")) {
    const result = await sendOrderEmail({
      email: profile?.email,
      name: profile?.name,
      orderId,
      items: itemsText || "Order items",
      total: order.total,
      status: "placed",
    });
    await finishNotification(orderRef, "email", result.ok);
  }

  if (await claimNotification(db, orderRef, "sms")) {
    const result = await sendOrderSms(profile?.phone, {
      orderId,
      itemCount,
      total: order.total,
      status: "placed",
    });
    await finishNotification(orderRef, "sms", result.ok);
  }

  if (profile?.fcmToken && await claimNotification(db, orderRef, "fcm")) {
    try {
      await getAdminApp().messaging().send({
        token: profile.fcmToken,
        notification: {
          title: "Payment successful",
          body: `Order #${orderId.slice(0, 8)} placed.`,
        },
      });
      await finishNotification(orderRef, "fcm", true);
    } catch {
      console.error("FCM order notification failed");
      await finishNotification(orderRef, "fcm", false);
    }
  }
}

export default async function handler(req, res) {
  if (!applyCors(req, res)) return json(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed" });
  }

  try {
    const { decoded, db } = await verifyBearer(req, ["customer", "dealer"]);
    const schemaError = validateVerifyPayment(req.body);
    if (schemaError) return json(res, 400, { error: schemaError });

    const ip = clientIp(req);
    const rateLimit = await consumeFirestoreRateLimit(
      db,
      `verifyPayment:${decoded.uid}:${Buffer.from(ip).toString("base64").slice(0, 80)}`,
      30,
      60 * 60 * 1000
    );
    if (!rateLimit.allowed) {
      res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
      return json(res, 429, { error: "Too many requests. Please try again later." });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } =
      req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
      return json(res, 400, { error: "Payment details are incomplete" });
    }

    const orderRef = db.collection("orders").doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) return json(res, 404, { error: "Order not found" });

    const order = orderSnap.data();
    if (order.userId !== decoded.uid) return json(res, 403, { error: "You do not own this order" });
    if (order.razorpayOrderId !== razorpay_order_id) {
      return json(res, 400, { error: "Payment order mismatch" });
    }

    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    const signatureBuffer = Buffer.from(razorpay_signature, "hex");
    if (
      expectedBuffer.length !== signatureBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
    ) {
      return json(res, 400, { error: "Payment verification failed" });
    }

    const paymentStatus = await db.runTransaction(async (transaction) => {
      const latestOrderSnapshot = await transaction.get(orderRef);
      if (!latestOrderSnapshot.exists) return { kind: "missing" };
      const latestOrder = latestOrderSnapshot.data();
      if (latestOrder.status === "pending_payment") {
        const updatedAt = new Date();
        const historyRef = orderRef.collection("statusHistory").doc();
        transaction.update(orderRef, {
          status: "placed",
          paymentId: razorpay_payment_id,
          updatedAt,
        });
        transaction.set(historyRef, {
          status: "placed",
          updatedAt,
          actorUid: decoded.uid,
          source: "payment",
        });
        return { kind: "updated", status: "placed" };
      }

      if (
        latestOrder.paymentId === razorpay_payment_id
        || (latestOrder.status === "placed" && !latestOrder.paymentId)
      ) {
        return { kind: "already-verified", status: latestOrder.status };
      }

      return { kind: "conflict", status: latestOrder.status };
    });
    if (paymentStatus.kind === "missing") return json(res, 404, { error: "Order not found" });
    if (paymentStatus.kind === "conflict") {
      return json(res, 409, { error: "This order can no longer be completed with that payment." });
    }

    const profileSnap = await db.collection("users").doc(decoded.uid).get();
    const profile = profileSnap.exists ? profileSnap.data() : {};
    const notificationProfile = {
      ...profile,
      email: profile.email || decoded.email,
      phone: profile.phone || decoded.phone_number,
    };
    await sendNotifications(db, orderId, order, notificationProfile);

    return json(res, 200, { status: paymentStatus.status, orderId });
  } catch (error) {
    if (error?.status) return json(res, error.status, { error: error.message });
    console.error("verify-payment failed");
    return json(res, 500, { error: "Unable to verify payment" });
  }
}
