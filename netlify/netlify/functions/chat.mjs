// OpenAI relay: POST /v1/chat/completions -> https://api.openai.com/v1/chat/completions
const MAX_BODY = 262144;

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "x-relay-source": "netlify" },
  });
}

export default async (request) => {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/" || path === "/health") {
    return json({ ok: true, service: "api" }, 200);
  }
  if (request.method !== "POST" || path !== "/v1/chat/completions") {
    return json({ error: { code: "route_not_found" } }, 404);
  }
  const token = process.env.ACCESS_TOKEN;
  if (token && request.headers.get("x-proxy-token") !== token) {
    return json({ error: { code: "bad_proxy_token" } }, 401);
  }
  const auth = request.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+/i.test(auth)) {
    return json({ error: { code: "missing_authorization" } }, 401);
  }
  const bodyText = await request.text();
  if (bodyText.length > MAX_BODY) {
    return json({ error: { code: "body_too_large" } }, 413);
  }
  let body;
  try { body = JSON.parse(bodyText); } catch {
    return json({ error: { code: "invalid_json" } }, 400);
  }
  if (!body.model || !Array.isArray(body.messages) || body.messages.length === 0) {
    return json({ error: { code: "invalid_request" } }, 400);
  }
  const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: auth,
      "content-type": "application/json",
      accept: "text/event-stream, application/json",
    },
    body: bodyText,
  });
  const headers = new Headers(upstream.headers);
  headers.set("x-relay-source", "netlify");
  return new Response(upstream.body, { status: upstream.status, headers });
};

export const config = { path: ["/", "/health", "/v1/chat/completions"] };
