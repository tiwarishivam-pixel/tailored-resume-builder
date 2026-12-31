const SECRET_KEY = /(secret|token|password|authorization|cookie|dsn|api[_-]?key)/i;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  const next: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    next[key] = SECRET_KEY.test(key) ? "[redacted]" : redact(nested);
  }
  return next;
}

async function sendSentry(payload: Record<string, unknown>): Promise<void> {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\//, "");
    const endpoint = `${url.protocol}//${url.host}/api/${projectId}/store/`;
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${url.username}`,
      },
      body: JSON.stringify({
        message: payload.message,
        level: "error",
        extra: payload,
      }),
    });
  } catch {
    // Logging must not throw if Sentry is unreachable.
  }
}

export function logError(error: unknown, context: Record<string, unknown> = {}): void {
  const payload = {
    level: "error",
    time: new Date().toISOString(),
    message: error instanceof Error ? error.message : String(error),
    context: redact(context),
  };
  console.error(JSON.stringify(payload));
  void sendSentry(payload);
}
