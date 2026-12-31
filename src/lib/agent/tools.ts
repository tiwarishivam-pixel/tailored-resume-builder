import { lintResume } from "../ai-tell";
import { checkFabrication } from "../fabrication";
import { fitOnePage } from "../fit";
import { collectGithub } from "../ingest/connectors";
import { collectDrive } from "../ingest/drive";
import { collectNotion } from "../ingest/notion";
import { ingestDocument } from "../ingest/pipeline";
import { collectSlack } from "../ingest/slack";
import { getGenerationProfile, readConnectorToken } from "../ingest/store";
import type { ConnectorId } from "../ingest/types";
import { fetchJob } from "../jobs/fetch-job";
import { rankJobs } from "../jobs/rank";
import { searchJobs } from "../jobs/search";
import type { JobFilters, JobPosting } from "../jobs/types";
import { analyzeJobDescription } from "../llm";
import { validateJobDescription } from "../pipeline/jd-guard";
import { runPipeline, safeCoverLetter } from "../pipeline/run";
import { detectPaperSize } from "../paper";
import { progressEvent, type GenerateStepId } from "../generate-progress";
import { SECTION_IDS, tailoredResumeSchema, type SectionId, type TailoredResume } from "../schema";
import { getResume, insertResume, listResumes, updateResume } from "../store";
import { getTemplate, TEMPLATES } from "../templates/catalog";
import type { AgentSession, ChatArtifact, StoredResume } from "./types";

function resumeId(): string {
  return `r_${Math.random().toString(36).slice(2, 10)}`;
}

function rememberResume(session: AgentSession, resume: StoredResume) {
  session.state.resumes = [resume, ...session.state.resumes.filter((item) => item.id !== resume.id)];
  session.state.lastResumeId = resume.id;
}

async function currentResume(session: AgentSession, id?: string): Promise<StoredResume> {
  const resumeIdValue = id || session.state.lastResumeId;
  if (!resumeIdValue) throw new Error("Generate a resume first.");
  const local = session.state.resumes.find((item) => item.id === resumeIdValue);
  if (local) return local;
  if (!session.persist) throw new Error("Resume not found in this chat.");
  const record = await getResume(session.owner, resumeIdValue);
  if (!record) throw new Error("Resume not found.");
  const stored: StoredResume = {
    id: record.id,
    title: record.title,
    company: record.company,
    jobUrl: record.jobUrl,
    jdText: record.jdText,
    tailored: record.tailored,
    templateId: record.templateId,
    sectionOrder: record.sectionOrder as SectionId[],
    hiddenSections: record.hiddenSections as SectionId[],
    matchScore: record.matchScore,
    coverLetter: record.coverLetter,
    gates: ((record.pipeline as { gates?: StoredResume["gates"] } | null)?.gates ?? []) as StoredResume["gates"],
    pageCount: Number((record.fitLog as { pageCount?: number } | null)?.pageCount ?? 1),
  };
  rememberResume(session, stored);
  return stored;
}

function resumeArtifact(resume: StoredResume): ChatArtifact {
  return {
    kind: "resume",
    resumeId: resume.id,
    title: resume.title,
    company: resume.company,
    matchScore: resume.matchScore,
    applyUrl: resume.jobUrl,
    pageCount: resume.pageCount,
    gates: resume.gates,
    coverLetter: resume.coverLetter,
  };
}

async function saveGenerated(
  session: AgentSession,
  job: JobPosting,
  result: Awaited<ReturnType<typeof runPipeline>>,
  coverLetter: string,
): Promise<StoredResume> {
  if (!result.ok || !result.resume) {
    throw new Error(result.rejected || "The resume did not pass the quality gates.");
  }
  const stored: StoredResume = {
    id: resumeId(),
    title: result.analysis?.title || job.title,
    company: result.analysis?.company || job.company,
    jobUrl: job.url,
    jdText: job.description,
    tailored: result.resume,
    templateId: result.templateId,
    sectionOrder: result.sectionOrder,
    hiddenSections: result.hiddenSections,
    matchScore: result.matchScore,
    coverLetter,
    gates: result.gates,
    pageCount: result.pageCount,
  };
  if (session.persist) {
    await insertResume(session.owner, {
      id: stored.id,
      title: stored.title,
      company: stored.company,
      jobUrl: stored.jobUrl,
      jdText: stored.jdText,
      result,
      coverLetter,
    });
  }
  rememberResume(session, stored);
  return stored;
}

async function rerender(session: AgentSession, resume: StoredResume, tailored: TailoredResume, templateId: string) {
  const linted = lintResume(tailored).resume;
  const fabrication = checkFabrication(session.profile, linted);
  if (!fabrication.ok) throw new Error("That edit would add a claim that is not in your profile.");
  const fit = await fitOnePage({
    resume: linted,
    templateId,
    sectionOrder: resume.sectionOrder,
    hiddenSections: resume.hiddenSections,
  });
  const next = { ...resume, tailored: fit.resume, templateId, pageCount: fit.render.pageCount };
  if (session.persist) {
    await updateResume(session.owner, resume.id, { tailored: fit.resume, templateId });
  }
  rememberResume(session, next);
  return next;
}

function dropOneBullet(resume: TailoredResume): TailoredResume {
  const next = structuredClone(resume);
  for (const item of next.projects) {
    if (item.bullets.length > 1) {
      item.bullets = item.bullets.slice(0, -1);
      return next;
    }
  }
  for (const item of next.experience) {
    if (item.bullets.length > 1) {
      item.bullets = item.bullets.slice(0, -1);
      return next;
    }
  }
  return next;
}

export async function executeTool(
  session: AgentSession,
  name: string,
  input: Record<string, unknown>,
): Promise<{ result: unknown; artifact?: ChatArtifact }> {
  if (name === "get_profile") {
    if (session.persist) session.profile = await getGenerationProfile(session.owner);
    const profile = session.profile;
    return {
      result: {
        ready: Boolean(profile.contact.fullName),
        name: profile.contact.fullName,
        location: profile.contact.location,
        summary: profile.summary,
        skills: profile.skills.flatMap((group) => group.items).slice(0, 24),
        experience: profile.experience.map((item) => ({ id: item.id, title: item.title, company: item.company })),
        projects: profile.projects.map((item) => ({ id: item.id, name: item.name, tech: item.tech })),
        education: profile.education.map((item) => ({ school: item.school, degree: item.degree, field: item.field })),
      },
    };
  }

  if (name === "search_jobs" || name === "find_similar_jobs") {
    const filters: JobFilters = {
      query: typeof input.query === "string" ? input.query : undefined,
      role: typeof input.role === "string" ? input.role : undefined,
      location: typeof input.location === "string" ? input.location : undefined,
      remote: input.remote === true,
      fresher: input.fresher === true,
      salaryMin: typeof input.salaryMin === "number" ? input.salaryMin : undefined,
    };
    if (name === "find_similar_jobs" && session.state.lastJob) {
      filters.fresher = filters.fresher || session.state.lastJob.fresher;
      if (session.state.lastJob.remote) filters.remote = true;
    }
    const { getPrefs } = await import("../prefs");
    const { optionalRoleTrack, trackIsFresher, trackJobRole } = await import("../role-track");
    const track = optionalRoleTrack((await getPrefs(session.owner)).roleTrack);
    if (track && !filters.role) filters.role = trackJobRole(track);
    if (track && trackIsFresher(track)) filters.fresher = true;
    const found = await searchJobs(filters);
    session.state.filters = filters;
    session.state.jobs = rankJobs(session.profile, found.jobs, filters);
    return {
      result: {
        mode: found.mode,
        sources: found.sources,
        count: session.state.jobs.length,
        jobs: session.state.jobs.slice(0, 8).map((job) => ({
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          remote: job.remote,
          url: job.url,
          matchScore: job.matchScore,
          why: job.why,
        })),
      },
      artifact: { kind: "jobs", jobs: session.state.jobs.slice(0, 8) },
    };
  }

  if (name === "fetch_job") {
    const url = String(input.url ?? "");
    const job = await fetchJob(url);
    session.state.lastJob = job;
    return { result: { id: job.id, title: job.title, company: job.company, url: job.url, description: job.description.slice(0, 1500) } };
  }

  if (name === "analyze_jd") {
    const text = String(input.jdText ?? session.state.lastJob?.description ?? "");
    const guard = validateJobDescription(text);
    if (!guard.ok) throw new Error(guard.reason);
    const analysis = await analyzeJobDescription(text);
    session.state.lastAnalysis = analysis;
    if (!session.state.lastJob) {
      session.state.lastJob = {
        id: "pasted_text",
        source: "pasted",
        title: analysis.title,
        company: analysis.company,
        location: "",
        remote: false,
        url: typeof input.jobUrl === "string" ? input.jobUrl : "",
        description: text,
        salary: "",
        salaryMin: null,
        fresher: analysis.seniority === "fresher" || analysis.seniority === "intern",
        postedAt: "",
      };
    }
    return { result: analysis };
  }

  if (name === "rank_jobs") {
    const jobs = session.state.jobs.length ? session.state.jobs : (await searchJobs(session.state.filters)).jobs;
    session.state.jobs = rankJobs(session.profile, jobs, session.state.filters);
    return {
      result: session.state.jobs.slice(0, 8).map((job) => ({
        id: job.id,
        title: job.title,
        company: job.company,
        matchScore: job.matchScore,
        why: job.why,
        url: job.url,
      })),
      artifact: { kind: "jobs", jobs: session.state.jobs.slice(0, 8) },
    };
  }

  if (name === "generate_resume" || name === "refocus_resume") {
    if (!session.profile.contact.fullName) {
      throw new Error("Save and review a profile before generating a resume.");
    }
    let job = session.state.lastJob;
    const jobId = typeof input.jobId === "string" ? input.jobId : "";
    if (jobId) {
      job = session.state.jobs.find((item) => item.id === jobId) ?? job;
    }
    if (!job && typeof input.jdText === "string") {
      job = {
        id: "pasted_text",
        source: "pasted",
        title: "Tailored resume",
        company: "",
        location: "",
        remote: false,
        url: typeof input.jobUrl === "string" ? input.jobUrl : "",
        description: input.jdText,
        salary: "",
        salaryMin: null,
        fresher: false,
        postedAt: "",
      };
    }
    if (!job) throw new Error("Pick a job or paste a job description first.");
    session.state.lastJob = job;
    const emphasis = typeof input.emphasis === "string" ? input.emphasis : name === "refocus_resume" ? String(input.focus ?? "backend") : undefined;
    const paper = detectPaperSize(`${job.location} ${job.description}`);
    const result = await runPipeline(session.profile, job.description, {
      ...(emphasis ? { emphasis } : {}),
      paper,
      onProgress: (step: GenerateStepId) => session.onProgress?.(progressEvent(step).label),
    });
    (result as { paperSize?: string }).paperSize = paper;
    const coverLetter = await safeCoverLetter(session.profile, result);
    const stored = await saveGenerated(session, job, result, coverLetter);
    return {
      result: {
        resumeId: stored.id,
        title: stored.title,
        company: stored.company,
        matchScore: stored.matchScore,
        pageCount: stored.pageCount,
        applyUrl: stored.jobUrl,
        gates: stored.gates.map((gate) => ({ id: gate.id, ok: gate.ok })),
        usedFallback: result.usedFallback,
      },
      artifact: resumeArtifact(stored),
    };
  }

  if (name === "render_pdf") {
    const resume = await currentResume(session, typeof input.resumeId === "string" ? input.resumeId : undefined);
    return {
      result: { resumeId: resume.id, url: `/api/resumes/${resume.id}/pdf`, pageCount: resume.pageCount },
      artifact: { kind: "pdf", resumeId: resume.id, url: `/api/resumes/${resume.id}/pdf`, pageCount: resume.pageCount },
    };
  }

  if (name === "regenerate_section") {
    const section = String(input.section ?? "") as SectionId;
    if (!SECTION_IDS.includes(section)) throw new Error("Choose a resume section to regenerate.");
    const resume = await currentResume(session, typeof input.resumeId === "string" ? input.resumeId : undefined);
    const result = await runPipeline(session.profile, resume.jdText);
    if (!result.resume) throw new Error("Could not regenerate that section.");
    const existing = tailoredResumeSchema.parse(resume.tailored);
    const next = { ...existing, [section]: result.resume[section] } as TailoredResume;
    const updated = await rerender(session, resume, next, resume.templateId);
    return { result: { resumeId: updated.id, section, pageCount: updated.pageCount }, artifact: resumeArtifact(updated) };
  }

  if (name === "list_history") {
    const rows = session.persist
      ? (await listResumes(session.owner)).map((item) => ({
          id: item.id,
          title: item.title,
          company: item.company,
          jobUrl: item.jobUrl,
          matchScore: item.matchScore,
        }))
      : session.state.resumes.map((item) => ({
          id: item.id,
          title: item.title,
          company: item.company,
          jobUrl: item.jobUrl,
          matchScore: item.matchScore,
        }));
    return { result: rows };
  }

  if (name === "resync_source") {
    const source = String(input.source ?? "") as ConnectorId;
    if (!session.persist) {
      return { result: { source, status: "demo", detail: "Demo re-sync keeps the current verified profile." } };
    }
    if (source === "github") {
      const token = (await readConnectorToken(session.owner, "github")) ?? undefined;
      await ingestDocument(session.owner, await collectGithub(token));
    } else if (source === "notion") {
      const token = (await readConnectorToken(session.owner, "notion")) ?? undefined;
      await ingestDocument(session.owner, await collectNotion(["demo-notion-projects"], token));
    } else if (source === "drive") {
      const token = (await readConnectorToken(session.owner, "drive")) ?? undefined;
      await ingestDocument(session.owner, await collectDrive(["demo-drive-resume"], token));
    } else if (source === "slack") {
      const token = (await readConnectorToken(session.owner, "slack")) ?? undefined;
      await ingestDocument(session.owner, await collectSlack(["demo-profile"], token));
    } else {
      throw new Error("Re-sync GitHub, Notion, Drive, or Slack. Upload a new resume or profile export for file sources.");
    }
    session.profile = await getGenerationProfile(session.owner);
    return { result: { source, status: "synced", name: session.profile.contact.fullName } };
  }

  if (name === "swap_template") {
    const resume = await currentResume(session, typeof input.resumeId === "string" ? input.resumeId : undefined);
    const requested = typeof input.templateId === "string" ? input.templateId : "";
    const nextTemplate =
      TEMPLATES.find((item) => item.id === requested) ??
      TEMPLATES.find((item) => item.id !== resume.templateId && item.polished) ??
      getTemplate(resume.templateId);
    const updated = await rerender(session, resume, tailoredResumeSchema.parse(resume.tailored), nextTemplate.id);
    return {
      result: { resumeId: updated.id, templateId: nextTemplate.id, templateName: nextTemplate.name },
      artifact: resumeArtifact(updated),
    };
  }

  if (name === "shorten_resume") {
    const resume = await currentResume(session, typeof input.resumeId === "string" ? input.resumeId : undefined);
    const shortened = dropOneBullet(tailoredResumeSchema.parse(resume.tailored));
    const updated = await rerender(session, resume, shortened, resume.templateId);
    return { result: { resumeId: updated.id, pageCount: updated.pageCount }, artifact: resumeArtifact(updated) };
  }

  if (name === "write_cover_letter") {
    const resume = await currentResume(session, typeof input.resumeId === "string" ? input.resumeId : undefined);
    return {
      result: { resumeId: resume.id, coverLetter: resume.coverLetter },
      artifact: { kind: "cover_letter", resumeId: resume.id, text: resume.coverLetter },
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

export const CLAUDE_TOOLS = [
  {
    name: "get_profile",
    description: "Read the signed-in user's verified profile.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "search_jobs",
    description: "Search public job boards. Never search LinkedIn, Naukri, or Internshala.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        role: { type: "string" },
        location: { type: "string" },
        remote: { type: "boolean" },
        fresher: { type: "boolean" },
        salaryMin: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "fetch_job",
    description: "Fetch one user-pasted job URL. This is a single page fetch, not a crawl.",
    input_schema: {
      type: "object",
      properties: { url: { type: "string" } },
      required: ["url"],
      additionalProperties: false,
    },
  },
  {
    name: "analyze_jd",
    description: "Analyze a job description into structured requirements.",
    input_schema: {
      type: "object",
      properties: { jdText: { type: "string" }, jobUrl: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "rank_jobs",
    description: "Rank the latest search results against the stored profile.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "generate_resume",
    description: "Generate a one-page tailored resume for a job id or pasted JD. Uses only verified profile facts.",
    input_schema: {
      type: "object",
      properties: {
        jobId: { type: "string" },
        jdText: { type: "string" },
        jobUrl: { type: "string" },
        emphasis: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "render_pdf",
    description: "Return the PDF link for a generated resume.",
    input_schema: {
      type: "object",
      properties: { resumeId: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "regenerate_section",
    description: "Regenerate one resume section from verified profile facts.",
    input_schema: {
      type: "object",
      properties: { resumeId: { type: "string" }, section: { type: "string" } },
      required: ["section"],
      additionalProperties: false,
    },
  },
  {
    name: "list_history",
    description: "List tailored resumes already generated for this user.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "resync_source",
    description: "Re-sync a connected source into the stored profile.",
    input_schema: {
      type: "object",
      properties: { source: { type: "string" } },
      required: ["source"],
      additionalProperties: false,
    },
  },
  {
    name: "swap_template",
    description: "Switch the current resume to another template and re-render one page.",
    input_schema: {
      type: "object",
      properties: { templateId: { type: "string" }, resumeId: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "shorten_resume",
    description: "Shorten the current resume by dropping a lower-relevance bullet, then fit one page.",
    input_schema: {
      type: "object",
      properties: { resumeId: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "write_cover_letter",
    description: "Return the cover letter for the current tailored resume.",
    input_schema: {
      type: "object",
      properties: { resumeId: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "find_similar_jobs",
    description: "Search for jobs similar to the last selected job.",
    input_schema: {
      type: "object",
      properties: { role: { type: "string" }, location: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "refocus_resume",
    description: "Regenerate the current job resume with a focus such as backend, using only verified facts.",
    input_schema: {
      type: "object",
      properties: { focus: { type: "string" } },
      additionalProperties: false,
    },
  },
] as const;
