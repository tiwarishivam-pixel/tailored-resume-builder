import { fetchJobDescription } from "../fetch-jd";
import { validateJobDescription } from "../pipeline/jd-guard";
import { mockJobByUrl } from "./mock";
import { jobSearchMode } from "./search";
import type { JobPosting } from "./types";

export async function fetchJob(url: string): Promise<JobPosting> {
  const trimmed = url.trim();
  const mock = mockJobByUrl(trimmed);
  if (mock) return mock;
  if (jobSearchMode() === "demo" && /onesheet\.demo/i.test(trimmed)) {
    throw new Error("That demo job link is not in the sample board.");
  }
  const fetched = await fetchJobDescription(trimmed);
  const guard = validateJobDescription(fetched.text);
  if (!guard.ok) throw new Error(guard.reason);
  const title = fetched.text.split(/[.\n]/)[0]?.slice(0, 80) || "Pasted job";
  return {
    id: `pasted_${Buffer.from(fetched.url).toString("base64url").slice(0, 16)}`,
    source: "pasted",
    title,
    company: "",
    location: "",
    remote: /\bremote\b/i.test(fetched.text),
    url: fetched.url,
    description: fetched.text,
    salary: "",
    salaryMin: null,
    fresher: /\b(intern|fresher|new grad)\b/i.test(fetched.text),
    postedAt: "",
  };
}
