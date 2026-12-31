import { mentionsBlockedBoard } from "../jobs/blocked";
import { executeTool } from "./tools";
import { TOOL_PROGRESS, type AgentSession, type ChatEvent } from "./types";

type Emit = (event: ChatEvent) => void;

function extractUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s)]+/i);
  return match ? match[0].replace(/[.,]$/, "") : null;
}

function looksLikeJd(text: string): boolean {
  const words = text.trim().split(/\s+/).length;
  return words >= 40 && /(responsib|requirement|must have|qualif|hiring|you will)/i.test(text);
}

function pickJobId(session: AgentSession, text: string): string | undefined {
  const lower = text.toLowerCase();
  const byCompany = session.state.jobs.find((job) => lower.includes(job.company.toLowerCase()));
  if (byCompany) return byCompany.id;
  if (/\b(first|top|best|1st)\b/.test(lower)) return session.state.jobs[0]?.id;
  if (/\bsecond|2nd\b/.test(lower)) return session.state.jobs[1]?.id;
  return session.state.jobs[0]?.id;
}

function filtersFromText(text: string) {
  const lower = text.toLowerCase();
  const location = lower.match(/\b(mumbai|bengaluru|bangalore|pune|delhi|hyderabad|chennai|india)\b/)?.[1];
  const role = lower.match(/\b(backend|frontend|software|data|marketing|design|qa)\b/)?.[1];
  return {
    role: role ? (role === "software" ? "software" : role) : undefined,
    location: location ? location.replace("bangalore", "bengaluru") : undefined,
    remote: /\bremote\b/.test(lower),
    fresher: /\b(fresher|intern|new grad|campus)\b/.test(lower),
  };
}

async function call(
  session: AgentSession,
  emit: Emit,
  name: string,
  input: Record<string, unknown> = {},
) {
  emit({ type: "tool", name, label: TOOL_PROGRESS[name] ?? name, status: "start" });
  try {
    const output = await executeTool(session, name, input);
    emit({ type: "tool", name, label: TOOL_PROGRESS[name] ?? name, status: "done" });
    if (output.artifact) emit({ type: "artifact", artifact: output.artifact });
    return output.result;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Tool failed";
    emit({ type: "tool", name, label: TOOL_PROGRESS[name] ?? name, status: "error", detail });
    throw error;
  }
}

export async function runDemoAgent(session: AgentSession, message: string, emit: Emit): Promise<string> {
  const text = message.trim();
  const lower = text.toLowerCase();

  if (mentionsBlockedBoard(text) && /\b(search|find|scrape|jobs on)\b/.test(lower)) {
    const reply =
      "I do not search LinkedIn, Naukri, or Internshala. I can search public Greenhouse, Lever, and Ashby boards, or you can paste one job link or the job description.";
    emit({ type: "text", text: reply });
    return reply;
  }

  await call(session, emit, "get_profile");
  if (!session.profile.contact.fullName) {
    const reply = "Connect a source or load a profile, then review the facts once. After that I can find jobs and tailor a resume.";
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bhistory\b/.test(lower)) {
    const history = (await call(session, emit, "list_history")) as Array<{ title: string; company: string }>;
    const reply = history.length
      ? `You have ${history.length} tailored resume${history.length === 1 ? "" : "s"}. Latest: ${history[0]?.title} at ${history[0]?.company || "a saved job"}.`
      : "No tailored resumes yet.";
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bresync|re-sync|sync\b/.test(lower)) {
    const source = lower.match(/\b(github|notion|drive|slack)\b/)?.[1] ?? "github";
    await call(session, emit, "resync_source", { source });
    const reply = `Re-synced ${source}. Review the profile if any new facts arrived.`;
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bcover letter\b/.test(lower)) {
    const letter = (await call(session, emit, "write_cover_letter")) as { coverLetter: string };
    const reply = letter.coverLetter || "Generate a resume first, then I can show the cover letter.";
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bswap template|another template|change template\b/.test(lower)) {
    const swapped = (await call(session, emit, "swap_template")) as { templateName: string };
    await call(session, emit, "render_pdf");
    const reply = `Switched the resume to ${swapped.templateName}. The Apply button still opens the original job posting.`;
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bshorten|shorter|make it shorter\b/.test(lower)) {
    await call(session, emit, "shorten_resume");
    await call(session, emit, "render_pdf");
    const reply = "Shortened the resume and kept it to one page. Apply still opens the original job posting.";
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bbackend-focused|more backend|backend focus\b/.test(lower)) {
    await call(session, emit, "refocus_resume", { focus: "backend projects and experience already in the profile" });
    await call(session, emit, "render_pdf");
    const reply = "Rewrote the resume to lead with backend evidence already in your profile. Nothing new was added.";
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bsimilar jobs|find similar\b/.test(lower)) {
    await call(session, emit, "find_similar_jobs", filtersFromText(text));
    const reply = "Here are similar roles ranked against your profile. Pick one and I will tailor a one-page resume.";
    emit({ type: "text", text: reply });
    return reply;
  }

  const url = extractUrl(text);
  if (url || looksLikeJd(text) || /\btailor|generate|make (a |my )?resume|pick\b/.test(lower)) {
    if (url) await call(session, emit, "fetch_job", { url });
    else if (looksLikeJd(text)) {
      await call(session, emit, "analyze_jd", { jdText: text });
    } else {
      const jobId = pickJobId(session, text);
      if (!jobId) {
        const reply = "Search for jobs first, or paste a job link or description.";
        emit({ type: "text", text: reply });
        return reply;
      }
      const job = session.state.jobs.find((item) => item.id === jobId);
      if (job) session.state.lastJob = job;
    }
    if (session.state.lastJob) {
      await call(session, emit, "analyze_jd", {
        jdText: session.state.lastJob.description,
        jobUrl: session.state.lastJob.url,
      });
    }
    const generated = (await call(session, emit, "generate_resume", {
      jobId: session.state.lastJob?.id,
    })) as { title: string; company: string; matchScore: number; applyUrl: string };
    await call(session, emit, "render_pdf");
    const reply = `Tailored a one-page resume for ${generated.title}${generated.company ? ` at ${generated.company}` : ""}. Match score ${generated.matchScore}. Apply opens the original posting. You submit the application yourself.`;
    emit({ type: "text", text: reply });
    return reply;
  }

  if (/\bfind|search|best jobs|jobs for me|openings\b/.test(lower)) {
    const filters = filtersFromText(text);
    await call(session, emit, "search_jobs", filters);
    await call(session, emit, "rank_jobs");
    const top = session.state.jobs[0];
    const reply = top
      ? `I ranked ${session.state.jobs.length} roles against your profile. Best fit right now: ${top.title} at ${top.company}, score ${top.matchScore}. ${top.why} Pick a card to tailor a resume.`
      : "No jobs matched those filters. Try a broader role or location.";
    emit({ type: "text", text: reply });
    return reply;
  }

  const reply =
    "Ask me to find jobs, paste a job link or description, or follow up with shorten, swap template, cover letter, or similar jobs.";
  emit({ type: "text", text: reply });
  return reply;
}
