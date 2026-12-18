export function validateCreateOrder(body) {
  if (!body || typeof body !== "object") return "Invalid request";
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
    return "Cart is empty or too large";
  }
  if (typeof body.address !== "string" || body.address.trim().length < 10 || body.address.trim().length > 300) {
    return "Enter a valid delivery address";
  }
  if (body.lat !== undefined && body.lat !== null && (typeof body.lat !== "number" || body.lat < -90 || body.lat > 90)) {
    return "Invalid location";
  }
  if (body.lng !== undefined && body.lng !== null && (typeof body.lng !== "number" || body.lng < -180 || body.lng > 180)) {
    return "Invalid location";
  }

  const seen = new Set();
  for (const item of body.items) {
    if (!item || typeof item !== "object") return "Invalid cart item";
    if (typeof item.productId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(item.productId)) {
      return "Invalid cart item";
    }
    if (seen.has(item.productId)) return "Duplicate cart item";
    seen.add(item.productId);
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 999) {
      return "Quantity must be a positive integer";
    }
  }
  return null;
}

export function validateVerifyPayment(body) {
  if (!body || typeof body !== "object") return "Invalid request";
  const fields = ["orderId", "razorpay_order_id", "razorpay_payment_id", "razorpay_signature"];
  if (fields.some((field) => typeof body[field] !== "string" || body[field].trim().length < 1)) {
    return "Payment details are incomplete";
  }
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(body.orderId)) return "Invalid order";
  if (body.razorpay_order_id.length > 120 || body.razorpay_payment_id.length > 120) return "Invalid payment details";
  if (!/^[a-f0-9]{64}$/i.test(body.razorpay_signature)) return "Invalid payment signature";
  return null;
}

export function validateSubmitReview(body) {
  if (!body || typeof body !== "object") return "Invalid review request";
  if (typeof body.productId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(body.productId)) {
    return "Invalid product";
  }
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    return "Choose a rating from 1 to 5 stars.";
  }
  if (typeof body.text !== "string") return "Review text is required.";
  const text = body.text.trim();
  if (text.length < 10 || text.length > 500) {
    return "Review must be between 10 and 500 characters.";
  }
  return null;
}
