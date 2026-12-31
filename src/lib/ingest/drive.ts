import { llmMode } from "../llm";
import { SAMPLE_PROFILES } from "../samples";
import { oauthConfigured } from "./oauth";
import type { RawDocument } from "./types";
import type { PickerItem } from "./notion";

export function driveConfigured(): boolean {
  return oauthConfigured("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET");
}

function mockFiles(): PickerItem[] {
  return [
    { id: "demo-drive-resume", title: "Ananya Sharma resume", url: "https://docs.google.com/document/d/demo-resume" },
    { id: "demo-drive-projects", title: "Project writeups", url: "https://docs.google.com/document/d/demo-projects" },
  ];
}

export async function listDriveFiles(token?: string): Promise<PickerItem[]> {
  if (!token || llmMode() === "demo" || !driveConfigured()) return mockFiles();
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.document' or mimeType='application/pdf' or mimeType='application/vnd.openxmlformats-officedocument.wordprocessingml.document'",
    pageSize: "25",
    fields: "files(id,name,webViewLink,mimeType)",
  });
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Could not list Google Drive files. Reconnect and try again.");
  const payload = (await response.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };
  return (payload.files ?? []).map((file) => ({ id: file.id, title: file.name, url: file.webViewLink }));
}

async function fileText(token: string, fileId: string): Promise<string> {
  const metaResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!metaResponse.ok) return "";
  const meta = (await metaResponse.json()) as { mimeType?: string };
  if (meta.mimeType === "application/vnd.google-apps.document") {
    const exported = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    return exported.ok ? exported.text() : "";
  }
  const downloaded = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return downloaded.ok ? downloaded.text() : "";
}

export async function collectDrive(fileIds: string[], token?: string): Promise<RawDocument> {
  if (!fileIds.length) throw new Error("Select at least one Drive or Docs file.");
  if (!token || llmMode() === "demo" || !driveConfigured()) {
    return {
      connector: "drive",
      sourceRef: `demo:drive:${fileIds.join(",")}`,
      text: SAMPLE_PROFILES.fresher.profile.summary,
      structured: { profile: SAMPLE_PROFILES.fresher.profile },
    };
  }
  const chunks: string[] = [];
  for (const fileId of fileIds.slice(0, 6)) {
    chunks.push(await fileText(token, fileId));
  }
  return {
    connector: "drive",
    sourceRef: fileIds.join(","),
    text: chunks.join("\n\n").slice(0, 20000),
  };
}

export function driveAuthUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: `${origin}/api/connectors/drive/callback`,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/drive.readonly",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeDriveCode(code: string, origin: string): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      redirect_uri: `${origin}/api/connectors/drive/callback`,
      grant_type: "authorization_code",
    }),
  });
  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) throw new Error("Google Drive authorization failed.");
  return payload.access_token;
}
