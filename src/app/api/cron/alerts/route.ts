import { privateJson } from "@/lib/auth";
import { runJobAlerts } from "@/lib/alerts";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = request.headers.get("authorization") ?? "";
  if (secret && header !== `Bearer ${secret}`) {
    return privateJson({ error: "Unauthorized." }, 401);
  }
  if (!secret && process.env.NODE_ENV === "production" && process.env.VERCEL) {
    return privateJson({ error: "CRON_SECRET is not set." }, 401);
  }
  return privateJson(await runJobAlerts());
}

export async function POST(request: Request) {
  return GET(request);
}
