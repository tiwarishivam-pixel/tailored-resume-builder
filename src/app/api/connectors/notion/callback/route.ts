import { originOf, requireOauthOwner } from "@/lib/ingest/oauth";
import { exchangeNotionCode } from "@/lib/ingest/notion";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = originOf(request);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const owner = await requireOauthOwner(request, "notion", state);
  if (!code || !owner) return Response.redirect(new URL("/sources?notion=error", origin));
  try {
    const token = await exchangeNotionCode(code, origin);
    await saveConnector(owner, "notion", { status: "connected", token });
    return Response.redirect(new URL("/sources?notion=pick", origin));
  } catch {
    return Response.redirect(new URL("/sources?notion=error", origin));
  }
}
