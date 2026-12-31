import { privateJson } from "@/lib/auth";
import { safeEqual } from "@/lib/auth/tokens";
import { runJobAlerts } from "@/lib/alerts";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (process.env.NODE_ENV === "production" && !secret) {
    return privateJson({ error: "CRON_SECRET is not set." }, 401);
  }
  if (secret && !safeEqual(token, secret)) {
    return privateJson({ error: "Unauthorized." }, 401);
  }
  return privateJson(await runJobAlerts());
}

export async function POST(request: Request) {
  return GET(request);
}
