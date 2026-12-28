const services = new Set([
  "House washing", "Concrete & driveway cleaning", "Fence cleaning (both sides)",
  "Deck cleaning", "Commercial power washing", "Post-construction washing",
  "Window cleaning", "Other / multiple services"
]);
const maxBytes = 24576;
const fields = {name: 100, phone: 32, email: 254, property: 250, service: 80, details: 4000};

function reply(status, error) {
  return Response.json(error ? {error} : {accepted: true}, {
    status, headers: {"Cache-Control": "no-store", ...(status === 405 ? {Allow: "POST"} : {})}
  });
}

async function readForm(request) {
  if (Number(request.headers.get("content-length")) > maxBytes) throw 413;
  if (!request.body) throw 400;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      void reader.cancel().catch(() => {});
      throw 413;
    }
    buffer.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(buffer.subarray(0, size)));
}

function mailbox(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[a-z0-9_+%'=-]+(?:\.[a-z0-9_+%'=-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value);
}

// Read only the Worker secret. Never fall back to the site's public address.
function recipients(value) {
  if (typeof value !== "string" || /[\r\n]/.test(value)) return [];
  const entries = value.split(",").map(address => address.trim());
  if (entries.length > 50 || !entries.every(mailbox)) return [];
  const unique = new Map();
  for (const address of entries) {
    const key = address.toLowerCase();
    if (!unique.has(key)) unique.set(key, address);
  }
  return [...unique.values()];
}

function validate(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) || data.website !== "") return null;
  const clean = {};
  for (const [field, max] of Object.entries(fields)) {
    const value = data[field];
    if (typeof value !== "string" || value.length > max ||
        /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) ||
        (field !== "details" && /[\r\n\t]/.test(value))) return null;
    clean[field] = value.trim().replace(/\r\n?/g, "\n");
    if (field !== "details" && !clean[field]) return null;
  }
  const digits = clean.phone.replace(/\D/g, "");
  if (!mailbox(clean.email) || !services.has(clean.service) ||
      !/^\+?[0-9 ().-]+$/.test(clean.phone) || !/^\d{10,15}$/.test(digits)) return null;
  return clean;
}

// Never log request/response objects, arbitrary exception text or binding values.
const providerCodes = new Set([
  "missing_api_key", "invalid_api_key", "restricted_api_key", "validation_error",
  "invalid_from_address", "invalid_to_address", "missing_required_field",
  "rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded",
  "invalid_idempotent_request", "concurrent_idempotent_requests", "application_error"
]);

async function submit(request, env) {
  let stage = "request";
  let providerStatus;
  function log(reason, status, providerCode) {
    const event = {event: "estimate", stage, reason, status, providerStatus, providerCode};
    try {
      if (status >= 500) console.error(event);
      else if (status >= 400) console.warn(event);
      else console.log(event);
    } catch { /* Logging must not affect delivery or retry behavior. */ }
  }
  function finish(status, reason, error, providerCode) {
    log(reason, status, providerCode);
    return reply(status, error);
  }
  try {
    if (request.method !== "POST") return finish(405, "method", "method");
    if (request.headers.get("origin") !== new URL(request.url).origin)
      return finish(403, "origin_mismatch", "origin");
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return finish(415, "content_type", "format");

    stage = "configuration";
    if (!env.RESEND_API_KEY) return finish(503, "missing_key", "unavailable");
    if (typeof env.RESEND_API_KEY !== "string" || !/^[!-~]+$/.test(env.RESEND_API_KEY))
      return finish(503, "invalid_key_format", "unavailable");
    if (!mailbox(env.ESTIMATE_FROM)) return finish(503, "invalid_sender", "unavailable");
    const to = recipients(env.ESTIMATE_TO);
    if (!to.length) return finish(503, "invalid_recipients", "unavailable");
    if (/@resend\.dev$/i.test(env.ESTIMATE_FROM) && to.length !== 1)
      return finish(503, "test_recipient_count", "unavailable");
    if (typeof env.ESTIMATE_LIMIT?.limit !== "function")
      return finish(503, "invalid_limiter", "unavailable");

    stage = "rate_limit";
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const limit = await env.ESTIMATE_LIMIT.limit({key: ip});
    if (typeof limit?.success !== "boolean") return finish(503, "bad_result", "unavailable");
    if (!limit.success) return finish(429, "limited", "limit");

    stage = "body";
    const input = await readForm(request);
    stage = "validation";
    if (input?.website !== "") return finish(422, "honeypot", "invalid");
    const data = validate(input);
    if (!data) return finish(422, "fields", "invalid");

    stage = "message";
    const message = JSON.stringify({
      from: env.ESTIMATE_FROM, to, reply_to: data.email,
      subject: "Free estimate request",
      text: [
        "Name: " + data.name, "Phone: " + data.phone, "Email: " + data.email,
        "Property / city: " + data.property, "Service: " + data.service,
        "Details: " + data.details
      ].join("\n")
    });
    // Same normalized email, same Resend idempotency key across retries and isolates.
    stage = "idempotency";
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(message));
    const key = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
    stage = "resend_request";
    const signal = AbortSignal.timeout(10000);
    log("dispatch");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal,
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "estimate/" + key
      },
      body: message
    });
    providerStatus = response.status;
    stage = "resend_response";
    if (!response.ok) {
      // Only include known error categories. Messages may contain private addresses.
      let code = "unknown";
      try {
        const body = await response.json();
        if (providerCodes.has(body?.name)) code = body.name;
      } catch { /* A gateway may return a non-JSON error. */ }
      return finish(502, "rejected", "not_confirmed", code);
    }
    stage = "resend_decode";
    const result = await response.json();
    if (typeof result?.id !== "string" || !result.id.trim() || result.error)
      return finish(502, "missing_confirmation", "not_confirmed");
    return finish(200, "accepted");
  } catch (error) {
    if (stage === "body")
      return error === 413 ? finish(413, "too_large", "invalid") : finish(400, "unreadable", "invalid");
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    const reason = timedOut ? "timeout" : stage === "resend_decode" && error instanceof SyntaxError
      ? "invalid_json" : "exception";
    return finish(503, reason, "not_confirmed");
  }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (path !== "/api/estimate") return reply(404, "unknown");
    return submit(request, env);
  }
};
