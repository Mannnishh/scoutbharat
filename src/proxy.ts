import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const path = request.nextUrl.pathname;
  const staticModel = path === "/models/stadium.glb";
  const staticOffline = path.startsWith("/offline/") || path === "/sw.js";
  const policy = [
    "default-src 'self'",
    staticOffline ? "script-src 'self'" : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    staticOffline ? "style-src 'self'" : `style-src 'self' 'nonce-${nonce}'`, "img-src 'self'", "font-src 'self'",
    "connect-src 'self'", "worker-src 'self'", "media-src 'none'", "object-src 'none'",
    "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'",
  ].join("; ");
  const forwarded = new Headers(request.headers);
  if (!staticOffline) forwarded.set("x-nonce", nonce);
  forwarded.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers: forwarded } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", staticModel ? "public, max-age=86400, must-revalidate" : staticOffline ? "public, max-age=0, must-revalidate" : "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  const camera = path === "/capture" ? "self" : "";
  response.headers.set("Permissions-Policy", `camera=(${camera}), microphone=(), geolocation=()`);
  if (process.env.VERCEL === "1") response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
