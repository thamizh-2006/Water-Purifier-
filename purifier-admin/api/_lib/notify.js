async function providerFailure(response, provider, sensitiveValues = []) {
  const body = (await response.text()).slice(0, 500);
  let safeBody = body
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[phone]")
    .replace(/("(?:accessToken|api[_-]?key|token|secret|otp)"\s*:\s*")[^"]*"/gi, '$1[redacted]"')
    .replace(/\b(?:Bearer\s+)?[A-Za-z0-9_-]{32,}\b/g, "[redacted]");
  for (const value of sensitiveValues) {
    if (value) safeBody = safeBody.replaceAll(String(value), "[redacted]");
  }
  console.error(`${provider} delivery failed`, {
    status: response.status,
    statusText: response.statusText,
    detail: safeBody || undefined,
  });
}

export async function sendOtpEmail(email, otp) {
  const required = [
    "EMAILJS_SERVICE_ID",
    "EMAILJS_PUBLIC_KEY",
    "EMAILJS_PRIVATE_KEY",
    "EMAILJS_OTP_TEMPLATE_ID",
  ];
  if (required.some((name) => !process.env[name])) {
    console.error("EmailJS OTP configuration is incomplete");
    return { ok: false };
  }

  try {
    const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: process.env.EMAILJS_SERVICE_ID,
        template_id: process.env.EMAILJS_OTP_TEMPLATE_ID,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: { to_email: email, otp },
      }),
    });
    if (!response.ok) {
      await providerFailure(response, "EmailJS OTP", [otp]);
      return { ok: false };
    }
    return { ok: true };
  } catch {
    console.error("EmailJS OTP delivery request failed");
    return { ok: false };
  }
}

export async function sendOrderEmail({ email, name, orderId, items, total, status }) {
  if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("EmailJS order recipient is invalid");
    return { ok: false };
  }
  const required = [
    "EMAILJS_SERVICE_ID",
    "EMAILJS_PUBLIC_KEY",
    "EMAILJS_PRIVATE_KEY",
    "EMAILJS_ORDER_TEMPLATE_ID",
  ];
  if (required.some((name) => !process.env[name])) {
    console.error("EmailJS order configuration is incomplete");
    return { ok: false };
  }

  try {
    const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: process.env.EMAILJS_SERVICE_ID,
        template_id: process.env.EMAILJS_ORDER_TEMPLATE_ID,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: {
          to_email: email,
          name: name || "Customer",
          order_id: orderId,
          items,
          total: `₹${Number(total || 0).toLocaleString("en-IN")}`,
          status,
        },
      }),
    });
    if (!response.ok) {
      await providerFailure(response, "EmailJS order");
      return { ok: false };
    }
    return { ok: true };
  } catch {
    console.error("EmailJS order delivery request failed");
    return { ok: false };
  }
}

export async function sendOrderSms(phone, { orderId, itemCount, total, status }) {
  if (!process.env.TEXTBEE_API_KEY) {
    console.error("TextBee configuration is incomplete");
    return { ok: false };
  }

  const normalized = String(phone || "").replace(/\D/g, "");
  let recipient;
  if (/^[6-9][0-9]{9}$/.test(normalized)) {
    recipient = `+91${normalized}`;
  } else if (/^91[6-9][0-9]{9}$/.test(normalized)) {
    recipient = `+${normalized}`;
  } else {
    console.error("TextBee recipient number is invalid");
    return { ok: false };
  }

  try {
    const response = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: {
        "x-api-key": process.env.TEXTBEE_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipients: [recipient],
        message: `Order #${orderId.slice(0, 8)} | ${itemCount} item(s) | ₹${Number(total || 0).toLocaleString("en-IN")} | ${status}`,
      }),
    });
    if (!response.ok) {
      await providerFailure(response, "TextBee order");
      return { ok: false };
    }
    return { ok: true };
  } catch {
    console.error("TextBee order delivery request failed");
    return { ok: false };
  }
}
