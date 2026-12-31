import { describe, expect, it } from "vitest";
import { runDemoAgent } from "../src/lib/agent/demo";
import { executeTool } from "../src/lib/agent/tools";
import { AGENT_TOOL_NAMES, emptyThreadState, type AgentSession, type ChatEvent } from "../src/lib/agent/types";
import { isBlockedSearchHost } from "../src/lib/jobs/blocked";
import { MOCK_JOBS } from "../src/lib/jobs/mock";
import { rankJobs } from "../src/lib/jobs/rank";
import { searchJobs } from "../src/lib/jobs/search";
import { checkFabrication } from "../src/lib/fabrication";
import { SAMPLE_PROFILES } from "../src/lib/samples";
import { tailoredResumeSchema } from "../src/lib/schema";

function session(): AgentSession {
  return {
    owner: "test-owner",
    profile: SAMPLE_PROFILES.fresher.profile,
    state: emptyThreadState(),
    persist: false,
  };
}

describe("job search sources", () => {
  it("returns mock jobs in demo mode and honors fresher and location filters", async () => {
    const found = await searchJobs({ fresher: true, location: "Mumbai" });
    expect(found.mode).toBe("demo");
    expect(found.jobs.length).toBeGreaterThan(0);
    expect(found.jobs.every((job) => job.fresher)).toBe(true);
    expect(found.jobs.every((job) => job.location.toLowerCase().includes("mumbai"))).toBe(true);
    expect(found.jobs.every((job) => !isBlockedSearchHost(job.url))).toBe(true);
  });

  it("does not treat LinkedIn, Naukri, or Internshala as search sources", () => {
    expect(isBlockedSearchHost("https://www.linkedin.com/jobs/view/1")).toBe(true);
    expect(isBlockedSearchHost("https://www.naukri.com/job/1")).toBe(true);
    expect(isBlockedSearchHost("https://internshala.com/internship/detail/1")).toBe(true);
    expect(MOCK_JOBS.every((job) => !isBlockedSearchHost(job.url))).toBe(true);
  });

  it("ranks a fresher engineering profile above unrelated roles", () => {
    const ranked = rankJobs(SAMPLE_PROFILES.fresher.profile, MOCK_JOBS);
    expect(ranked[0]?.matchScore).toBeGreaterThan(ranked[ranked.length - 1]?.matchScore ?? 0);
    expect(ranked[0]?.title.toLowerCase()).toMatch(/software|backend|frontend|data|qa/);
    expect(ranked[0]?.why.toLowerCase()).toMatch(/must-have skills matched/);
    expect(ranked[0]?.why.toLowerCase()).not.toMatch(/matches backend, engineering, intern/);
    expect(ranked[0]?.why.toLowerCase()).not.toMatch(/\band\b/);
  });
});

describe("agent tools", () => {
  it("exposes every required tool", () => {
    expect(AGENT_TOOL_NAMES).toEqual([
      "get_profile",
      "search_jobs",
      "fetch_job",
      "analyze_jd",
      "rank_jobs",
      "generate_resume",
      "render_pdf",
      "regenerate_section",
      "list_history",
      "resync_source",
    ]);
  });

  it("reads the profile, searches, ranks, fetches a demo job, and analyzes it", async () => {
    const current = session();
    const profile = await executeTool(current, "get_profile", {});
    expect((profile.result as { ready: boolean }).ready).toBe(true);

    const searched = await executeTool(current, "search_jobs", { fresher: true });
    expect((searched.result as { count: number }).count).toBeGreaterThan(0);

    const ranked = await executeTool(current, "rank_jobs", {});
    expect(Array.isArray(ranked.result)).toBe(true);

    const job = current.state.jobs[0]!;
    const fetched = await executeTool(current, "fetch_job", { url: job.url });
    expect((fetched.result as { url: string }).url).toBe(job.url);

    const analysis = await executeTool(current, "analyze_jd", { jdText: job.description, jobUrl: job.url });
    expect((analysis.result as { title: string }).title.length).toBeGreaterThan(0);
  });

  it("generates a gated resume, renders a pdf link, regenerates a section, and lists history", async () => {
    const current = session();
    await executeTool(current, "search_jobs", { role: "software", fresher: true });
    await executeTool(current, "rank_jobs", {});
    const job = current.state.jobs[0]!;
    current.state.lastJob = job;

    const generated = await executeTool(current, "generate_resume", { jobId: job.id });
    const resumeId = (generated.result as { resumeId: string; applyUrl: string; pageCount: number }).resumeId;
    expect((generated.result as { applyUrl: string }).applyUrl).toBe(job.url);
    expect((generated.result as { pageCount: number }).pageCount).toBe(1);
    const stored = current.state.resumes[0]!;
    expect(tailoredResumeSchema.safeParse(stored.tailored).success).toBe(true);
    expect(checkFabrication(current.profile, tailoredResumeSchema.parse(stored.tailored)).ok).toBe(true);
    expect(stored.gates.every((gate) => gate.ok)).toBe(true);

    const pdf = await executeTool(current, "render_pdf", { resumeId });
    expect((pdf.result as { url: string }).url).toContain(resumeId);

    const regenerated = await executeTool(current, "regenerate_section", { resumeId, section: "summary" });
    expect((regenerated.result as { section: string }).section).toBe("summary");

    const history = await executeTool(current, "list_history", {});
    expect((history.result as unknown[]).length).toBe(1);

    const synced = await executeTool(current, "resync_source", { source: "github" });
    expect((synced.result as { status: string }).status).toBe("demo");

    const similar = await executeTool(current, "find_similar_jobs", {});
    expect((similar.result as { count: number }).count).toBeGreaterThan(1);
  }, 60000);
});

describe("demo agent end to end", () => {
  it("finds jobs, tailors the top role, and returns the original apply link", async () => {
    const current = session();
    const events: ChatEvent[] = [];
    const emit = (event: ChatEvent) => events.push(event);

    const searchReply = await runDemoAgent(current, "Find me the best jobs for me", emit);
    expect(searchReply.toLowerCase()).toContain("ranked");
    expect(current.state.jobs.length).toBeGreaterThan(0);
    expect(events.some((event) => event.type === "tool" && event.name === "search_jobs")).toBe(true);
    expect(events.some((event) => event.type === "artifact" && event.artifact.kind === "jobs")).toBe(true);

    const top = current.state.jobs[0]!;
    const tailorReply = await runDemoAgent(current, `Tailor a resume for ${top.company} ${top.title}`, emit);
    expect(tailorReply).toContain("Apply opens the original posting");
    const resumeEvent = [...events].reverse().find((event) => event.type === "artifact" && event.artifact.kind === "resume");
    expect(resumeEvent?.type).toBe("artifact");
    if (resumeEvent?.type === "artifact" && resumeEvent.artifact.kind === "resume") {
      expect(resumeEvent.artifact.applyUrl).toBe(top.url);
      expect(resumeEvent.artifact.pageCount).toBe(1);
      expect(resumeEvent.artifact.gates.every((gate) => gate.ok)).toBe(true);
    }
    expect(current.state.lastResumeId).toBeTruthy();
  }, 60000);
});
