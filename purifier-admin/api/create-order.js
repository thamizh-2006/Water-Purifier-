import { verifyBearer } from "./_lib/auth.js";
import { applyCors, consumeFirestoreRateLimit, clientIp, json } from "./_lib/security.js";
import { validateCreateOrder } from "./_lib/validation.js";

export default async function handler(req, res) {
  if (!applyCors(req, res)) return json(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed" });
  }

  try {
    const { decoded, profile, db } = await verifyBearer(req, ["customer", "dealer"]);
    const schemaError = validateCreateOrder(req.body);
    if (schemaError) return json(res, 400, { error: schemaError });

    const ip = clientIp(req);
    const rateLimit = await consumeFirestoreRateLimit(
      db,
      `createOrder:${decoded.uid}:${Buffer.from(ip).toString("base64").slice(0, 80)}`,
      20,
      60 * 60 * 1000
    );
    if (!rateLimit.allowed) {
      res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
      return json(res, 429, { error: "Too many requests. Please try again later." });
    }
    const role = profile.role === "dealer" && profile.dealerStatus === "approved"
      ? "dealer"
      : "customer";
    const { items, address, lat, lng } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return json(res, 400, { error: "Cart is empty" });
    }
    if (!address || typeof address !== "string" || address.trim().length < 10) {
      return json(res, 400, { error: "A valid delivery address is required" });
    }

    const seen = new Map();
    for (const item of items) {
      const productId = String(item.productId || "");
      const qty = Number(item.qty);
      if (!productId || !Number.isInteger(qty) || qty < 1) {
        return json(res, 400, { error: "Invalid cart item" });
      }
      if (role === "dealer" && qty < 5) {
        return json(res, 400, { error: "Approved dealers must order at least 5 units per item" });
      }
      seen.set(productId, (seen.get(productId) || 0) + qty);
    }

    let total = 0;
    const pricedItems = [];
    for (const [productId, qty] of seen) {
      const productSnap = await db.collection("products").doc(productId).get();
      if (!productSnap.exists) return json(res, 400, { error: "One or more products were not found" });

      let unitPrice = Number(productSnap.data().retailPrice);
      if (role === "dealer") {
        const wholesaleSnap = await db.collection("wholesalePrices").doc(productId).get();
        if (!wholesaleSnap.exists) {
          return json(res, 400, { error: "Wholesale price is unavailable" });
        }
        unitPrice = Number(wholesaleSnap.data().price);
      }
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return json(res, 400, { error: "Invalid product price" });
      }

      const product = productSnap.data();
      total += unitPrice * qty;
      pricedItems.push({ productId, name: product.name, qty, unitPrice });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return json(res, 500, { error: "Razorpay is not configured" });
    }

    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(total * 100),
        currency: "INR",
        receipt: `order_${decoded.uid.slice(0, 8)}_${Date.now()}`,
      }),
    });
    const razorpayOrder = await razorpayResponse.json();
    if (!razorpayResponse.ok) {
      return json(res, 502, { error: "Could not create payment order" });
    }

    const orderRef = db.collection("orders").doc();
    const createdAt = new Date();
    const batch = db.batch();
    batch.set(orderRef, {
      userId: decoded.uid,
      role,
      items: pricedItems,
      total,
      address: address.trim(),
      lat: typeof lat === "number" ? lat : null,
      lng: typeof lng === "number" ? lng : null,
      razorpayOrderId: razorpayOrder.id,
      paymentId: "",
      status: "pending_payment",
      createdAt,
      updatedAt: createdAt,
    });
    batch.set(orderRef.collection("statusHistory").doc(), {
      status: "pending_payment",
      updatedAt: createdAt,
      source: "system",
    });
    await batch.commit();

    return json(res, 200, {
      orderId: orderRef.id,
      razorpayOrderId: razorpayOrder.id,
      amount: Math.round(total * 100),
      currency: "INR",
      keyId,
    });
  } catch (error) {
    if (error?.status) return json(res, error.status, { error: error.message });
    console.error("create-order failed");
    return json(res, 500, { error: "Unable to create order" });
  }
}
