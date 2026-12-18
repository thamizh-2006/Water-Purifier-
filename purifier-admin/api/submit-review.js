import { verifyBearer } from "./_lib/auth.js";
import { applyCors, consumeFirestoreRateLimit, json } from "./_lib/security.js";
import { validateSubmitReview } from "./_lib/validation.js";

export default async function handler(req, res) {
  if (!applyCors(req, res)) return json(res, 403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed" });
  }

  try {
    const { decoded, profile, db } = await verifyBearer(req, ["customer", "dealer"]);
    const schemaError = validateSubmitReview(req.body);
    if (schemaError) return json(res, 400, { error: schemaError });

    const rateLimit = await consumeFirestoreRateLimit(
      db,
      `submitReview:${decoded.uid}`,
      12,
      60 * 60 * 1000
    );
    if (!rateLimit.allowed) {
      res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
      return json(res, 429, { error: "Too many review updates. Try again later." });
    }

    const { productId, rating, text } = req.body;
    const deliveredOrders = await db.collection("orders")
      .where("userId", "==", decoded.uid)
      .where("status", "==", "delivered")
      .get();
    const isEligible = deliveredOrders.docs.some((orderSnapshot) => {
      const items = orderSnapshot.data()?.items;
      return Array.isArray(items)
        && items.some((item) => String(item?.productId || "") === productId);
    });
    if (!isEligible) {
      return json(res, 403, { error: "You can review this product after it is delivered." });
    }

    const reviewRef = db.collection("reviews").doc(`${productId}_${decoded.uid}`);
    const existing = await reviewRef.get();
    if (existing.exists && existing.data()?.userId !== decoded.uid) {
      return json(res, 409, { error: "Unable to update this review." });
    }
    const now = new Date();
    const review = {
      productId,
      userId: decoded.uid,
      userName: String(profile.name || decoded.name || "Customer").trim(),
      rating,
      text: text.trim(),
      verified: true,
      createdAt: existing.exists ? existing.data()?.createdAt || now : now,
      updatedAt: now,
    };
    await reviewRef.set(review);

    return json(res, 200, { review: { id: reviewRef.id, ...review } });
  } catch (error) {
    if (error?.status) return json(res, error.status, { error: error.message });
    console.error("submit-review failed");
    return json(res, 500, { error: "Unable to submit review." });
  }
}
