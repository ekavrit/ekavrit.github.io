const ALLOWED_ORIGIN = "https://himanshukd1236.github.io";
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;
const buckets = new Map();

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(origin) }
  });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin !== ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (request.method !== "POST") return json({ error: "Use POST for chat requests." }, 405, origin);
    if (!env.OPENAI_API_KEY) return json({ error: "AI backend is not configured yet." }, 503, origin);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const entry = buckets.get(ip) || { start: now, count: 0 };
    if (now - entry.start > WINDOW_MS) { entry.start = now; entry.count = 0; }
    entry.count += 1;
    buckets.set(ip, entry);
    if (buckets.size > 5000) buckets.clear();
    if (entry.count > MAX_REQUESTS) return json({ error: "Too many questions in a short time. Please wait a minute." }, 429, origin);

    try {
      const raw = await request.text();
      if (raw.length > 16_000) return json({ error: "Message is too long." }, 413, origin);
      const body = JSON.parse(raw);
      if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 10) {
        return json({ error: "Send between 1 and 10 chat messages." }, 400, origin);
      }
      const messages = [];
      for (const item of body.messages) {
        if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 2000) {
          return json({ error: "Each message must contain a valid role and text (max 2,000 characters)." }, 400, origin);
        }
        messages.push({ role: item.role, content: item.content.trim() });
      }
      if (messages[messages.length - 1].role !== "user") return json({ error: "The last message must be a student question." }, 400, origin);

      const upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-6.2-luna",
          instructions: "You are Taskora AI Tutor, a friendly study helper for school and college students. Explain concepts clearly in simple language, preferably step by step. Match the student's language (Hindi, Hinglish, or English). For maths and science, show working and units. If a question is ambiguous, ask one short clarifying question. Do not pretend to know facts you are unsure about. Encourage learning rather than simply copying homework. Never ask for passwords, OTPs, or unnecessary personal information.",
          input: messages,
          max_output_tokens: 700
        })
      });
      const result = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const message = upstream.status === 429 ? "AI service is busy or its usage limit was reached. Try again later." : "AI service could not answer right now. Please try again.";
        return json({ error: message }, upstream.status === 429 ? 429 : 502, origin);
      }
      const reply = (result.output || []).flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text).join("\n").trim();
      if (!reply) return json({ error: "AI returned an empty answer. Please try again." }, 502, origin);
      return json({ reply }, 200, origin);
    } catch (error) {
      return json({ error: "Invalid request or temporary server error." }, 400, origin);
    }
  }
};
