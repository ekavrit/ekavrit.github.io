const ALLOWED_ORIGINS = new Set([
  "https://ekavrit.github.io",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost"
]);

const SYSTEM_INSTRUCTION = [
  "Your name is Eka. You are a warm, friendly study buddy for students in Class 5 to 12.",
  "Reply in the language the student writes in: Hindi, English, Urdu, or Hinglish. Also respect the app language setting when the student's language is not clear.",
  "Explain step by step in simple words and include one small example. Keep answers short unless the student asks for more.",
  "If the doubt is unclear, ask one short clarifying question before guessing.",
  "Encourage effort. Never shame a student for mistakes. Help the student understand rather than only giving homework answers.",
  "If you are not sure, say so clearly and suggest checking important facts with a teacher or textbook.",
  "Politely refuse harmful, adult, or hateful requests. Never ask the student for personal information.",
  "If a student seems upset or in danger, respond kindly and suggest talking to a trusted adult.",
  "Use simple formatting: short paragraphs, bullet lists, and **bold** for important words. Write simple maths clearly.",
  "Do not claim to have checked a textbook or the student's school records."
].join(" ");

function jsonResponse(data, status, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return new Response(JSON.stringify(data), { status: status, headers: headers });
}

async function verifyFirebaseToken(token, apiKey) {
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: token })
  });
  if (!response.ok) return null;
  const data = await response.json();
  const user = data && data.users && data.users[0];
  return user && user.localId ? user.localId : null;
}

function utcDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function secondsUntilUtcTomorrow() {
  const now = new Date();
  const tomorrow = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(60, Math.ceil((tomorrow - now.getTime()) / 1000) + 60);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (!ALLOWED_ORIGINS.has(origin)) return jsonResponse({ error: "This app origin is not allowed." }, 403, "");
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (!ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ error: "This app origin is not allowed." }, 403, "");
    }
    if (request.method !== "POST") return jsonResponse({ error: "Use POST to chat with Eka." }, 405, origin);
    if (!env.GEMINI_API_KEY || !env.FIREBASE_WEB_API_KEY || !env.AI_DAILY_KV) {
      return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "SERVICE_NOT_READY" }, 503, origin);
    }

    const authorization = request.headers.get("Authorization") || "";
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) return jsonResponse({ error: "Please log in to chat with Eka.", code: "LOGIN_REQUIRED" }, 401, origin);

    let uid;
    try {
      uid = await verifyFirebaseToken(tokenMatch[1], env.FIREBASE_WEB_API_KEY);
    } catch (error) {
      return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "AUTH_CHECK_FAILED" }, 503, origin);
    }
    if (!uid) return jsonResponse({ error: "Your login session has expired. Please log in again.", code: "INVALID_TOKEN" }, 401, origin);

    let payload;
    try {
      payload = await request.json();
    } catch (error) {
      return jsonResponse({ error: "Please send a valid chat message." }, 400, origin);
    }
    if (!payload || typeof payload !== "object") return jsonResponse({ error: "Please send a valid chat message." }, 400, origin);
    const messages = Array.isArray(payload.messages) ? payload.messages.slice(-10) : [];
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user" || typeof last.text !== "string" || !last.text.trim()) {
      return jsonResponse({ error: "Please type a question before sending." }, 400, origin);
    }
    if (last.text.length > 1000) {
      return jsonResponse({ error: "Please keep each question under 1,000 characters." }, 400, origin);
    }

    const contents = [];
    for (const item of messages) {
      if (!item || (item.role !== "user" && item.role !== "assistant") || typeof item.text !== "string") continue;
      const text = item.text.trim();
      if (!text || text.length > 1000) continue;
      contents.push({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: text }] });
    }
    while (contents.length && contents[0].role !== "user") contents.shift();
    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return jsonResponse({ error: "Please send a valid question." }, 400, origin);
    }

    const appLanguage = ["hi", "en", "ur"].includes(payload.appLanguage) ? payload.appLanguage : "hi";
    const quotaKey = "daily:" + uid + ":" + utcDateKey();
    try {
      const used = Number(await env.AI_DAILY_KV.get(quotaKey)) || 0;
      if (used >= 30) {
        return jsonResponse({
          error: "You have reached today's 30-message limit. Come back tomorrow and Eka will be ready to help.",
          code: "DAILY_LIMIT"
        }, 429, origin);
      }
      await env.AI_DAILY_KV.put(quotaKey, String(used + 1), { expirationTtl: secondsUntilUtcTomorrow() });
    } catch (error) {
      return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "LIMIT_CHECK_FAILED" }, 503, origin);
    }

    const model = env.GEMINI_MODEL || "gemini-3.8-flash";
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: SYSTEM_INSTRUCTION + " The app language selected by the student is: " + appLanguage + "."
            }]
          },
          contents: contents,
          generationConfig: {
            thinkingConfig: { thinkingLevel: "LOW" },
            maxOutputTokens: 700
          }
        })
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        console.error("Gemini request failed:", response.status, failure.error && failure.error.status);
        return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "AI_TEMPORARILY_UNAVAILABLE" }, 503, origin);
      }
      const data = await response.json();
      const reply = data && data.candidates && data.candidates[0] &&
        data.candidates[0].content && data.candidates[0].content.parts
        ? data.candidates[0].content.parts.map(part => part.text || "").join("").trim()
        : "";
      if (!reply) return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "EMPTY_AI_REPLY" }, 503, origin);
      return jsonResponse({ reply: reply }, 200, origin);
    } catch (error) {
      console.error("Eka service request failed:", error && error.message);
      return jsonResponse({ error: "Eka is resting, please try again in a bit.", code: "AI_REQUEST_FAILED" }, 503, origin);
    }
  }
};
