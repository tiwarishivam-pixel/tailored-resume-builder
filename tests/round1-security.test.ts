import { afterEach, describe, expect, it } from "vitest";
import { POST as magicPost } from "../src/app/api/account/magic/route";
import { POST as resetPost } from "../src/app/api/account/reset/route";
import { POST as applicationsPost } from "../src/app/api/applications/route";
import { GET as demoGet, POST as demoPost } from "../src/app/api/account/demo/route";
import { POST as oauthPost } from "../src/app/api/account/oauth/route";
import { createSession } from "../src/lib/auth/session";
import { createUser } from "../src/lib/auth/users";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env.NODE_ENV = originalEnv.NODE_ENV;
  process.env.ALLOW_AUTH_PREVIEW = originalEnv.ALLOW_AUTH_PREVIEW;
  process.env.SMTP_HOST = originalEnv.SMTP_HOST;
  process.env.SMTP_FROM = originalEnv.SMTP_FROM;
  process.env.ENABLE_DEMO_AUTH = originalEnv.ENABLE_DEMO_AUTH;
});

function csrfRequest(url: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      cookie: "onesheet_csrf=test-csrf",
      "x-csrf-token": "test-csrf",
    },
    body: JSON.stringify(body),
  });
}

describe("magic link and reset previews", () => {
  it("returns the same response for missing and existing emails when preview is off", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.ALLOW_AUTH_PREVIEW;
    delete process.env.SMTP_HOST;
    await createUser({ name: "Pat", email: "pat-preview@example.com", emailVerified: true });

    const missing = await magicPost(csrfRequest("http://localhost:3000/api/account/magic", { email: "nobody-preview@example.com" }));
    const existing = await magicPost(csrfRequest("http://localhost:3000/api/account/magic", { email: "pat-preview@example.com" }));
    expect(missing.status).toBe(200);
    expect(existing.status).toBe(200);
    expect(await missing.json()).toEqual({ ok: true });
    expect(await existing.json()).toEqual({ ok: true });

    const resetMissing = await resetPost(csrfRequest("http://localhost:3000/api/account/reset", { email: "nobody-preview@example.com" }));
    const resetExisting = await resetPost(csrfRequest("http://localhost:3000/api/account/reset", { email: "pat-preview@example.com" }));
    expect(await resetMissing.json()).toEqual({ ok: true });
    expect(await resetExisting.json()).toEqual({ ok: true });
  });

  it("includes a preview only outside production when ALLOW_AUTH_PREVIEW is true", async () => {
    process.env.NODE_ENV = "test";
    process.env.ALLOW_AUTH_PREVIEW = "true";
    delete process.env.SMTP_HOST;
    await createUser({ name: "Kim", email: "kim-preview@example.com", emailVerified: true });
    const response = await magicPost(csrfRequest("http://localhost:3000/api/account/magic", { email: "kim-preview@example.com" }));
    const payload = await response.json();
    expect(payload.ok).toBe(true);
    expect(String(payload.preview)).toContain("/magic?email=");
  });

  it("fails closed in production when SMTP is unset and never returns a link", async () => {
    process.env.NODE_ENV = "production";
    process.env.ALLOW_AUTH_PREVIEW = "true";
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_FROM;
    await createUser({ name: "Lee", email: "lee-preview@example.com", emailVerified: true });
    const response = await magicPost(csrfRequest("http://localhost:3000/api/account/magic", { email: "lee-preview@example.com" }));
    expect(response.status).toBe(503);
    const payload = await response.json();
    expect(payload.preview).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain("token=");
  });
});

describe("bearer authorization", () => {
  it("returns 401 for an invalid bearer even when a session cookie is present", async () => {
    const user = await createUser({ name: "Bearer", email: "bearer-fallback@example.com", emailVerified: true });
    const request = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    const session = await createSession({ user, request, twoFactorOk: true });
    const response = await applicationsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer invalid-token",
          cookie: `onesheet_session=${encodeURIComponent(session.token)}; onesheet_csrf=test-csrf`,
          origin: "http://localhost:3000",
          host: "localhost:3000",
          "x-csrf-token": "test-csrf",
        },
        body: JSON.stringify({ title: "Should not save" }),
      }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Invalid authorization token." });
  });

  it("still requires CSRF when Authorization is absent", async () => {
    const response = await applicationsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
        body: JSON.stringify({ title: "No csrf" }),
      }),
    );
    expect(response.status).toBe(403);
  });
});

describe("demo auth gate", () => {
  it("stays available outside production by default", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.ENABLE_DEMO_AUTH;
    const status = await demoGet();
    expect(await status.json()).toEqual({ enabled: true });
    const response = await demoPost(csrfRequest("http://localhost:3000/api/account/demo", {}));
    expect(response.status).toBe(200);
  });

  it("returns 404 in production unless ENABLE_DEMO_AUTH is true", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.ENABLE_DEMO_AUTH;
    const demo = await demoPost(csrfRequest("http://localhost:3000/api/account/demo", {}));
    expect(demo.status).toBe(404);
    const oauth = await oauthPost(
      csrfRequest("http://localhost:3000/api/account/oauth", { provider: "github", action: "demo" }),
    );
    expect(oauth.status).toBe(404);
  });
});
