import { cookieSecure, readCookie } from "./request";
import { randomToken, safeEqual } from "./tokens";

export const CSRF_COOKIE = "onesheet_csrf";
export const SESSION_COOKIE = "onesheet_session";

export function newCsrfToken(): string {
  return randomToken(24);
}

export function csrfCookieHeader(token: string, request: Request): string {
  const secure = cookieSecure(request) ? "; Secure" : "";
  return `${CSRF_COOKIE}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secure}`;
}

export function sessionCookieHeader(token: string, request: Request, maxAgeSec: number): string {
  const secure = cookieSecure(request) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

export function clearSessionCookieHeader(request: Request): string {
  const secure = cookieSecure(request) ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function assertCsrf(request: Request): Response | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return null;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return Response.json({ error: "Cross-site request blocked." }, { status: 403 });
      }
    } catch {
      return Response.json({ error: "Cross-site request blocked." }, { status: 403 });
    }
  }
  const cookie = readCookie(request, CSRF_COOKIE);
  const header = request.headers.get("x-csrf-token") ?? "";
  if (!cookie || !header || !safeEqual(cookie, header)) {
    return Response.json({ error: "Missing or invalid CSRF token." }, { status: 403 });
  }
  return null;
}
