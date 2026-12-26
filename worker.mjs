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

async function submit(request, env) {
  if (request.method !== "POST") return reply(405, "method");
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply(403, "origin");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return reply(415, "format");
  const to = recipients(env.ESTIMATE_TO);
  const testing = /@resend\.dev$/i.test(env.ESTIMATE_FROM);
  if (!env.RESEND_API_KEY || !mailbox(env.ESTIMATE_FROM) || !to.length ||
      (testing && to.length !== 1) ||
      !env.ESTIMATE_LIMIT) return reply(503, "unavailable");

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const limit = await env.ESTIMATE_LIMIT.limit({key: ip});
  if (!limit.success) return reply(429, "limit");

  let data;
  try {
    data = validate(await readForm(request));
  } catch (error) {
    return reply(error === 413 ? 413 : 400, "invalid");
  }
  if (!data) return reply(422, "invalid");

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
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(message));
  const key = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "estimate/" + key
    },
    body: message
  });
  if (!response.ok) return reply(502, "not_confirmed");
  const result = await response.json();
  if (typeof result?.id !== "string" || !result.id.trim() || result.error)
    return reply(502, "not_confirmed");
  return reply(200);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (path !== "/api/estimate") return reply(404, "unknown");
    try {
      return await submit(request, env);
    } catch {
      // Never return provider diagnostics or customer information.
      return reply(503, "not_confirmed");
    }
  }
};
