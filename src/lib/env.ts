import { z } from "zod";

const optional = z.string().optional().or(z.literal(""));

const baseSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  AUTH_SECRET: optional,
  AUTH_URL: optional,
  TOKEN_ENCRYPTION_KEY: optional,
  CRON_SECRET: optional,
  DATABASE_URL: optional,
  SMTP_HOST: optional,
  SMTP_FROM: optional,
  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_MODEL_STRONG: optional,
  ANTHROPIC_MODEL_FAST: optional,
  ENABLE_DEMO_AUTH: optional,
  ALLOW_AUTH_PREVIEW: optional,
  LLM_DAILY_CAP: optional,
  TRUSTED_PROXY_HEADER: optional,
  SENTRY_DSN: optional,
  CURSOR_APP_ID: optional,
});

export type AppEnv = z.infer<typeof baseSchema>;

function demoMode(env: NodeJS.ProcessEnv): boolean {
  return !env.ANTHROPIC_API_KEY?.trim() && !env.OPENAI_API_KEY?.trim() && !env.GROQ_API_KEY?.trim();
}

export function validateEnv(env: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = baseSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  }
  const production = env.NODE_ENV === "production";
  if (!production || demoMode(env) && env.ENABLE_DEMO_AUTH === "true") {
    return parsed.data;
  }
  if (production) {
    const missing = ["AUTH_SECRET", "TOKEN_ENCRYPTION_KEY", "CRON_SECRET", "DATABASE_URL"].filter(
      (name) => !env[name]?.trim(),
    );
    if (missing.length) {
      throw new Error(`Missing required production environment: ${missing.join(", ")}`);
    }
  }
  return parsed.data;
}
