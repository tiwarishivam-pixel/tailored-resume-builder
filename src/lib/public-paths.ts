const PUBLIC_EXACT = new Set(["/", "/try"]);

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
  "/api/try",
  "/api/cron",
  "/_next",
  "/favicon",
];

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  if (pathname === "/api/account/csrf") return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

export function isBarePath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/try") return true;
  if (pathname.startsWith("/u/")) return true;
  return ["/signin", "/signup", "/verify", "/reset", "/magic"].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}
