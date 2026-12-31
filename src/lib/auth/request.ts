export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

export function clientAgent(request: Request): string {
  return request.headers.get("user-agent")?.slice(0, 240) || "unknown";
}

export function requestOrigin(request: Request): string {
  return new URL(request.url).origin;
}

export function cookieSecure(request: Request): boolean {
  const url = new URL(request.url);
  return url.protocol === "https:" || process.env.NODE_ENV === "production";
}

export function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function deviceLabel(userAgent: string): string {
  if (/edg/i.test(userAgent)) return "Edge";
  if (/chrome/i.test(userAgent)) return "Chrome";
  if (/firefox/i.test(userAgent)) return "Firefox";
  if (/safari/i.test(userAgent)) return "Safari";
  return "Browser";
}
