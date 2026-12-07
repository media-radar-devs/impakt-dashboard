// API playground proxy. /api/playground/<path> forwards GET requests to
// ${VARYS_URL}/api/<path> for catalog endpoints only, carrying just the user's own
// x-api-key. It never forwards the session JWT or cookies, and returns the body as
// bytes so JPEG covers survive. The real backend URL is never sent to the client.

import { NextRequest, NextResponse } from "next/server";

import { isAllowedPath } from "../../../dashboard/api/endpoints";
import { SESSION_COOKIE } from "../../../lib/session";
import { SESSION_MAX_AGE, getJwtExp } from "../../../lib/session-cookie";

const VARYS_URL = process.env.VARYS_URL;

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, ctx: RouteContext): Promise<NextResponse> {
  if (!VARYS_URL) {
    return NextResponse.json({ detail: "server_misconfigured" }, { status: 500 });
  }
  // The playground is only for logged-in users; the session is checked but never forwarded.
  // Cheap sanity check only: the dashboard has no JWT secret, so the signature is NOT
  // verified (Varys does that for the user's data). We just reject tokens that can't be
  // decoded or that expired beyond the refresh window (SESSION_MAX_AGE).
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const exp = token ? getJwtExp(token) : null;
  if (exp === null || Date.now() / 1000 - exp > SESSION_MAX_AGE) {
    return NextResponse.json({ detail: "unauthorized" }, { status: 401 });
  }

  const { path } = await ctx.params;
  const subpath = path.join("/");
  if (!isAllowedPath(subpath)) {
    return NextResponse.json({ detail: "not_found" }, { status: 404 });
  }

  const headers: Record<string, string> = {};
  const apiKey = request.headers.get("x-api-key");
  if (apiKey) headers["x-api-key"] = apiKey;

  const started = Date.now();
  let upstream: Response;
  try {
    upstream = await fetch(`${VARYS_URL}/api/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } catch (err: unknown) {
    console.error("[playground] upstream fetch failed:", err);
    return NextResponse.json({ detail: "upstream_unavailable" }, { status: 502 });
  }

  const nullBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
  const body = nullBody ? null : await upstream.arrayBuffer();

  const responseHeaders: Record<string, string> = {
    "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
    "x-elapsed-ms": String(Date.now() - started),
  };
  const retryAfter = upstream.headers.get("retry-after");
  if (retryAfter) responseHeaders["retry-after"] = retryAfter;

  return new NextResponse(body, { status: upstream.status, headers: responseHeaders });
}

// Every other method is rejected explicitly.
const methodNotAllowed = () =>
  NextResponse.json({ detail: "method_not_allowed" }, { status: 405, headers: { allow: "GET" } });
export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
