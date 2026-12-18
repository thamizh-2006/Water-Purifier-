import { verifyBearer } from "./_lib/auth.js";
import { applyCors, consumeFirestoreRateLimit, json } from "./_lib/security.js";

const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export default async function handler(req, res) {
  if (!applyCors(req, res)) return json(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed" });
  }

  try {
    const { decoded, db } = await verifyBearer(req, ["admin"]);
    const { orderId, status } = req.body || {};
    if (
      typeof orderId !== "string"
      || !/^[A-Za-z0-9_-]{1,120}$/.test(orderId)
      || !ORDER_STATUSES.includes(status)
    ) {
      return json(res, 400, { error: "Choose a valid order and status." });
    }

    const rateLimit = await consumeFirestoreRateLimit(
      db,
      `updateOrderStatus:${decoded.uid}`,
      120,
      60 * 60 * 1000
    );
    if (!rateLimit.allowed) {
      res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
      return json(res, 429, { error: "Too many status changes. Please try again later." });
    }

    const orderRef = db.collection("orders").doc(orderId);
    const historyRef = orderRef.collection("statusHistory").doc();
    const updatedAt = new Date();
    const result = await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) return "missing";
      if (orderSnapshot.data()?.status === status) return "unchanged";

      transaction.update(orderRef, { status, updatedAt });
      transaction.set(historyRef, {
        status,
        updatedAt,
        actorUid: decoded.uid,
        source: "admin",
      });
      return "updated";
    });

    if (result === "missing") return json(res, 404, { error: "Order not found." });
    return json(res, 200, { status, unchanged: result === "unchanged" });
  } catch (error) {
    if (error?.status) return json(res, error.status, { error: error.message });
    console.error("update-order-status failed");
    return json(res, 500, { error: "Unable to update order status." });
  }
}
