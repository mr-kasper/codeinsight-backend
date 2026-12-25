import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function proxy(request: NextRequest) {
  const backend = (process.env.BACKEND_URL || "http://127.0.0.1:8080/codeinsight-ai").replace(/\/$/, "");
  const incoming = new URL(request.url);
  const apiPath = incoming.pathname.replace(/^\/api/, "");
  const headers = new Headers();
  for (const name of ["accept", "content-type", "cookie", "authorization"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("X-Frontend-Origin", process.env.PUBLIC_APP_URL || incoming.origin);

  try {
    const upstream = await fetch(`${backend}/api${apiPath}${incoming.search}`, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
      redirect: "manual",
      cache: "no-store",
    });
    const responseHeaders = new Headers();
    for (const name of ["content-type", "content-disposition", "cache-control", "etag", "last-modified", "location"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    const cookieHeaders = (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.()
      ?? (upstream.headers.get("set-cookie") ? [upstream.headers.get("set-cookie")!] : []);
    for (const cookie of cookieHeaders) {
      const browserCookie = /;\s*Path=[^;]*/i.test(cookie)
        ? cookie.replace(/;\s*Path=[^;]*/i, "; Path=/")
        : `${cookie}; Path=/`;
      responseHeaders.append("set-cookie", browserCookie);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json({ error: "Le backend est indisponible. Vérifiez BACKEND_URL et WildFly." }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
