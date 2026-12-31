import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { checkAtsText } from "../src/lib/ats-check";
import { passwordIssues, hashPassword, verifyPassword } from "../src/lib/auth/password";
import { isBreachedPassword } from "../src/lib/auth/hibp";
import { hashToken, randomToken } from "../src/lib/auth/tokens";
import { consumeToken, issueToken } from "../src/lib/auth/verify-tokens";
import { buildFitReport } from "../src/lib/fit-gaps";
import { buildInterviewPack, mockInterviewReply } from "../src/lib/interview";
import { writeLetter } from "../src/lib/letters";
import { SAMPLE_PROFILES } from "../src/lib/samples";
import { diffLines, outcomeStats, resumePlainText, savedVersionPerJob } from "../src/lib/versions";
import { APPLICATION_STATUSES } from "../src/lib/applications";
import { assertCsrf } from "../src/lib/auth/csrf";
import { filterProfile } from "../src/lib/public-profile";
import { mockAnalyzeJd } from "../src/lib/mock-llm";

const profile = SAMPLE_PROFILES.fresher.profile;
const jd = `Software Engineer, New Grad — Paylane, Mumbai
Must have:
- TypeScript
- React
- SQL
- Kubernetes
Nice to have:
- Next.js`;

describe("auth helpers", () => {
  it("hashes passwords with argon2id and rejects short passwords", async () => {
    const hash = await hashPassword("CorrectHorse1");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "CorrectHorse1")).toBe(true);
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
    expect(passwordIssues("short").length).toBeGreaterThan(0);
  });

  it("checks breached passwords with the HIBP Pwned Passwords k-anonymity range API", async () => {
    const fetchImpl = vi.fn(async () => new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:12\n")) as unknown as typeof fetch;
    // SHA1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8, so suffix starts after 5BAA6
    const passwordFetch = vi.fn(async (url: string) => {
      expect(String(url)).toBe("https://api.pwnedpasswords.com/range/5BAA6");
      return new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:99\n");
    }) as unknown as typeof fetch;
    expect(await isBreachedPassword("password", passwordFetch)).toBe(true);
    expect(fetchImpl).toBeDefined();
  });

  it("stores single-use hashed tokens", async () => {
    const token = await issueToken("pat@example.com", "reset", 60_000);
    expect(hashToken(token)).not.toBe(token);
    expect(await consumeToken("pat@example.com", "reset", token)).toBe(true);
    expect(await consumeToken("pat@example.com", "reset", token)).toBe(false);
    expect(randomToken()).not.toBe(randomToken());
  });
});

describe("fit and gaps", () => {
  it("scores fit and maps missing skills to real projects or a true gap", async () => {
    const report = await buildFitReport(profile, jd);
    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThanOrEqual(100);
    const kubernetes = report.items.find((item) => item.keyword.toLowerCase().includes("kubernetes"));
    expect(kubernetes?.status).toBe("gap");
    const typescript = report.items.find((item) => item.keyword.toLowerCase().includes("typescript"));
    expect(typescript?.status).toBe("mapped");
    expect(typescript?.evidence.length).toBeGreaterThan(0);
  });
});

describe("letters", () => {
  it("writes a cover letter and recruiter note without em dashes", async () => {
    const analysis = mockAnalyzeJd(jd);
    const cover = await writeLetter("cover", profile, analysis);
    const recruiter = await writeLetter("recruiter", profile, analysis);
    expect(cover).not.toMatch(/[—–]/);
    expect(recruiter).not.toMatch(/[—–]/);
    expect(cover.toLowerCase()).toContain("paylane");
  });
});

describe("interview prep", () => {
  it("builds STAR answers from profile projects and gives mock feedback", () => {
    const questions = buildInterviewPack(profile, mockAnalyzeJd(jd));
    expect(questions.length).toBeGreaterThan(2);
    expect(questions[0]?.star.action).toBeTruthy();
    const sqlQuestion = buildInterviewPack(profile, mockAnalyzeJd("Software Engineer. Must have TypeScript, React, and SQL.")).find(
      (item) => item.prompt.toLowerCase().includes("sql"),
    );
    expect(sqlQuestion).toBeTruthy();
    expect(sqlQuestion?.star.action.toLowerCase()).toMatch(/sql|campus|nimbus|query/);
    expect(sqlQuestion?.star.action.toLowerCase()).not.toContain("gap");
    const reply = mockInterviewReply({
      question: questions[0]!.prompt,
      answer: "I built CampusKart with Next.js and PostgreSQL for students on campus.",
      profile,
    });
    expect(reply.feedback.length).toBeGreaterThan(10);
  });
});

describe("versions and ATS", () => {
  it("diffs two resume texts and ranks outcomes", () => {
    const diff = diffLines("Built a dashboard\nWrote SQL", "Built a dashboard\nShipped search");
    expect(diff.some((line) => line.kind === "remove")).toBe(true);
    expect(diff.some((line) => line.kind === "add")).toBe(true);
    expect(resumePlainText({ summary: "Hello", contact: { fullName: "Ananya" } })).toContain("Ananya");
    const stats = outcomeStats([
      { templateId: "classic", outcome: "callback" },
      { templateId: "classic", outcome: "no_callback" },
      { templateId: "modern", outcome: "callback" },
    ]);
    expect(stats[0]?.templateId).toBe("modern");
    const saved = savedVersionPerJob([
      { id: "a", jobKey: "https://jobs.example/a", company: "Paylane", title: "SDE", createdAt: "2026-01-01" },
      { id: "b", jobKey: "", company: "Paylane", title: "SDE", createdAt: "2026-02-01" },
      { id: "c", jobKey: "nimbus|frontend", company: "Nimbus", title: "Frontend", createdAt: "2026-01-15" },
    ]);
    expect(saved.map((item) => item.id).sort()).toEqual(["b", "c"]);
  });

  it("parses ATS fields and lists fixes", () => {
    const result = checkAtsText("Jane Doe\njane@example.com\nExperience\nEducation\nSkills\nPython");
    expect(result.fields.find((field) => field.name === "Email")?.found).toBe(true);
    expect(result.score).toBeGreaterThan(40);
    const weak = checkAtsText("Designed resume");
    expect(weak.fixes.length).toBeGreaterThan(0);
  });
});

describe("public profile privacy", () => {
  it("hides email and phone unless those fields are public", () => {
    const hidden = filterProfile(profile, { email: false, phone: false, summary: true, experience: true, projects: true, education: true, skills: true });
    expect(hidden.contact?.email).toBe("");
    const shown = filterProfile(profile, { email: true, phone: true, summary: true, experience: true, projects: true, education: true, skills: true });
    expect(shown.contact?.email).toBe(profile.contact.email);
  });
});

describe("tracker and request security", () => {
  it("keeps the five application columns", () => {
    expect(APPLICATION_STATUSES).toEqual(["saved", "applied", "interview", "offer", "rejected"]);
  });

  it("rejects a mutating request without a matching CSRF token", () => {
    const blocked = assertCsrf(
      new Request("http://localhost:3000/api/jobs", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
      }),
    );
    expect(blocked?.status).toBe(403);
  });
});

describe("browser extension", () => {
  it("never submits application forms", () => {
    const content = readFileSync("extension/content.js", "utf8");
    const popup = readFileSync("extension/popup.js", "utf8");
    const manifest = JSON.parse(readFileSync("extension/manifest.json", "utf8")) as { manifest_version: number };
    expect(manifest.manifest_version).toBe(3);
    expect(content).not.toMatch(/\.submit\(|click\(\)|requestSubmit/);
    expect(popup).not.toMatch(/\.submit\(|requestSubmit/);
    expect(JSON.stringify(manifest)).toContain("greenhouse");
    expect(JSON.stringify(manifest)).toContain("lever.co");
    expect(JSON.stringify(manifest)).toContain("ashbyhq");
    expect(JSON.stringify(manifest)).toContain("workday");
  });
});
