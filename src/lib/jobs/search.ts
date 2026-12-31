import { llmMode } from "../llm";
import { aggregatorStatus, PUBLIC_BOARDS, type BoardRef } from "./boards";
import { isBlockedSearchHost } from "./blocked";
import { MOCK_JOBS } from "./mock";
import { htmlToText, looksFresher, looksRemote, parseSalaryMin } from "./text";
import type { JobFilters, JobPosting } from "./types";

const BOARD_TIMEOUT_MS = 6000;
const MAX_PER_BOARD = 12;

export function jobSearchMode(): "demo" | "live" {
  if (process.env.ONESHEET_JOB_SEARCH === "live") return "live";
  return llmMode() === "demo" ? "demo" : "live";
}

function matchesFilters(job: JobPosting, filters: JobFilters): boolean {
  const haystack = `${job.title} ${job.company} ${job.location} ${job.description}`.toLowerCase();
  if (filters.query && !haystack.includes(filters.query.toLowerCase())) return false;
  if (filters.role && !`${job.title} ${job.description}`.toLowerCase().includes(filters.role.toLowerCase())) {
    return false;
  }
  if (filters.location) {
    const location = filters.location.toLowerCase();
    if (location === "remote india") {
      if (!job.remote && !/india|remote/.test(job.location.toLowerCase())) return false;
    } else {
      const inLocation = job.location.toLowerCase().includes(location) || haystack.includes(location);
      if (!inLocation && !(filters.remote && job.remote)) return false;
    }
  }
  if (filters.remote && !job.remote) return false;
  if (filters.fresher && !job.fresher) return false;
  if (filters.salaryMin && job.salaryMin && job.salaryMin < filters.salaryMin) return false;
  return true;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOARD_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json", "user-agent": "OneSheetResumeBot/1.0" },
    });
    if (!response.ok) throw new Error(`Board request failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function posting(partial: Omit<JobPosting, "remote" | "fresher" | "salaryMin"> & { remote?: boolean }): JobPosting {
  const remote = partial.remote ?? looksRemote(partial.location, partial.description);
  return {
    ...partial,
    remote,
    fresher: looksFresher(partial.title, partial.description),
    salaryMin: parseSalaryMin(partial.salary),
  };
}

async function fetchGreenhouse(board: BoardRef): Promise<JobPosting[]> {
  const data = (await fetchJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.token)}/jobs?content=true`,
  )) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).slice(0, MAX_PER_BOARD).flatMap((job) => {
    const url = String(job.absolute_url ?? "");
    if (!url || isBlockedSearchHost(url)) return [];
    const location = String((job.location as { name?: string } | undefined)?.name ?? "");
    const description = htmlToText(String(job.content ?? job.title ?? ""));
    return [
      posting({
        id: `gh_${board.token}_${String(job.id)}`,
        source: "greenhouse",
        title: String(job.title ?? "Untitled role"),
        company: board.company,
        location,
        url,
        description: description.slice(0, 8000),
        salary: "",
        postedAt: String(job.updated_at ?? ""),
      }),
    ];
  });
}

async function fetchLever(board: BoardRef): Promise<JobPosting[]> {
  const data = (await fetchJson(
    `https://api.lever.co/v0/postings/${encodeURIComponent(board.token)}?mode=json`,
  )) as Array<Record<string, unknown>>;
  if (!Array.isArray(data)) return [];
  return data.slice(0, MAX_PER_BOARD).flatMap((job) => {
    const url = String(job.hostedUrl ?? job.applyUrl ?? "");
    if (!url || isBlockedSearchHost(url)) return [];
    const categories = (job.categories ?? {}) as { location?: string; commitment?: string };
    const description = String(job.descriptionPlain ?? htmlToText(String(job.description ?? "")));
    return [
      posting({
        id: `lv_${board.token}_${String(job.id)}`,
        source: "lever",
        title: String(job.text ?? "Untitled role"),
        company: board.company,
        location: String(categories.location ?? ""),
        url,
        description: description.slice(0, 8000),
        salary: "",
        postedAt: job.createdAt ? new Date(Number(job.createdAt)).toISOString() : "",
        remote: /remote/i.test(String(categories.location ?? "")),
      }),
    ];
  });
}

async function fetchAshby(board: BoardRef): Promise<JobPosting[]> {
  const data = (await fetchJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.token)}`,
  )) as { jobs?: Array<Record<string, unknown>> };
  return (data.jobs ?? []).slice(0, MAX_PER_BOARD).flatMap((job) => {
    const url = String(job.jobUrl ?? job.applyUrl ?? "");
    if (!url || isBlockedSearchHost(url)) return [];
    const description = String(job.descriptionPlain ?? htmlToText(String(job.descriptionHtml ?? "")));
    return [
      posting({
        id: `ab_${board.token}_${String(job.id)}`,
        source: "ashby",
        title: String(job.title ?? "Untitled role"),
        company: board.company,
        location: String(job.location ?? ""),
        url,
        description: description.slice(0, 8000),
        salary: "",
        postedAt: String(job.publishedAt ?? ""),
        remote: Boolean(job.isRemote),
      }),
    ];
  });
}

async function fetchBoard(board: BoardRef): Promise<JobPosting[]> {
  if (board.source === "greenhouse") return fetchGreenhouse(board);
  if (board.source === "lever") return fetchLever(board);
  return fetchAshby(board);
}

async function fetchAdzuna(filters: JobFilters): Promise<JobPosting[]> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) return [];
  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: "20",
    what: filters.role || filters.query || "software engineer",
    where: filters.location || "India",
    "content-type": "application/json",
  });
  const data = (await fetchJson(`https://api.adzuna.com/v1/api/jobs/in/search/1?${params}`)) as {
    results?: Array<Record<string, unknown>>;
  };
  return (data.results ?? []).flatMap((job) => {
    const url = String(job.redirect_url ?? "");
    if (!url || isBlockedSearchHost(url)) return [];
    const company = String((job.company as { display_name?: string } | undefined)?.display_name ?? "");
    const location = String((job.location as { display_name?: string } | undefined)?.display_name ?? "");
    const salaryMin = typeof job.salary_min === "number" ? job.salary_min : null;
    const description = String(job.description ?? "");
    return [
      {
        ...posting({
          id: `adzuna_${String(job.id)}`,
          source: "adzuna",
          title: String(job.title ?? "Untitled role"),
          company,
          location,
          url,
          description: description.slice(0, 8000),
          salary: salaryMin ? `INR ${Math.round(salaryMin)}` : "",
          postedAt: String(job.created ?? ""),
        }),
        salaryMin,
      },
    ];
  });
}

async function fetchJSearch(filters: JobFilters): Promise<JobPosting[]> {
  const key = process.env.JSEARCH_API_KEY?.trim();
  if (!key) return [];
  const params = new URLSearchParams({
    query: `${filters.role || filters.query || "software engineer"} ${filters.location || "India"}`.trim(),
    page: "1",
    num_pages: "1",
    country: "in",
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BOARD_TIMEOUT_MS);
  try {
    const response = await fetch(`https://jsearch.p.rapidapi.com/search?${params}`, {
      signal: controller.signal,
      headers: {
        "X-RapidAPI-Key": key,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
      },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { data?: Array<Record<string, unknown>> };
    return (data.data ?? []).flatMap((job) => {
      const url = String(job.job_apply_link ?? job.job_google_link ?? "");
      if (!url || isBlockedSearchHost(url)) return [];
      const description = String(job.job_description ?? "");
      return [
        posting({
          id: `jsearch_${String(job.job_id)}`,
          source: "jsearch",
          title: String(job.job_title ?? "Untitled role"),
          company: String(job.employer_name ?? ""),
          location: [job.job_city, job.job_country].filter(Boolean).join(", "),
          url,
          description: description.slice(0, 8000),
          salary: "",
          postedAt: String(job.job_posted_at_datetime_utc ?? ""),
          remote: Boolean(job.job_is_remote),
        }),
      ];
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBoards(): Promise<JobPosting[]> {
  const jobs: JobPosting[] = [];
  const size = 12;
  for (let index = 0; index < PUBLIC_BOARDS.length; index += size) {
    const batch = PUBLIC_BOARDS.slice(index, index + size);
    const results = await Promise.allSettled(batch.map((board) => fetchBoard(board)));
    for (const result of results) {
      if (result.status === "fulfilled") jobs.push(...result.value);
    }
  }
  return jobs;
}

export async function searchJobs(filters: JobFilters = {}): Promise<{
  mode: "demo" | "live";
  sources: string[];
  jobs: JobPosting[];
  aggregators: { adzuna: boolean; jsearch: boolean };
  boardCount: number;
}> {
  const aggregators = aggregatorStatus();
  if (jobSearchMode() === "demo") {
    return {
      mode: "demo",
      sources: ["demo"],
      jobs: MOCK_JOBS.filter((job) => matchesFilters(job, filters)),
      aggregators,
      boardCount: PUBLIC_BOARDS.length,
    };
  }

  const jobs = await fetchBoards();
  const sources = new Set(jobs.map((job) => job.source));

  const aggregatorResults = await Promise.allSettled([fetchAdzuna(filters), fetchJSearch(filters)]);
  for (const result of aggregatorResults) {
    if (result.status !== "fulfilled") continue;
    for (const job of result.value) {
      jobs.push(job);
      sources.add(job.source);
    }
  }

  const filtered = jobs.filter((job) => matchesFilters(job, filters) && !isBlockedSearchHost(job.url));
  return { mode: "live", sources: [...sources], jobs: filtered.slice(0, 40), aggregators, boardCount: PUBLIC_BOARDS.length };
}
