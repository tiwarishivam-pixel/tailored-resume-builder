import { requireViewer, privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { decryptSecret } from "@/lib/ingest/crypto";
import { disconnectConnector, getConnector, listConnectors } from "@/lib/ingest/store";
import type { ConnectorId } from "@/lib/ingest/types";

const IDS: ConnectorId[] = ["github", "notion", "drive", "slack"];

async function revokeRemote(connector: ConnectorId, token: string): Promise<void> {
  try {
    if (connector === "github" && process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
      const basic = Buffer.from(`${process.env.GITHUB_CLIENT_ID}:${process.env.GITHUB_CLIENT_SECRET}`).toString("base64");
      await fetch(`https://api.github.com/applications/${process.env.GITHUB_CLIENT_ID}/token`, {
        method: "DELETE",
        headers: { authorization: `Basic ${basic}`, accept: "application/vnd.github+json" },
        body: JSON.stringify({ access_token: token }),
      });
    }
    if (connector === "slack") {
      await fetch("https://slack.com/api/auth.revoke", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      });
    }
    if (connector === "drive") {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
    }
    if (connector === "notion" && process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET) {
      const basic = Buffer.from(`${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`).toString("base64");
      await fetch("https://api.notion.com/v1/oauth/revoke", {
        method: "POST",
        headers: {
          authorization: `Basic ${basic}`,
          "content-type": "application/json",
          "Notion-Version": "2022-06-28",
        },
        body: JSON.stringify({ token }),
      });
    }
  } catch {
    // Local disconnect still proceeds if the provider revoke call fails.
  }
}

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ connectors: await listConnectors(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { action?: string; connector?: ConnectorId };
  if (!body.connector || !IDS.includes(body.connector)) {
    return privateJson({ error: "Choose a connected source." }, 400);
  }
  const row = await getConnector(viewer.sub, body.connector);
  if (body.action === "revoke" && row?.token_cipher) {
    const token = await decryptSecret(String(row.token_cipher));
    await revokeRemote(body.connector, token);
  }
  if (body.action === "revoke" || body.action === "disconnect") {
    await disconnectConnector(viewer.sub, body.connector);
    await writeAudit({ userId: viewer.sub, kind: body.action, detail: body.connector });
    return privateJson({ ok: true });
  }
  return privateJson({ error: "Unknown connector action." }, 400);
}
