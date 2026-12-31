import { originOf, requireOauthOwner } from "@/lib/ingest/oauth";
import { exchangeSlackCode } from "@/lib/ingest/slack";
import { saveConnector } from "@/lib/ingest/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = originOf(request);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const owner = await requireOauthOwner(request, "slack", state);
  if (!code || !owner) return Response.redirect(new URL("/sources?slack=error", origin));
  try {
    const token = await exchangeSlackCode(code, origin);
    await saveConnector(owner, "slack", { status: "connected", token, meta: { consented: true } });
    return Response.redirect(new URL("/sources?slack=pick", origin));
  } catch {
    return Response.redirect(new URL("/sources?slack=error", origin));
  }
}
