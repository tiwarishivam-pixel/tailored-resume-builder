import { llmMode } from "../llm";
import { SAMPLE_PROFILES } from "../samples";
import { oauthConfigured } from "./oauth";
import type { RawDocument } from "./types";
import type { PickerItem } from "./notion";

export function slackConfigured(): boolean {
  return oauthConfigured("SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET");
}

function mockChannels(): PickerItem[] {
  return [
    { id: "CDEMO1", title: "#campus-projects" },
    { id: "CDEMO2", title: "#internship-updates" },
  ];
}

export async function listSlackChannels(token?: string): Promise<PickerItem[]> {
  if (!token || llmMode() === "demo" || !slackConfigured()) return mockChannels();
  const response = await fetch("https://slack.com/api/conversations.list?types=public_channel,private_channel&limit=50", {
    headers: { authorization: `Bearer ${token}` },
  });
  const payload = (await response.json()) as {
    ok?: boolean;
    channels?: Array<{ id: string; name: string; is_member?: boolean }>;
  };
  if (!payload.ok) throw new Error("Could not list Slack channels. Reconnect and try again.");
  return (payload.channels ?? [])
    .filter((channel) => channel.is_member !== false)
    .map((channel) => ({ id: channel.id, title: `#${channel.name}` }));
}

async function ownProfile(token: string): Promise<string> {
  const response = await fetch("https://slack.com/api/users.profile.get", {
    headers: { authorization: `Bearer ${token}` },
  });
  const payload = (await response.json()) as {
    ok?: boolean;
    profile?: { real_name?: string; display_name?: string; email?: string; title?: string; phone?: string };
  };
  if (!payload.ok || !payload.profile) return "";
  const profile = payload.profile;
  return [profile.real_name, profile.email, profile.phone, profile.title].filter(Boolean).join("\n");
}

async function channelText(token: string, channelId: string): Promise<string> {
  const response = await fetch(
    `https://slack.com/api/conversations.history?channel=${encodeURIComponent(channelId)}&limit=30`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  const payload = (await response.json()) as { ok?: boolean; messages?: Array<{ text?: string }> };
  if (!payload.ok) return "";
  return (payload.messages ?? []).map((message) => message.text ?? "").filter(Boolean).join("\n");
}

export async function collectSlack(channelIds: string[], token?: string): Promise<RawDocument> {
  if (!channelIds.length) throw new Error("Select the Slack channels you want to import.");
  if (!token || llmMode() === "demo" || !slackConfigured()) {
    const sample = SAMPLE_PROFILES.fresher.profile;
    return {
      connector: "slack",
      sourceRef: `demo:slack:${channelIds.join(",")}`,
      text: `${sample.contact.fullName}\n${sample.contact.email}\nSoftware Engineering Intern`,
      structured: {
        profile: {
          contact: {
            ...sample.contact,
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
          achievements: [],
          certifications: [],
          extras: [],
        },
      },
    };
  }
  const chunks = [await ownProfile(token)];
  for (const channelId of channelIds.slice(0, 5)) {
    chunks.push(await channelText(token, channelId));
  }
  return {
    connector: "slack",
    sourceRef: channelIds.join(","),
    text: chunks.join("\n\n").slice(0, 20000),
  };
}

export function slackAuthUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID!.trim(),
    redirect_uri: `${origin}/api/connectors/slack/callback`,
    scope: "users.profile:read,channels:read,groups:read,channels:history,groups:history",
    user_scope: "users.profile:read,channels:read,groups:read,channels:history,groups:history",
    state,
  });
  return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
}

export async function exchangeSlackCode(code: string, origin: string): Promise<string> {
  const response = await fetch("https://slack.com/api/oauth.v2.access", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.SLACK_CLIENT_ID!.trim(),
      client_secret: process.env.SLACK_CLIENT_SECRET!.trim(),
      redirect_uri: `${origin}/api/connectors/slack/callback`,
    }),
  });
  const payload = (await response.json()) as {
    ok?: boolean;
    authed_user?: { access_token?: string };
    access_token?: string;
  };
  const token = payload.authed_user?.access_token || payload.access_token;
  if (!payload.ok || !token) throw new Error("Slack authorization failed.");
  return token;
}
