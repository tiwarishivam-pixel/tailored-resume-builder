import JSZip from "jszip";
import { llmMode } from "../llm";
import { extractResumeText } from "../parse-upload";
import { SAMPLE_PROFILES } from "../samples";
import { newId } from "../schema";
import { fetchPublicText } from "./url-guard";
import type { RawDocument } from "./types";

const TUTORIAL = /(tutorial|course|assignment|homework|leetcode-solutions|hello-world)/i;

export function githubConfigured(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim());
}

export async function collectResume(file: File): Promise<RawDocument> {
  const text = await extractResumeText(file);
  return { connector: "resume", sourceRef: file.name, text };
}

const LINKEDIN_ZIP_MAX_COMPRESSED = 10 * 1024 * 1024;
const LINKEDIN_ZIP_MAX_ENTRIES = 50;
const LINKEDIN_ZIP_MAX_DECOMPRESSED = 10 * 1024 * 1024;

function readZipEntry(entry: JSZip.JSZipObject, budget: { remaining: number }): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = entry.nodeStream("nodebuffer");
    stream.on("data", (chunk: Buffer) => {
      budget.remaining -= chunk.length;
      if (budget.remaining < 0) {
        stream.pause();
        reject(new Error("That LinkedIn ZIP is larger than 10 MB when unpacked."));
        return;
      }
      chunks.push(chunk);
    });
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

export async function collectLinkedIn(file: File): Promise<RawDocument> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) {
    const text = await extractResumeText(file);
    return { connector: "linkedin", sourceRef: file.name, text };
  }
  if (!name.endsWith(".zip")) {
    throw new Error("Upload a Save to PDF file or the official data-export ZIP.");
  }
  if (file.size > LINKEDIN_ZIP_MAX_COMPRESSED) {
    throw new Error("That LinkedIn ZIP is larger than 10 MB.");
  }
  const header = Buffer.from(await file.slice(0, 2).arrayBuffer());
  if (header.length < 2 || header[0] !== 0x50 || header[1] !== 0x4b) {
    throw new Error("That file is not a ZIP.");
  }
  const zip = await JSZip.loadAsync(Buffer.from(await file.arrayBuffer()));
  const entries = Object.entries(zip.files);
  if (entries.length > LINKEDIN_ZIP_MAX_ENTRIES) {
    throw new Error("That LinkedIn ZIP has more than 50 files.");
  }
  const csv: Record<string, string> = {};
  const budget = { remaining: LINKEDIN_ZIP_MAX_DECOMPRESSED };
  for (const [path, entry] of entries) {
    if (entry.dir) continue;
    const text = await readZipEntry(entry, budget);
    if (!path.toLowerCase().endsWith(".csv")) continue;
    const base = path.split("/").pop() ?? path;
    csv[base] = text;
  }
  if (!Object.keys(csv).length) throw new Error("That ZIP has no profile CSV files.");
  return {
    connector: "linkedin",
    sourceRef: file.name,
    text: Object.values(csv).join("\n").slice(0, 20000),
    structured: { csv },
  };
}

type GithubRepo = {
  name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  html_url: string;
  homepage: string | null;
  fork: boolean;
  size: number;
};

function mockGithub(): RawDocument {
  const profile = SAMPLE_PROFILES.fresher.profile;
  return {
    connector: "github",
    sourceRef: "demo:github/ananyasharma",
    text: profile.projects.map((project) => `${project.name}: ${project.bullets.join(" ")}`).join("\n"),
    structured: {
      profile: {
        ...profile,
        experience: [],
        education: [],
        achievements: [],
        certifications: [],
        extras: [],
        summary: "",
        contact: { ...profile.contact, fullName: "", email: "", phone: "", location: "", linkedin: "" },
      },
    },
  };
}

export async function collectGithub(token?: string): Promise<RawDocument> {
  if (!token || llmMode() === "demo" || !githubConfigured()) return mockGithub();
  const headers = {
    authorization: `Bearer ${token}`,
    accept: "application/vnd.github+json",
    "user-agent": "OneSheetResumeBot/1.0",
  };
  const reposResponse = await fetch("https://api.github.com/user/repos?per_page=50&sort=updated", { headers });
  if (!reposResponse.ok) throw new Error("GitHub sync failed. Reconnect and try again.");
  const repos = ((await reposResponse.json()) as GithubRepo[]).filter(
    (repo) => !repo.fork && repo.size > 0 && !TUTORIAL.test(repo.name),
  );
  const projects = [];
  for (const repo of repos.slice(0, 8)) {
    let readme = "";
    const readmeResponse = await fetch(`https://api.github.com/repos/${repo.html_url.replace("https://github.com/", "")}/readme`, {
      headers: { ...headers, accept: "application/vnd.github.raw" },
    });
    if (readmeResponse.ok) readme = (await readmeResponse.text()).slice(0, 1200);
    projects.push({
      id: newId("proj"),
      name: repo.name,
      role: "",
      start: "",
      end: "",
      url: repo.homepage || repo.html_url,
      tech: [repo.language, ...(repo.topics ?? [])].filter(Boolean),
      bullets: [repo.description, readme.split("\n").find((line) => line.trim() && !line.startsWith("#"))]
        .filter(Boolean)
        .map(String)
        .slice(0, 2),
    });
  }
  return {
    connector: "github",
    sourceRef: "github.com/user/repos",
    text: projects.map((project) => `${project.name} ${project.bullets.join(" ")}`).join("\n"),
    structured: {
      profile: {
        contact: {
          fullName: "",
          email: "",
          phone: "",
          location: "",
          linkedin: "",
          github: "",
          portfolio: "",
          website: "",
        },
        summary: "",
        education: [],
        experience: [],
        projects,
        skills: [],
        achievements: [],
        certifications: [],
        extras: [],
      },
    },
  };
}

export async function collectWebsite(url: string): Promise<RawDocument> {
  if (llmMode() === "demo" && !url.startsWith("http")) {
    return {
      connector: "website",
      sourceRef: "demo:portfolio",
      text: SAMPLE_PROFILES.fresher.profile.projects.map((project) => project.name).join("\n"),
      structured: { profile: SAMPLE_PROFILES.fresher.profile },
    };
  }
  const page = await fetchPublicText(url);
  return { connector: "website", sourceRef: page.url, text: page.text };
}

export async function collectPublicProfile(kind: string, handle: string): Promise<RawDocument> {
  const sourceRef = `${kind}:${handle}`;
  if (llmMode() === "demo" || !handle.trim()) {
    return {
      connector: "public",
      sourceRef: `demo:${sourceRef}`,
      text: `${kind} profile for ${handle || "demo"}`,
      structured: {
        profile: {
          contact: {
            fullName: "",
            email: "",
            phone: "",
            location: "",
            linkedin: "",
            github: "",
            portfolio: "",
            website: "",
          },
          summary: "",
          education: [],
          experience: [],
          projects: [],
          skills: [],
          achievements: [
            {
              id: newId("ach"),
              title: `${kind} public profile`,
              date: "",
              description: `Public ${kind} activity for ${handle || "the demo user"}.`,
            },
          ],
          certifications: [],
          extras: [],
        },
      },
    };
  }
  if (kind === "leetcode") {
    const response = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "OneSheetResumeBot/1.0" },
      body: JSON.stringify({
        query: `query($username: String!) { matchedUser(username: $username) { username submitStats { acSubmissionNum { difficulty count } } } }`,
        variables: { username: handle },
      }),
    });
    if (!response.ok) throw new Error("Could not read that public LeetCode profile.");
    const payload = (await response.json()) as {
      data?: { matchedUser?: { submitStats?: { acSubmissionNum?: Array<{ difficulty: string; count: number }> } } };
    };
    const stats = payload.data?.matchedUser?.submitStats?.acSubmissionNum ?? [];
    const solved = stats.find((item) => item.difficulty === "All")?.count;
    if (solved == null) throw new Error("That LeetCode profile is not public.");
    return {
      connector: "public",
      sourceRef: `https://leetcode.com/${handle}`,
      text: `LeetCode ${handle}: ${solved} problems solved.`,
      structured: {
        profile: {
          contact: {
            fullName: "",
            email: "",
            phone: "",
            location: "",
            linkedin: "",
            github: "",
            portfolio: "",
            website: "",
          },
          summary: "",
          education: [],
          experience: [],
          projects: [],
          skills: [],
          achievements: [
            {
              id: newId("ach"),
              title: "LeetCode",
              date: "",
              description: `Solved ${solved} problems on LeetCode.`,
            },
          ],
          certifications: [],
          extras: [],
        },
      },
    };
  }
  const urls: Record<string, string> = {
    kaggle: `https://www.kaggle.com/${handle}`,
    devpost: `https://devpost.com/${handle}`,
    behance: `https://www.behance.net/${handle}`,
    dribbble: `https://dribbble.com/${handle}`,
    credly: `https://www.credly.com/users/${handle}`,
    coursera: `https://www.coursera.org/user/${handle}`,
  };
  const url = urls[kind];
  if (!url) throw new Error("That public profile type is not supported.");
  const page = await fetchPublicText(url);
  return { connector: "public", sourceRef: page.url, text: page.text };
}

