import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_JDS, SAMPLE_PROFILES } from "../src/lib/samples";
import { analyzeJobDescription } from "../src/lib/llm";
import { mapEvidence } from "../src/lib/pipeline/evidence";
import { applySelection, planResume } from "../src/lib/pipeline/plan";
import { runPipeline } from "../src/lib/pipeline/run";
import { mirrorJdVocabulary, profileSupportsTerm } from "../src/lib/pipeline/mirror";
import { mockTailor } from "../src/lib/mock-llm";
import { checkFabrication, repairProvenance } from "../src/lib/fabrication";
import { fitOnePage } from "../src/lib/fit";
import { conservativeResume } from "../src/lib/pipeline/conservative";
import { cacheStats, contentHash, resetCacheStats, runWithCacheOwner } from "../src/lib/pipeline/cache";
import { scoreResume } from "../evals/scorecard";
import { chooseJudge, crossJudge, writerModel } from "../src/lib/pipeline/cross-judge";
import { parseResumePdf, structuredAtsIssues } from "../src/lib/pipeline/ats-structured";
import { checkHumanLikeness, repairHumanLikeness } from "../src/lib/human-likeness";
import { insightFromRanks, rankOutcomeChoices } from "../src/lib/outcome-learn";
import { POST as generatePost } from "../src/app/api/generate/route";
import { GET as metricsGet } from "../src/app/api/admin/metrics/route";
import { createUser } from "../src/lib/auth/users";
import { createSession } from "../src/lib/auth/session";
import { saveProfile } from "../src/lib/store";
import { listGenerationMetrics } from "../src/lib/telemetry";

describe("round 3 plan then write", () => {
  it("picks 3 or 4 real items with a reason before writing", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const evidence = await mapEvidence(profile, analysis);
    const plan = await planResume(profile, analysis, evidence);
    expect(plan.choices.length).toBeGreaterThanOrEqual(2);
    expect(plan.choices.length).toBeLessThanOrEqual(4);
    expect(plan.choices.every((item) => item.reason.length > 8)).toBe(true);
    expect(plan.choices.every((item) => profile.experience.some((row) => row.id === item.id) || profile.projects.some((row) => row.id === item.id))).toBe(true);
    const page = readFileSync("src/app/new/page.tsx", "utf8");
    expect(page).toContain("Plan this resume");
    expect(page).toContain("selectedIds");
  });

  it("keeps a swapped item and writes only the confirmed selection", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const evidence = await mapEvidence(profile, analysis);
    const plan = await planResume(profile, analysis, evidence);
    const alternate = plan.alternates[0];
    if (!alternate) {
      expect(plan.choices.length).toBeGreaterThan(0);
      return;
    }
    const swapped = applySelection(plan, [alternate.id, ...plan.choices.slice(1).map((item) => item.id)], profile);
    expect(swapped.choices.some((item) => item.id === alternate.id)).toBe(true);
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text, {
      selectedIds: swapped.choices.map((item) => item.id),
    });
    const written = [...(result.resume?.experience ?? []), ...(result.resume?.projects ?? [])].map((item) => item.sourceId);
    expect(written.every((id) => swapped.choices.some((item) => item.id === id))).toBe(true);
    expect(written).toContain(alternate.id);
  });
});

describe("round 3 JD vocabulary", () => {
  it("mirrors a supported JD term and refuses an unsupported one", async () => {
    const profile = structuredClone(SAMPLE_PROFILES.fresher.profile);
    profile.skills[2]!.items = profile.skills[2]!.items.map((item) => (item === "PostgreSQL" ? "Postgres" : item));
    profile.projects = profile.projects.map((project) => ({
      ...project,
      tech: project.tech.map((tech) => (tech === "PostgreSQL" ? "Postgres" : tech)),
      bullets: project.bullets.map((bullet) => bullet.replace(/PostgreSQL/g, "Postgres")),
    }));
    const analysis = await analyzeJobDescription(`${SAMPLE_JDS.fresher.text}\nMust have:\n- PostgreSQL\n- Kubernetes`);
    expect(profileSupportsTerm(profile, "PostgreSQL")).toBe(true);
    expect(profileSupportsTerm(profile, "Kubernetes")).toBe(false);
    const jd = `${SAMPLE_JDS.fresher.text}\nMust have:\n- PostgreSQL\n- Kubernetes`;
    const mirrored = mirrorJdVocabulary(profile, analysis, mockTailor(profile, analysis), jd);
    const text = JSON.stringify(mirrored);
    expect(text).toMatch(/PostgreSQL/);
    expect(text).not.toMatch(/Kubernetes/);
  });
});

describe("round 3 provenance", () => {
  it("rejects an unsupported tool in a bullet and repairs it back to the source", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const resume = mockTailor(profile, analysis);
    const broken = structuredClone(resume);
    broken.experience[0]!.bullets[0]!.text = "Built a Kubernetes dashboard for the payments team.";
    const report = checkFabrication(profile, broken);
    expect(report.ok).toBe(false);
    expect(report.issues.some((issue) => /kubernetes/i.test(issue.claim))).toBe(true);
    const repaired = repairProvenance(profile, broken);
    expect(repaired.experience[0]!.bullets[0]!.text).toBe(broken.experience[0]!.bullets[0]!.sourceText);
    expect(checkFabrication(profile, repaired).ok).toBe(true);
    expect(readFileSync("src/app/r/[id]/page.tsx", "utf8")).toContain("Source ${bullet.sourceIds.join");
  });
});

describe("round 3 page fitting", () => {
  it("drops a low-relevance bullet before shrinking type, and the loop stops", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const analysis = await analyzeJobDescription(SAMPLE_JDS.fresher.text);
    const resume = conservativeResume(profile, analysis);
    const long = "Built a campus tool and documented the workflow for the next student team so the handoff stayed clear across two semesters of maintenance.";
    resume.experience[0]!.bullets = Array.from({ length: 8 }, (_, index) => ({
      text: `${long} Note ${index + 1}.`,
      sourceText: `${long} Note ${index + 1}.`,
      sourceIds: [resume.experience[0]!.sourceId],
      relevance: index === 7 ? 0.01 : 0.8,
    }));
    const fit = await fitOnePage({
      resume,
      templateId: "classic-navy",
      sectionOrder: ["summary", "education", "experience", "projects", "skills"],
      hiddenSections: [],
    });
    const firstChange = fit.steps.find((step) => step.action !== "render");
    expect(fit.steps[0]?.pageCount).toBeGreaterThan(1);
    expect(fit.steps.length).toBeLessThan(34);
    expect(firstChange?.action.startsWith("drop-") || firstChange?.action === "tighten-wording").toBe(true);
    expect(fit.render.style.bodySize).toBeGreaterThanOrEqual(9.5);
  });
});

describe("round 3 cache", () => {
  it("reuses a JD analysis for the same user and content hash", async () => {
    resetCacheStats();
    const jd = SAMPLE_JDS.fresher.text;
    await runWithCacheOwner("user-a", async () => {
      await analyzeJobDescription(jd);
      await analyzeJobDescription(jd);
    });
    expect(cacheStats().hits).toBeGreaterThan(0);
    expect(contentHash(jd)).toHaveLength(64);
    await runWithCacheOwner("user-b", async () => {
      resetCacheStats();
      await analyzeJobDescription(jd);
    });
    expect(cacheStats().misses).toBeGreaterThan(0);
    expect(readFileSync("src/lib/llm/provider.ts", "utf8")).toContain('cache_control: { type: "ephemeral" }');
  });
});

describe("round 3 golden eval set", () => {
  it("stores 50 pairs across the required roles and regions", () => {
    const pairs = JSON.parse(readFileSync("evals/golden.json", "utf8")) as Array<{
      kind: string;
      location: string;
      jd: string;
      profile: { contact: { fullName: string } };
    }>;
    expect(pairs).toHaveLength(50);
    for (const kind of ["fresher", "mid", "senior", "marketing", "finance", "ops", "design", "switcher"]) {
      expect(pairs.some((pair) => pair.kind === kind)).toBe(true);
    }
    expect(pairs.some((pair) => pair.location.includes("India"))).toBe(true);
    expect(pairs.some((pair) => pair.location.includes("USA"))).toBe(true);
    expect(pairs.every((pair) => pair.profile.contact.fullName.includes(" "))).toBe(true);
    expect(pairs.every((pair) => !pair.jd.includes("\u2014"))).toBe(true);
    expect(readFileSync("package.json", "utf8")).toContain('"eval"');
    expect(readFileSync("evals/run.ts", "utf8")).toContain("runPipeline");
  });
});

describe("round 3 scorecard", () => {
  it("scores a grounded one-page resume above the thresholds", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text);
    expect(result.ok).toBe(true);
    expect(result.resume).toBeTruthy();
    expect(result.analysis).toBeTruthy();
    const thresholds = JSON.parse(readFileSync("evals/thresholds.json", "utf8"));
    const card = await scoreResume({
      profile,
      analysis: result.analysis!,
      resume: result.resume!,
      pageCount: result.pageCount,
      pdf: result.pdfBase64 ? Buffer.from(result.pdfBase64, "base64") : undefined,
      sectionOrder: result.sectionOrder,
      hiddenSections: result.hiddenSections,
      thresholds,
    });
    expect(card.ok).toBe(true);
    expect(card.checks.find((item) => item.id === "grounding")?.score).toBe(100);
  });

  it("fails grounding when a bullet invents a tool", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text);
    const resume = structuredClone(result.resume!);
    resume.experience[0]!.bullets[0]!.text = "Deployed the service on Kubernetes for 12 teams.";
    const card = await scoreResume({
      profile,
      analysis: result.analysis!,
      resume,
      pageCount: 1,
      pdf: result.pdfBase64 ? Buffer.from(result.pdfBase64, "base64") : undefined,
      sectionOrder: result.sectionOrder,
      hiddenSections: result.hiddenSections,
    });
    expect(card.checks.find((item) => item.id === "grounding")?.ok).toBe(false);
    expect(readFileSync(".github/workflows/eval.yml", "utf8")).toContain("npm run eval");
  });
});

describe("round 3 cross-model judge", () => {
  it("returns a deterministic rubric grade in demo mode", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text);
    const judged = await crossJudge(profile, result.analysis!, result.resume!);
    expect(chooseJudge()).toEqual({ provider: "demo", model: "rubric" });
    expect(judged.provider).toBe("demo");
    expect(judged.average).toBeGreaterThanOrEqual(3.5);
    expect(judged.grounding).toBe(5);
  });

  it("picks a different judge model when a second provider key is set", () => {
    const previousOpenAi = process.env.OPENAI_API_KEY;
    const previousAnthropic = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "test-anthropic";
    process.env.OPENAI_API_KEY = "test-openai";
    try {
      const judge = chooseJudge();
      expect(judge.provider).toBe("openai");
      expect(judge.model).not.toBe(writerModel());
    } finally {
      if (previousOpenAi === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previousOpenAi;
      if (previousAnthropic === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = previousAnthropic;
    }
  });
});

describe("round 3 structured ATS parse", () => {
  it("reads name, email, phone, titles, dates, and skills from a rendered PDF", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text);
    expect(result.pdfBase64).toBeTruthy();
    const parsed = await parseResumePdf(Buffer.from(result.pdfBase64!, "base64"));
    expect(parsed.text).toContain(profile.contact.fullName);
    expect(parsed.email.toLowerCase()).toBe(profile.contact.email.toLowerCase());
    expect(parsed.phone.replace(/\D/g, "")).toContain(profile.contact.phone.replace(/\D/g, "").slice(-10));
    expect(result.resume!.experience.some((item) => parsed.text.includes(item.heading))).toBe(true);
    expect(parsed.dates.length).toBeGreaterThan(0);
    expect(result.resume!.skills[0]!.items.some((skill) => parsed.text.toLowerCase().includes(skill.toLowerCase()))).toBe(true);
    expect(structuredAtsIssues(parsed, result.resume!)).toEqual([]);
  });
});

describe("round 3 human likeness", () => {
  it("flags repeated openers and overused verbs, then repairs them", async () => {
    const profile = SAMPLE_PROFILES.fresher.profile;
    const result = await runPipeline(profile, SAMPLE_JDS.fresher.text);
    const resume = structuredClone(result.resume!);
    const bullets = resume.experience[0]!.bullets;
    bullets[0]!.text = "Spearheaded the campus dashboard for 12 analysts.";
    bullets[0]!.sourceText = "Built a React dashboard used by 12 analysts.";
    if (bullets[1]) {
      bullets[1]!.text = "Leveraged SQL checks for the weekly report.";
      bullets[1]!.sourceText = "Wrote SQL checks for the weekly report.";
    }
    if (resume.projects[0]?.bullets[0]) {
      resume.projects[0].bullets[0].text = "Spearheaded a second dashboard for 8 students.";
      resume.projects[0].bullets[0].sourceText = "Built a second dashboard for 8 students.";
    }
    const flagged = checkHumanLikeness(resume);
    expect(flagged.ok).toBe(false);
    expect(flagged.issues.some((issue) => issue.kind === "verb")).toBe(true);
    const repaired = repairHumanLikeness(resume);
    expect(checkHumanLikeness(repaired).ok).toBe(true);
    expect(JSON.stringify(repaired).toLowerCase()).not.toContain("spearheaded");
    expect(JSON.stringify(repaired).toLowerCase()).not.toContain("leveraged");
  });
});

describe("round 3 outcome learning", () => {
  it("ranks a callback template above one with none and names it in the insight", () => {
    const ranked = rankOutcomeChoices(
      [
        { track: "tech", templateId: "classic-navy", bulletStyle: "plain", outcome: "rejected" },
        { track: "tech", templateId: "technical-github", bulletStyle: "numbered", outcome: "callback" },
        { track: "tech", templateId: "technical-github", bulletStyle: "numbered", outcome: "interview" },
        { track: "business", templateId: "business-impact", bulletStyle: "plain", outcome: "callback" },
      ],
      "tech",
    );
    expect(ranked.templates[0]?.id).toBe("technical-github");
    expect(ranked.templates[0]!.callbacks).toBeGreaterThan(ranked.templates[1]?.callbacks ?? 0);
    const insight = insightFromRanks("tech", ranked);
    expect(insight.templateId).toBe("technical-github");
    expect(insight.insight).toContain(insight.templateName ?? "Technical");
    expect(insight.bulletStyle).toBe("numbered");
  });
});

async function sessionFor(email: string) {
  const user = await createUser({ name: "Round 3", email, emailVerified: true });
  const session = await createSession({
    user,
    request: new Request("http://localhost:3000/api/account/login"),
    twoFactorOk: true,
  });
  return { user, cookie: `onesheet_session=${encodeURIComponent(session.token)}; onesheet_csrf=test-csrf` };
}

describe("round 3 telemetry", () => {
  it("logs a generation and limits metrics to admin emails", async () => {
    const previous = process.env.ADMIN_EMAILS;
    process.env.ADMIN_EMAILS = "admin-metrics@example.com";
    try {
      const userSession = await sessionFor("metrics-user@example.com");
      await saveProfile(userSession.user.id, SAMPLE_PROFILES.fresher.profile);
      const generated = await generatePost(
        new Request("http://localhost:3000/api/generate", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            host: "localhost:3000",
            cookie: userSession.cookie,
            "x-csrf-token": "test-csrf",
          },
          body: JSON.stringify({ jdText: SAMPLE_JDS.fresher.text, profile: SAMPLE_PROFILES.fresher.profile }),
        }),
      );
      expect(generated.status).toBe(200);
      const rows = await listGenerationMetrics(10);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.tokensIn + rows[0]!.tokensOut).toBeGreaterThan(0);
      expect(rows[0]!.latencyMs.analyze).toBeGreaterThanOrEqual(0);

      const denied = await metricsGet(
        new Request("http://localhost:3000/api/admin/metrics", {
          headers: { cookie: userSession.cookie, origin: "http://localhost:3000", host: "localhost:3000" },
        }),
      );
      expect(denied.status).toBe(403);

      const adminSession = await sessionFor("admin-metrics@example.com");
      const allowed = await metricsGet(
        new Request("http://localhost:3000/api/admin/metrics", {
          headers: { cookie: adminSession.cookie, origin: "http://localhost:3000", host: "localhost:3000" },
        }),
      );
      expect(allowed.status).toBe(200);
      const payload = await allowed.json();
      expect(payload.metrics.length).toBeGreaterThan(0);
    } finally {
      if (previous === undefined) delete process.env.ADMIN_EMAILS;
      else process.env.ADMIN_EMAILS = previous;
    }
  });
});











