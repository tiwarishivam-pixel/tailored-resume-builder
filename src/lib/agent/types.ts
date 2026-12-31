import type { Profile, SectionId } from "../schema";
import type { JobFilters, JobPosting, RankedJob } from "../jobs/types";
import type { GateResult } from "../pipeline/types";

export const AGENT_TOOL_NAMES = [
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
] as const;

export type AgentToolName = (typeof AGENT_TOOL_NAMES)[number];

export const TOOL_PROGRESS: Record<string, string> = {
  get_profile: "Reading your profile...",
  search_jobs: "Searching job boards...",
  fetch_job: "Reading job...",
  analyze_jd: "Analyzing the job...",
  rank_jobs: "Matching your projects...",
  generate_resume: "Writing your resume...",
  render_pdf: "Rendering resume...",
  regenerate_section: "Updating that section...",
  list_history: "Checking resume history...",
  resync_source: "Re-syncing source...",
  swap_template: "Switching template...",
  shorten_resume: "Shortening the resume...",
  write_cover_letter: "Writing a cover letter...",
  find_similar_jobs: "Finding similar jobs...",
  refocus_resume: "Refocusing the resume...",
};

export type StoredResume = {
  id: string;
  title: string;
  company: string;
  jobUrl: string;
  jdText: string;
  tailored: unknown;
  templateId: string;
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
  matchScore: number;
  coverLetter: string;
  gates: GateResult[];
  pageCount: number;
};

export type ThreadState = {
  jobs: RankedJob[];
  lastJob: JobPosting | null;
  lastAnalysis: unknown;
  lastResumeId: string | null;
  resumes: StoredResume[];
  filters: JobFilters;
};

export type AgentSession = {
  owner: string;
  profile: Profile;
  state: ThreadState;
  persist: boolean;
};

export type ChatArtifact =
  | { kind: "jobs"; jobs: RankedJob[] }
  | {
      kind: "resume";
      resumeId: string;
      title: string;
      company: string;
      matchScore: number;
      applyUrl: string;
      pageCount: number;
      gates: GateResult[];
      coverLetter?: string;
    }
  | { kind: "cover_letter"; resumeId: string; text: string }
  | { kind: "pdf"; resumeId: string; url: string; pageCount: number };

export type ChatEvent =
  | { type: "tool"; name: string; label: string; status: "start" | "done" | "error"; detail?: string }
  | { type: "text"; text: string }
  | { type: "artifact"; artifact: ChatArtifact }
  | { type: "error"; error: string }
  | { type: "done"; threadId: string };

export function emptyThreadState(): ThreadState {
  return {
    jobs: [],
    lastJob: null,
    lastAnalysis: null,
    lastResumeId: null,
    resumes: [],
    filters: {},
  };
}
