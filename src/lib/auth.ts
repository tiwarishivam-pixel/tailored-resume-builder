import { requireIdentity } from "../../cursor/identity";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
};

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind === "key") {
    return Response.json({ error: "This action needs a signed-in person." }, { status: 403 });
  }
  return {
    sub: identity.sub,
    name: identity.name || "You",
    email: identity.email || "",
  };
}

export function privateJson(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}
