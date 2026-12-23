// Supabase Edge Function relay: POST /functions/v1/chat/v1/chat/completions
// Secrets: ACCESS_TOKEN (optional but recommended)
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "x-relay-source": "supabase" } });

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^(\/functions\/v1)?\/chat/, "") || "/";
  if (req.method === "GET" && (path === "/" || path === "/health")) return json({ ok: true, service: "api" });
  if (req.method !== "POST" || path !== "/v1/chat/completions") return json({ error: { code: "route_not_found" } }, 404);
  const token = Deno.env.get("ACCESS_TOKEN");
  if (token && req.headers.get("x-proxy-token") !== token) return json({ error: { code: "bad_proxy_token" } }, 401);
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: { code: "missing_authorization" } }, 401);
  const body = await req.text();
  if (body.length > 262144) return json({ error: { code: "body_too_large" } }, 413);
  let parsed: any;
  try { parsed = JSON.parse(body); } catch { return json({ error: { code: "bad_json" } }, 400); }
  if (!parsed.model || !Array.isArray(parsed.messages) || !parsed.messages.length)
    return json({ error: { code: "bad_request" } }, 400);
  const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/json", accept: "text/event-stream, application/json" },
    body,
  });
  const headers = new Headers();
  const ct = upstream.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  headers.set("x-relay-source", "supabase");
  return new Response(upstream.body, { status: upstream.status, headers });
});
