// Cloudflare Worker: single-upstream API reverse proxy
// Required variable: UPSTREAM_BASE, e.g. https://api.openai.com
// Optional secret:   ACCESS_TOKEN. If set, callers must send x-proxy-token.
// The caller's Authorization header is passed through unchanged.

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "x-proxy-token",
]);

function corsHeaders(request) {
  return {
    "access-control-allow-origin": request.headers.get("origin") || "*",
    "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "access-control-allow-headers":
      request.headers.get("access-control-request-headers") ||
      "authorization, content-type, x-proxy-token",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({ ok: true, service: "api" });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (env.ACCESS_TOKEN) {
      if (request.headers.get("x-proxy-token") !== env.ACCESS_TOKEN) {
        return Response.json(
          { error: "unauthorized" },
          { status: 401, headers: corsHeaders(request) },
        );
      }
    }

    if (!env.UPSTREAM_BASE) {
      return Response.json(
        { error: "UPSTREAM_BASE is not configured" },
        { status: 500, headers: corsHeaders(request) },
      );
    }

    const upstream = new URL(env.UPSTREAM_BASE);
    upstream.pathname = `${upstream.pathname.replace(/\/$/, "")}${url.pathname}`;
    upstream.search = url.search;

    const headers = new Headers();
    for (const [name, value] of request.headers) {
      if (!HOP_BY_HOP.has(name.toLowerCase())) headers.set(name, value);
    }

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
      init.duplex = "half";
    }

    const response = await fetch(upstream, init);
    const responseHeaders = new Headers(response.headers);
    for (const [name, value] of Object.entries(corsHeaders(request))) {
      responseHeaders.set(name, value);
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  },
};
