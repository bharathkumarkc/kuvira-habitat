// Kuvira Habitat — enquiry form endpoint.
// POST https://api.kuvirahabitat.com/enquiry  (JSON or form-encoded)
// Sends the enquiry to the studio inbox via Cloudflare Email Sending.

const LIMITS = { name: 120, email: 200, interest: 120, message: 5000 };
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim());
  const h = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

const clean = (v, max) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
const oneLine = s => s.replace(/[\n\t]+/g, " ");

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = cors(origin, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (url.pathname === "/health") return json({ ok: true }, 200, headers);
    if (url.pathname !== "/enquiry") return json({ ok: false, error: "Not found" }, 404, headers);
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, headers);
    if (!headers["Access-Control-Allow-Origin"]) return json({ ok: false, error: "Origin not allowed" }, 403, headers);

    let data;
    try {
      const type = request.headers.get("Content-Type") || "";
      data = type.includes("application/json")
        ? await request.json()
        : Object.fromEntries(await request.formData());
    } catch {
      return json({ ok: false, error: "Invalid request body" }, 400, headers);
    }

    // Honeypot: real visitors never fill the hidden "company" field.
    if (clean(data.company, 200)) return json({ ok: true }, 200, headers);

    const name = oneLine(clean(data.name, LIMITS.name));
    const email = oneLine(clean(data.email, LIMITS.email));
    const interest = oneLine(clean(data.interest, LIMITS.interest)) || "General enquiry";
    const message = clean(data.message, LIMITS.message);

    if (!name) return json({ ok: false, error: "Please enter your name." }, 422, headers);
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: "Please enter a valid email address." }, 422, headers);
    if (!env.TO_ADDRESS) return json({ ok: false, error: "Enquiries are not configured yet." }, 500, headers);

    const when = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
    const text = [
      `New enquiry from kuvirahabitat.com`,
      ``,
      `Name:     ${name}`,
      `Email:    ${email}`,
      `Interest: ${interest}`,
      `Received: ${when} IST`,
      ``,
      `Message:`,
      message || "(no message)",
      ``,
      `Reply to this email to respond directly to ${name}.`,
    ].join("\n");

    try {
      await env.EMAIL.send({
        from: { email: env.FROM_ADDRESS, name: "KH Constructions Website" },
        to: env.TO_ADDRESS,
        replyTo: { email, name },
        subject: `Enquiry: ${interest} — ${name}`,
        text,
      });
      return json({ ok: true }, 200, headers);
    } catch (err) {
      console.error("send failed", err?.code, err?.message);
      return json({ ok: false, error: "We couldn't send your enquiry just now. Please try again shortly." }, 502, headers);
    }
  },
};
