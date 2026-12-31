import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { extractText } from "unpdf";
import { isBarePath, isPublicPath } from "../src/lib/public-paths";
import { loadLandingPreviews } from "../src/lib/landing-preview";
import { POST as tryPost } from "../src/app/api/try/route";
import { GET as tryPdf } from "../src/app/api/try/[token]/pdf/route";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "../src/lib/samples";
import { watermarkPdf } from "../src/lib/try-sandbox";
import { POST as demoPost } from "../src/app/api/account/demo/route";
import { getGenerationProfile, listFacts } from "../src/lib/ingest/store";
import { getProfile } from "../src/lib/store";
import { POST as generatePost } from "../src/app/api/generate/route";
import { POST as startPost } from "../src/app/api/start/route";
import { POST as privacyPost } from "../src/app/api/privacy/route";
import { createUser } from "../src/lib/auth/users";
import { createSession } from "../src/lib/auth/session";
import { getConnector, saveConnector } from "../src/lib/ingest/store";

describe("round 2 landing", () => {
  it("keeps the marketing page public without opening the signed-in app", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/try")).toBe(true);
    expect(isPublicPath("/home")).toBe(false);
    expect(isPublicPath("/jobs")).toBe(false);
    expect(isPublicPath("/signin")).toBe(true);
    expect(isBarePath("/")).toBe(true);
    expect(isBarePath("/home")).toBe(false);
  });

  it("ships landing copy and moves the dashboard to /home", () => {
    const landing = readFileSync("src/app/page.tsx", "utf8");
    const home = readFileSync("src/app/home/page.tsx", "utf8");
    expect(landing).toContain("How it works");
    expect(landing).toContain("Trust and privacy");
    expect(landing).toContain("FAQ");
    expect(landing).toContain("Create a free account");
    expect(landing).toContain("Try it free");
    expect(landing).toContain("loadLandingPreviews");
    expect(home).toContain("Find a role, then tailor one page.");
    expect(landing).not.toMatch(/[—–]/);
  });

  it("renders real before and after resume previews", async () => {
    const previews = await loadLandingPreviews();
    expect(previews.beforeSvg).toContain("<svg");
    expect(previews.afterSvg).toContain("<svg");
    expect(previews.afterTitle.length).toBeGreaterThan(3);
    expect(previews.afterTitle.length).toBeLessThan(80);
  });
});

const originalEnv = { ...process.env };

afterEach(() => {
  for (const name of ["LLM_IP_LIMIT", "LLM_USER_LIMIT", "LLM_DAILY_CAP"]) {
    if (originalEnv[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnv[name];
  }
});

function sampleResumeText() {
  const profile = SAMPLE_PROFILES.fresher.profile;
  return [
    profile.contact.fullName,
    profile.contact.email,
    profile.summary,
    ...profile.experience.flatMap((item) => [item.title, item.company, ...item.bullets]),
    ...profile.projects.flatMap((item) => [item.name, ...item.bullets]),
  ].join("\n");
}

function tryRequest(body: unknown, ip: string) {
  return new Request("http://localhost:3000/api/try", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      cookie: "onesheet_csrf=test-csrf",
      "x-csrf-token": "test-csrf",
      "x-vercel-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("round 2 try sandbox", () => {
  it("returns a watermarked preview without an account", async () => {
    const response = await tryPost(
      tryRequest({ resumeText: sampleResumeText(), jdText: SAMPLE_JDS.fresher.text }, "203.0.113.10"),
    );
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(data.svg).toContain("<svg");
    expect(data.limitedDownload).toBe(true);
    const pdfResponse = await tryPdf(new Request(`http://localhost:3000${data.downloadPath}`), {
      params: Promise.resolve({ token: data.token }),
    });
    expect(pdfResponse.status).toBe(200);
    const bytes = Buffer.from(await pdfResponse.arrayBuffer());
    expect(bytes.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    const again = await tryPdf(new Request(`http://localhost:3000${data.downloadPath}`), {
      params: Promise.resolve({ token: data.token }),
    });
    expect(again.status).toBe(403);
  });

  it("rejects a private job URL and rate-limits by IP", async () => {
    const blocked = await tryPost(
      tryRequest({ resumeText: sampleResumeText(), jobUrl: "http://127.0.0.1/secret" }, "203.0.113.11"),
    );
    expect(blocked.status).toBe(400);

    process.env.LLM_IP_LIMIT = "1";
    process.env.LLM_USER_LIMIT = "5";
    process.env.LLM_DAILY_CAP = "5";
    const first = await tryPost(
      tryRequest({ resumeText: sampleResumeText(), jdText: SAMPLE_JDS.fresher.text }, "203.0.113.12"),
    );
    expect(first.status).toBe(200);
    const second = await tryPost(
      tryRequest({ resumeText: sampleResumeText(), jdText: SAMPLE_JDS.fresher.text }, "203.0.113.12"),
    );
    expect(second.status).toBe(429);
  });

  it("stamps a preview watermark onto the PDF", async () => {
    const blank = await PDFDocument.create();
    blank.addPage();
    const marked = await watermarkPdf(Buffer.from(await blank.save()));
    const extracted = await extractText(new Uint8Array(marked), { mergePages: true });
    const text = Array.isArray(extracted.text) ? extracted.text.join("\n") : String(extracted.text ?? "");
    expect(text).toContain("OneSheet preview");
  });
});

describe("round 2 demo seed", () => {
  it("gives a fresh demo login a verified sample profile that can generate", async () => {
    const login = await demoPost(
      new Request("http://localhost:3000/api/account/demo", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          host: "localhost:3000",
          cookie: "onesheet_csrf=test-csrf",
          "x-csrf-token": "test-csrf",
        },
        body: "{}",
      }),
    );
    expect(login.status).toBe(200);
    const profile = await getProfile("user:dev");
    expect(profile.contact.fullName).toBe("Ananya Sharma");
    expect(profile.experience.length + profile.projects.length).toBeGreaterThan(1);
    const facts = await listFacts("user:dev");
    expect(facts.some((fact) => fact.status === "verified")).toBe(true);
    const generation = await getGenerationProfile("user:dev");
    expect(generation.contact.fullName).toBe("Ananya Sharma");

    const cookie = login.headers.get("set-cookie") ?? "";
    const session = cookie.match(/onesheet_session=([^;]+)/)?.[1] ?? "";
    const generated = await generatePost(
      new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          host: "localhost:3000",
          cookie: `onesheet_session=${session}; onesheet_csrf=test-csrf`,
          "x-csrf-token": "test-csrf",
        },
        body: JSON.stringify({ jdText: SAMPLE_JDS.fresher.text }),
      }),
    );
    expect(generated.status).toBe(200);
  });
});

async function sessionFor(email: string) {
  const user = await createUser({ name: "Start User", email, emailVerified: true });
  const session = await createSession({
    user,
    request: new Request("http://localhost:3000/api/account/login"),
    twoFactorOk: true,
  });
  return { user, cookie: `onesheet_session=${encodeURIComponent(session.token)}; onesheet_csrf=test-csrf` };
}

function authed(url: string, cookie: string, body: unknown) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      cookie,
      "x-csrf-token": "test-csrf",
    },
    body: JSON.stringify(body),
  });
}

describe("round 2 quick start", () => {
  it("extracts facts, confirms them, and disconnects a connector", async () => {
    const { user, cookie } = await sessionFor("start-quick@example.com");
    const extracted = await startPost(authed("http://localhost:3000/api/start", cookie, { resumeText: sampleResumeText() }));
    const extractedData = await extracted.json();
    expect(extracted.status).toBe(200);
    expect(extractedData.profile.contact.fullName).toBe("Ananya Sharma");

    const confirmed = await startPost(
      authed("http://localhost:3000/api/start", cookie, { action: "confirm", profile: extractedData.profile }),
    );
    const confirmedData = await confirmed.json();
    expect(confirmed.status, JSON.stringify(confirmedData)).toBe(200);
    const facts = await listFacts(user.id);
    expect(facts.some((fact) => fact.status === "verified")).toBe(true);

    await saveConnector(user.id, "github", { status: "connected", token: "demo-token" });
    const disconnected = await privacyPost(
      authed("http://localhost:3000/api/privacy", cookie, { action: "disconnect", connector: "github" }),
    );
    expect(disconnected.status).toBe(200);
    expect(await getConnector(user.id, "github")).toBeNull();

    const startPage = readFileSync("src/app/start/page.tsx", "utf8");
    const sources = readFileSync("src/app/sources/page.tsx", "utf8");
    expect(startPage).toContain("Check these facts");
    expect(startPage).toContain("Import more");
    expect(sources).toContain("Read-only");
    expect(sources).toContain("Disconnect");
  });
});
