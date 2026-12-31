import { privateJson } from "../auth";
import { assertCsrf, sessionCookieHeader } from "./csrf";
import { SESSION_MAX_AGE_SEC } from "./session";

export function guardPost(request: Request): Response | null {
  return assertCsrf(request);
}

export function withSession(data: unknown, token: string, request: Request, status = 200): Response {
  const response = privateJson(data, status);
  response.headers.append("set-cookie", sessionCookieHeader(token, request, SESSION_MAX_AGE_SEC));
  return response;
}

export function appUrl(request: Request, path: string): string {
  return new URL(path, request.url).toString();
}
