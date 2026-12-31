import { llmMode } from "../llm";
import { SAMPLE_PROFILES } from "../samples";
import { newId } from "../schema";
import { oauthConfigured } from "./oauth";
import type { RawDocument } from "./types";

export function notionConfigured(): boolean {
  return oauthConfigured("NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET");
}

export type PickerItem = { id: string; title: string; url?: string };

function mockPages(): PickerItem[] {
  return [
    { id: "demo-notion-projects", title: "Campus projects", url: "https://notion.so/demo-projects" },
    { id: "demo-notion-notes", title: "Internship notes", url: "https://notion.so/demo-notes" },
  ];
}

export async function listNotionPages(token?: string): Promise<PickerItem[]> {
  if (!token || llmMode() === "demo" || !notionConfigured()) return mockPages();
  const response = await fetch("https://api.notion.com/v1/search", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify({ filter: { property: "object", value: "page" }, page_size: 25 }),
  });
  if (!response.ok) throw new Error("Could not list Notion pages. Reconnect and try again.");
  const payload = (await response.json()) as {
    results?: Array<{ id: string; url?: string; properties?: Record<string, { title?: Array<{ plain_text?: string }> }> }>;
  };
  return (payload.results ?? []).map((page) => {
    const titleProp = Object.values(page.properties ?? {}).find((prop) => prop.title)?.title ?? [];
    return {
      id: page.id,
      title: titleProp.map((item) => item.plain_text ?? "").join("") || "Untitled page",
      url: page.url,
    };
  });
}

async function pageText(token: string, pageId: string): Promise<string> {
  const response = await fetch(`https://api.notion.com/v1/blocks/${pageId}/children?page_size=50`, {
    headers: {
      authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
    },
  });
  if (!response.ok) return "";
  const payload = (await response.json()) as {
    results?: Array<Record<string, { rich_text?: Array<{ plain_text?: string }> }>>;
  };
  return (payload.results ?? [])
    .flatMap((block) => Object.values(block).flatMap((value) => value?.rich_text ?? []))
    .map((item) => item.plain_text ?? "")
    .filter(Boolean)
    .join("\n");
}

export async function collectNotion(pageIds: string[], token?: string): Promise<RawDocument> {
  if (!pageIds.length) throw new Error("Select at least one Notion page.");
  if (!token || llmMode() === "demo" || !notionConfigured()) {
    const profile = SAMPLE_PROFILES.fresher.profile;
    return {
      connector: "notion",
      sourceRef: `demo:notion:${pageIds.join(",")}`,
      text: profile.projects.map((project) => `${project.name}\n${project.bullets.join("\n")}`).join("\n\n"),
      structured: {
        profile: {
          ...profile,
          experience: [],
          education: [],
          summary: "",
          contact: { ...profile.contact, fullName: "", email: "", phone: "", location: "" },
        },
      },
    };
  }
  const chunks: string[] = [];
  for (const pageId of pageIds.slice(0, 8)) {
    chunks.push(await pageText(token, pageId));
  }
  return {
    connector: "notion",
    sourceRef: pageIds.join(","),
    text: chunks.join("\n\n").slice(0, 20000),
  };
}

export function notionAuthUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.NOTION_CLIENT_ID!.trim(),
    response_type: "code",
    owner: "user",
    redirect_uri: `${origin}/api/connectors/notion/callback`,
    state,
  });
  return `https://api.notion.com/v1/oauth/authorize?${params.toString()}`;
}

export async function exchangeNotionCode(code: string, origin: string): Promise<string> {
  const basic = Buffer.from(
    `${process.env.NOTION_CLIENT_ID!.trim()}:${process.env.NOTION_CLIENT_SECRET!.trim()}`,
  ).toString("base64");
  const response = await fetch("https://api.notion.com/v1/oauth/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code,
      redirect_uri: `${origin}/api/connectors/notion/callback`,
    }),
  });
  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) throw new Error("Notion authorization failed.");
  return payload.access_token;
}

export function demoNotionProjectId(): string {
  return newId("proj");
}
