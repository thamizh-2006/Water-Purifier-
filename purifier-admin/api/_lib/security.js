function getAllowedOrigins() {
  const configured = String(process.env.ADMIN_WEB_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return new Set(configured);
}

export function applyCors(req, res) {
  const origin = String(req.headers.origin || "");
  const allowed = getAllowedOrigins();
  if (origin && allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "600");
  return Boolean(!origin || allowed.has(origin));
}

export function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(req.headers["x-real-ip"] || "unknown").slice(0, 80);
}

export function json(res, status, body) {
  res.status(status).json(body);
}

export async function consumeFirestoreRateLimit(db, key, limit, windowMs) {
  const ref = db.collection("rateLimits").doc(key);
  const now = Date.now();
  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const data = snap.exists ? snap.data() : {};
    let count = Number(data.count || 0);
    const resetAt = Number(data.resetAt || 0);
    if (now >= resetAt) {
      count = 0;
    }
    if (count >= limit) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(((resetAt || now + windowMs) - now) / 1000)) };
    }
    transaction.set(ref, {
      count: count + 1,
      resetAt: resetAt > now ? resetAt : now + windowMs,
    }, { merge: true });
    return { allowed: true, retryAfterSeconds: 0 };
  });
}
