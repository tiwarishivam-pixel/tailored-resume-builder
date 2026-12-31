import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CSRF_COOKIE, SESSION_COOKIE } from "@/lib/auth/csrf";

const PUBLIC_PREFIXES = [
  "/signin",
  "/signup",
  "/verify",
  "/reset",
  "/magic",
  "/u/",
  "/api/auth",
  "/api/account/signup",
  "/api/account/login",
  "/api/account/demo",
  "/api/account/magic",
  "/api/account/verify",
  "/api/account/reset",
  "/api/account/oauth",
  "/api/account/passkey/login",
  "/api/account/2fa",
  "/api/public",
  "/api/cron",
  "/_next",
  "/favicon",
];

function isPublic(pathname: string): boolean {
  if (pathname === "/api/account/csrf") return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();
  if (!request.cookies.get(CSRF_COOKIE)?.value) {
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    response.cookies.set(CSRF_COOKIE, token, {
      httpOnly: false,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    });
  }

  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (request.nextUrl.protocol === "https:") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }

  if (isPublic(pathname) || pathname.startsWith("/api/")) {
    return response;
  }
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const published = Boolean(process.env.CURSOR_APP_ID || process.env.VERCEL);
    if (!published) {
      const signin = new URL("/signin", request.url);
      signin.searchParams.set("next", pathname);
      return NextResponse.redirect(signin);
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
