import { originOf, requireOauthOwner } from "@/lib/ingest/oauth";
import { exchangeDriveCode } from "@/lib/ingest/drive";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = originOf(request);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const owner = await requireOauthOwner(request, "drive", state);
  if (!code || !owner) return Response.redirect(new URL("/sources?drive=error", origin));
  try {
    const token = await exchangeDriveCode(code, origin);
    await saveConnector(owner, "drive", { status: "connected", token });
    return Response.redirect(new URL("/sources?drive=pick", origin));
  } catch {
    return Response.redirect(new URL("/sources?drive=error", origin));
  }
}
