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
import { GET as boostGet, POST as boostPost } from "../src/app/api/student-boost/route";
import { applyStudentBoost, needsStudentBoost } from "../src/lib/student-boost";
import { emptyProfile } from "../src/lib/schema";
import { saveProfile } from "../src/lib/store";
import { GET as trackGet, POST as trackPost } from "../src/app/api/role-track/route";
import { trackChatPrompt, trackJobRole, trackSampleKey, trackTemplateId } from "../src/lib/role-track";
import { mockRecommendTemplate } from "../src/lib/mock-llm";
import { mockAnalyzeJd } from "../src/lib/mock-llm";
import { templateIds } from "../src/lib/templates/catalog";
import { aggregatorStatus, PUBLIC_BOARDS } from "../src/lib/jobs/boards";
import { searchJobs } from "../src/lib/jobs/search";
import { isBlockedSearchHost } from "../src/lib/jobs/blocked";
import { scoreFit, shortJobTitle, skillMatches } from "../src/lib/fit-score";
import { rankJobs } from "../src/lib/jobs/rank";
import { POST as gapsPost } from "../src/app/api/gaps/route";
import { getPrefs } from "../src/lib/prefs";
import { getProfile as readProfile, getResume } from "../src/lib/store";
import { POST as coachPost } from "../src/app/api/resumes/[id]/coach/route";
import { suggestBullet } from "../src/lib/bullet-coach";
import { conservativeResume } from "../src/lib/pipeline/conservative";
import { detectPaperSize } from "../src/lib/paper";
import { renderResume } from "../src/lib/typst-render";
import { fitOnePage } from "../src/lib/fit";
import { GENERATE_STEPS } from "../src/lib/generate-progress";
import { scanResume } from "../src/lib/recruiter-scan";
import { GET as applicationsGet, POST as applicationsPost } from "../src/app/api/applications/route";
import { callbackStats, followUpDraft } from "../src/lib/follow-up";
import { insertResume } from "../src/lib/store";
import { contrastRatio, THEME_CONTRAST_PAIRS } from "../src/lib/contrast";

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
    expect(previews.gallery).toHaveLength(6);
    expect(previews.gallery.every((item) => item.svg.includes("<svg"))).toBe(true);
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

describe("round 2 student boost", () => {
  it("asks thin profiles and saves only confirmed answers", async () => {
    expect(needsStudentBoost(emptyProfile())).toBe(true);
    expect(needsStudentBoost(SAMPLE_PROFILES.fresher.profile)).toBe(false);
    const skipped = applyStudentBoost(emptyProfile(), {});
    expect(skipped.projects).toHaveLength(0);
    expect(skipped.achievements).toHaveLength(0);

    const { user, cookie } = await sessionFor("boost@example.com");
    await saveProfile(user.id, { ...emptyProfile(), contact: { ...emptyProfile().contact, fullName: "Boost User" } });
    const status = await boostGet(new Request("http://localhost:3000/api/student-boost", { headers: { cookie } }));
    const statusData = await status.json();
    expect(statusData.needed).toBe(true);
    expect(statusData.questions).toHaveLength(4);

    const saved = await boostPost(
      authed("http://localhost:3000/api/student-boost", cookie, {
        answers: { capstone: "Built a campus app used by 80 students.", coursework: "", hackathon: "", leadership: "" },
      }),
    );
    const savedData = await saved.json();
    expect(saved.status).toBe(200);
    expect(savedData.profile.projects[0].bullets[0]).toContain("80 students");
    expect(savedData.profile.achievements).toHaveLength(0);
  });
});

describe("round 2 role track", () => {
  it("returns a sample, template, prompt, and job filter for each track", async () => {
    const { cookie } = await sessionFor("track@example.com");
    for (const track of ["tech", "product", "business", "student"] as const) {
      const saved = await trackPost(authed("http://localhost:3000/api/role-track", cookie, { track }));
      const data = await saved.json();
      expect(saved.status).toBe(200);
      expect(data.sampleKey).toBe(trackSampleKey(track));
      expect(data.templateId).toBe(trackTemplateId(track));
      expect(data.jobRole).toBe(trackJobRole(track));
      expect(data.chatPrompt).toBe(trackChatPrompt(track));
    }
    const current = await trackGet(new Request("http://localhost:3000/api/role-track", { headers: { cookie } }));
    expect((await current.json()).track).toBe("student");
    const recommended = mockRecommendTemplate(
      { ...SAMPLE_PROFILES.marketing.profile, roleTrack: "business" },
      mockAnalyzeJd(SAMPLE_JDS.marketing.text),
      templateIds(),
    );
    expect(recommended.templateId).toBe("business-impact");
  });
});

describe("round 2 job sources", () => {
  it("lists 100 or more public boards and filters India cities", async () => {
    expect(PUBLIC_BOARDS.length).toBeGreaterThanOrEqual(100);
    expect(PUBLIC_BOARDS.some((board) => board.company === "Razorpay")).toBe(true);
    expect(PUBLIC_BOARDS.some((board) => board.company === "Groww")).toBe(true);
    expect(PUBLIC_BOARDS.some((board) => board.company === "CRED")).toBe(true);
    expect(PUBLIC_BOARDS.some((board) => board.company === "Meesho")).toBe(true);
    const mumbai = await searchJobs({ location: "Mumbai" });
    expect(mumbai.jobs.every((job) => `${job.location} ${job.description}`.toLowerCase().includes("mumbai") || job.remote)).toBe(true);
    const remote = await searchJobs({ remote: true });
    expect(remote.jobs.every((job) => job.remote)).toBe(true);
    expect(mumbai.boardCount).toBeGreaterThanOrEqual(100);
    expect(isBlockedSearchHost("https://www.naukri.com/job")).toBe(true);
    expect(isBlockedSearchHost("https://internshala.com/job")).toBe(true);
    expect(isBlockedSearchHost("https://www.linkedin.com/jobs")).toBe(true);
  });

  it("reports when aggregator keys are off", () => {
    const previousAdzuna = process.env.ADZUNA_APP_ID;
    const previousKey = process.env.ADZUNA_APP_KEY;
    const previousJsearch = process.env.JSEARCH_API_KEY;
    delete process.env.ADZUNA_APP_ID;
    delete process.env.ADZUNA_APP_KEY;
    delete process.env.JSEARCH_API_KEY;
    expect(aggregatorStatus()).toEqual({ adzuna: false, jsearch: false });
    if (previousAdzuna === undefined) delete process.env.ADZUNA_APP_ID;
    else process.env.ADZUNA_APP_ID = previousAdzuna;
    if (previousKey === undefined) delete process.env.ADZUNA_APP_KEY;
    else process.env.ADZUNA_APP_KEY = previousKey;
    if (previousJsearch === undefined) delete process.env.JSEARCH_API_KEY;
    else process.env.JSEARCH_API_KEY = previousJsearch;
    const page = readFileSync("src/app/jobs/page.tsx", "utf8");
    expect(page).toContain("Adzuna");
    expect(page).toContain("Remote India");
  });
});

describe("round 2 unified fit score", () => {
  it("matches short skills on word boundaries and majority overlap", () => {
    expect(skillMatches("Go", "Built APIs in Go and SQL.")).toBe(true);
    expect(skillMatches("Go", "Good communication and Google Docs")).toBe(false);
    expect(skillMatches("C", "Wrote C services for billing.")).toBe(true);
    expect(skillMatches("machine learning", "Used machine learning models in production.")).toBe(true);
    expect(skillMatches("machine learning pipelines", "Studied machine notes only.")).toBe(false);
    expect(skillMatches("TypeScript or Java", "Built a TypeScript dashboard.")).toBe(true);
    expect(skillMatches("SQL and relational databases", "Wrote SQL queries for reports.")).toBe(true);
    const scored = scoreFit(SAMPLE_PROFILES.fresher.profile, {
      mustHave: ["TypeScript", "React", "SQL", "Kubernetes"],
      niceToHave: ["Next.js"],
      keywords: ["TypeScript", "React"],
    });
    expect(scored.summary).toBe("3 of 4 must-have skills matched");
    expect(scored.matched).toContain("TypeScript");
    expect(scored.missing).toContain("Kubernetes");
  });

  it("keeps a one-paragraph JD title short and uses the same score for jobs", () => {
    const paragraph =
      "We are hiring a software engineer to build merchant dashboards and payment tools. Must have TypeScript, React, SQL, and Git. You will ship features with the team.";
    const title = mockAnalyzeJd(paragraph).title;
    expect(title.length).toBeLessThan(80);
    expect(title.toLowerCase()).toContain("software engineer");
    expect(shortJobTitle(paragraph).length).toBeLessThan(80);
    const ranked = rankJobs(SAMPLE_PROFILES.fresher.profile, [
      {
        id: "1",
        source: "demo",
        title: "Software Engineer",
        company: "Paylane",
        location: "Mumbai",
        remote: false,
        url: "https://example.com/job",
        description: SAMPLE_JDS.fresher.text,
        salary: "",
        salaryMin: null,
        fresher: true,
        postedAt: "",
      },
    ]);
    expect(ranked[0]?.why).toMatch(/must-have skills matched/);
    expect(ranked[0]?.why).not.toMatch(/Matches backend, engineering, intern/i);
    expect(ranked[0]?.why).toMatch(/TypeScript|React|SQL|Git/);
  });
});

describe("round 2 gap fill", () => {
  it("records real experience or a true gap without inventing a skill", async () => {
    const { user, cookie } = await sessionFor("gaps@example.com");
    await saveProfile(user.id, SAMPLE_PROFILES.fresher.profile);
    const jd =
      "Software engineer role. Must have TypeScript, React, SQL, and Kubernetes. You will ship features with the team and write tests.";
    const empty = await gapsPost(authed("http://localhost:3000/api/gaps", cookie, { skill: "Kubernetes", answer: "", jdText: jd }));
    expect(empty.status).toBe(400);

    const filled = await gapsPost(
      authed("http://localhost:3000/api/gaps", cookie, {
        skill: "Kubernetes",
        answer: "Deployed a class project on a 3-node Kubernetes cluster.",
        jdText: jd,
      }),
    );
    const filledData = await filled.json();
    expect(filled.status).toBe(200);
    expect(filledData.profile.skills.flatMap((group: { items: string[] }) => group.items)).toContain("Kubernetes");
    expect(filledData.report.score).toBeGreaterThan(0);

    const none = await gapsPost(
      authed("http://localhost:3000/api/gaps", cookie, { skill: "Rust", none: true, jdText: jd }),
    );
    const noneData = await none.json();
    expect(none.status).toBe(200);
    expect(noneData.trueGap).toBe(true);
    expect(noneData.resource.url).toMatch(/^https:/);
    expect((await getPrefs(user.id)).trueGaps).toContain("Rust");
    const profile = await readProfile(user.id);
    expect(profile.skills.flatMap((group) => group.items).join(" ").toLowerCase()).not.toContain("rust");
  });
});

describe("round 2 bullet coach", () => {
  it("rejects invented metrics and keeps a rejected bullet unchanged", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = mockAnalyzeJd(SAMPLE_JDS.fresher.text);
    const resume = conservativeResume(profile, analysis);
    const bullet = "Exported weekly CSV reports for the faculty coordinator.";
    const invented = suggestBullet({
      action: "metric",
      bullet,
      sourceText: bullet,
      profile,
      jdText: SAMPLE_JDS.fresher.text,
      resume,
      path: "bullet",
    });
    expect(invented.ok).toBe(false);

    const tight = suggestBullet({
      action: "tighten",
      bullet: "Built a React dashboard used by 12 operations analysts to review failed UPI payments.",
      sourceText: "Built a React dashboard used by 12 operations analysts to review failed UPI payments.",
      profile,
      jdText: SAMPLE_JDS.fresher.text,
      resume,
      path: "bullet",
    });
    expect(tight.ok).toBe(true);

    const { user, cookie } = await sessionFor("coach@example.com");
    await saveProfile(user.id, profile);
    const generated = await generatePost(
      authed("http://localhost:3000/api/generate", cookie, { jdText: SAMPLE_JDS.fresher.text }),
    );
    const generatedData = await generated.json();
    expect(generated.status).toBe(200);
    const stored = await getResume(user.id, generatedData.id);
    const before = JSON.stringify(stored?.tailored);
    const rejected = await coachPost(
      authed(`http://localhost:3000/api/resumes/${generatedData.id}/coach`, cookie, {
        action: "metric",
        bullet: "Exported weekly CSV reports for the faculty coordinator.",
        sourceText: "Exported weekly CSV reports for the faculty coordinator.",
      }),
      { params: Promise.resolve({ id: generatedData.id }) },
    );
    expect(rejected.status).toBe(400);
    const after = await getResume(user.id, generatedData.id);
    expect(JSON.stringify(after?.tailored)).toBe(before);
  });
});

describe("round 2 paper size", () => {
  it("detects Letter for US jobs and renders the chosen size", async () => {
    expect(detectPaperSize("Software engineer, San Francisco, USA")).toBe("letter");
    expect(detectPaperSize("Software engineer, Mumbai, India")).toBe("a4");
    const resume = conservativeResume(SAMPLE_PROFILES.fresher.profile, mockAnalyzeJd(SAMPLE_JDS.fresher.text));
    const letter = await renderResume({
      resume,
      templateId: "classic-navy",
      sectionOrder: ["summary", "education", "experience", "projects", "skills"],
      hiddenSections: [],
      paper: "letter",
    });
    const a4 = await fitOnePage({
      resume,
      templateId: "classic-navy",
      sectionOrder: ["summary", "education", "experience", "projects", "skills"],
      hiddenSections: [],
      paper: "a4",
    });
    expect(letter.pageCount).toBeGreaterThan(0);
    expect(a4.render.pageCount).toBe(1);
    expect(letter.svg).toContain("<svg");
  });
});

describe("round 2 generate progress", () => {
  it("streams the six generate steps in order", async () => {
    expect(GENERATE_STEPS.map((step) => step.label)).toEqual([
      "Reading job",
      "Picking your best projects",
      "Writing",
      "Checking facts",
      "Fitting to one page",
      "Rendering",
    ]);
    const { user, cookie } = await sessionFor("progress@example.com");
    await saveProfile(user.id, SAMPLE_PROFILES.fresher.profile);
    const response = await generatePost(
      new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "text/event-stream",
          origin: "http://localhost:3000",
          host: "localhost:3000",
          cookie,
          "x-csrf-token": "test-csrf",
        },
        body: JSON.stringify({ jdText: SAMPLE_JDS.fresher.text }),
      }),
    );
    expect(response.status).toBe(200);
    const text = await response.text();
    const labels = text
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => JSON.parse(line.slice(5)) as { type: string; label?: string; id?: string })
      .filter((event) => event.type === "progress")
      .map((event) => event.label);
    expect(labels).toEqual(GENERATE_STEPS.map((step) => step.label));
    expect(text).toContain('"type":"done"');
    const page = readFileSync("src/app/new/page.tsx", "utf8");
    expect(page).toContain("Try again");
    expect(page).toContain("Your job description is still here.");
    expect(readFileSync("src/app/start/page.tsx", "utf8")).toContain("streamGenerate");
    expect(readFileSync("src/app/jobs/page.tsx", "utf8")).toContain("streamGenerate");
  });
});

describe("round 2 recruiter scan", () => {
  it("scores a clear top third higher than a vague header", () => {
    const analysis = mockAnalyzeJd(SAMPLE_JDS.fresher.text);
    const strong = conservativeResume(SAMPLE_PROFILES.fresher.profile, analysis);
    strong.summary = "Software engineer for new-grad roles. TypeScript, React, and SQL. Built a dashboard used by 12 analysts.";
    const vague = {
      ...strong,
      summary: "Hard working team player who enjoys learning new things.",
      skills: [],
      experience: strong.experience.map((item) => ({
        ...item,
        bullets: item.bullets.map((bullet) => ({ ...bullet, text: "Helped the team with various tasks." })),
      })),
      projects: strong.projects.map((item) => ({
        ...item,
        bullets: item.bullets.map((bullet) => ({ ...bullet, text: "Worked on a college project." })),
      })),
    };
    const strongScan = scanResume(strong, analysis, ["summary", "skills", "experience", "projects"]);
    const vagueScan = scanResume(vague, analysis, ["summary", "skills", "experience", "projects"]);
    expect(strongScan.score).toBeGreaterThan(vagueScan.score);
    expect(vagueScan.fixes.join(" ")).toMatch(/role|skills|number/i);
    expect(readFileSync("src/app/r/[id]/page.tsx", "utf8")).toContain("Six-second scan");
  });
});

describe("round 2 outcome feedback", () => {
  it("stores outcomes, ranks callbacks, and returns a copy-only follow-up draft", async () => {
    const stats = callbackStats([
      { templateId: "classic", resumeId: "r1", resumeTitle: "Paylane SDE", outcome: "callback" },
      { templateId: "classic", resumeId: "r1", resumeTitle: "Paylane SDE", outcome: "rejected" },
      { templateId: "modern", resumeId: "r2", resumeTitle: "Nimbus backend", outcome: "interview" },
    ]);
    expect(stats.templates[0]?.templateId).toBe("modern");
    expect(stats.versions[0]?.title).toBe("Nimbus backend");
    expect(followUpDraft({ title: "SDE", company: "Paylane", name: "Ananya Sharma" })).toContain("follow up");

    const { user, cookie } = await sessionFor("outcome@example.com");
    await saveProfile(user.id, SAMPLE_PROFILES.fresher.profile);
    await insertResume(user.id, {
      id: "r_outcome1",
      title: "Paylane SDE",
      company: "Paylane",
      jobUrl: "https://example.com/jobs/sde",
      jdText: SAMPLE_JDS.fresher.text,
      result: {
        ok: true,
        usedFallback: false,
        fallbackNotes: [],
        analysis: null,
        evidence: null,
        plan: null,
        resume: conservativeResume(SAMPLE_PROFILES.fresher.profile, mockAnalyzeJd(SAMPLE_JDS.fresher.text)),
        gates: [],
        fabrication: null,
        aiTell: null,
        critic: null,
        matchScore: 70,
        coveredKeywords: [],
        missingKeywords: [],
        sectionOrder: ["summary", "experience"],
        hiddenSections: [],
        templateId: "classic",
        templateReason: "test",
        pageCount: 1,
      },
      coverLetter: "",
    });
    const appliedAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    const saved = await applicationsPost(
      authed("http://localhost:3000/api/applications", cookie, {
        title: "SDE",
        company: "Paylane",
        url: "https://example.com/jobs/sde",
        status: "applied",
        appliedAt,
        resumeId: "r_outcome1",
        outcome: "callback",
      }),
    );
    expect(saved.status).toBe(200);
    const listed = await applicationsGet(
      new Request("http://localhost:3000/api/applications", {
        headers: { cookie, origin: "http://localhost:3000", host: "localhost:3000" },
      }),
    );
    const data = await listed.json();
    expect(data.applications[0].outcome).toBe("callback");
    expect(data.stats.templates[0].templateId).toBe("classic");
    expect(data.stats.versions[0].title).toBe("Paylane SDE");

    await applicationsPost(
      authed("http://localhost:3000/api/applications", cookie, {
        id: data.applications[0].id,
        title: "SDE",
        company: "Paylane",
        url: "https://example.com/jobs/sde",
        status: "applied",
        appliedAt,
        resumeId: "r_outcome1",
        outcome: "no_reply",
      }),
    );
    const again = await applicationsGet(
      new Request("http://localhost:3000/api/applications", {
        headers: { cookie, origin: "http://localhost:3000", host: "localhost:3000" },
      }),
    );
    const later = await again.json();
    expect(later.drafts[0].draft).toContain("Paylane");
    expect(readFileSync("src/app/api/applications/route.ts", "utf8")).not.toContain("sendMail");
    expect(readFileSync("src/app/applications/page.tsx", "utf8")).toContain("Copy draft");
  });
});

describe("round 2 mobile", () => {
  it("focuses mobile nav on chat, jobs, resumes, and tracker", () => {
    const shell = readFileSync("src/components/app-shell.tsx", "utf8");
    expect(shell).toContain('label: "Chat"');
    expect(shell).toContain("MOBILE_LINKS");
    expect(shell).toContain('href: "/history", label: "Resumes"');
    expect(shell).toContain('href: "/applications", label: "Tracker"');
    const tracker = readFileSync("src/app/applications/page.tsx", "utf8");
    expect(tracker).toContain("Move to");
    expect(tracker).toContain("md:hidden");
    const preview = readFileSync("src/app/r/[id]/page.tsx", "utf8");
    expect(preview).toContain("Zoom in");
    expect(preview).toContain("onTouchMove");
    expect(readFileSync("src/app/globals.css", "utf8")).toContain("min-height: 44px");
  });
});

describe("round 2 empty states and accessibility", () => {
  it("adds empty or hint copy, labels, focus styles, and contrast", () => {
    const pages = [
      "src/app/home/page.tsx",
      "src/app/jobs/page.tsx",
      "src/app/history/page.tsx",
      "src/app/applications/page.tsx",
      "src/app/interview/page.tsx",
      "src/app/alerts/page.tsx",
      "src/app/versions/page.tsx",
      "src/app/ats/page.tsx",
      "src/app/templates/page.tsx",
      "src/app/new/page.tsx",
      "src/app/start/page.tsx",
      "src/app/profile/page.tsx",
      "src/app/sources/page.tsx",
      "src/app/review/page.tsx",
      "src/app/settings/page.tsx",
      "src/components/chat-app.tsx",
      "src/app/page.tsx",
      "src/app/try/page.tsx",
    ];
    for (const file of pages) {
      const text = readFileSync(file, "utf8");
      expect(text, file).toMatch(/EmptyState|FirstRunHint|No |Paste |Upload |Try it free|FAQ|skeleton|PageSkeleton/);
      expect(text, file).not.toMatch(/[—–]/);
    }
    expect(readFileSync("src/app/signin/page.tsx", "utf8")).toContain("Email");
    expect(readFileSync("src/app/jobs/page.tsx", "utf8")).toContain('aria-label="Role"');
    expect(readFileSync("src/components/app-shell.tsx", "utf8")).toContain("Skip to content");
    expect(readFileSync("src/app/globals.css", "utf8")).toContain(":focus-visible");
    for (const pair of THEME_CONTRAST_PAIRS) {
      expect(contrastRatio(pair.fg, pair.bg), pair.name).toBeGreaterThanOrEqual(4.5);
    }
  });
});
