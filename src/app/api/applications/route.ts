import { requireViewer, privateJson } from "@/lib/auth";
import { APPLICATION_STATUSES, dueFollowUps, listApplications, upsertApplication } from "@/lib/applications";
import { z } from "zod";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return privateJson({ applications: await listApplications(viewer.sub), followUps: await dueFollowUps(viewer.sub) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const parsed = z
    .object({
      id: z.string().optional(),
      jobId: z.string().optional(),
      title: z.string().trim().min(1).max(200),
      company: z.string().max(200).optional(),
      location: z.string().max(200).optional(),
      url: z.string().max(500).optional(),
      description: z.string().max(20000).optional(),
      status: z.enum(APPLICATION_STATUSES).optional(),
      notes: z.string().max(4000).optional(),
      appliedAt: z.string().nullable().optional(),
      followUpAt: z.string().nullable().optional(),
      resumeId: z.string().nullable().optional(),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter a job title." }, 400);
  const saved = await upsertApplication(viewer.sub, {
    id: parsed.data.id ?? undefined,
    jobId: parsed.data.jobId ?? "",
    title: parsed.data.title,
    company: parsed.data.company ?? "",
    location: parsed.data.location ?? "",
    url: parsed.data.url ?? "",
    description: parsed.data.description ?? "",
    status: parsed.data.status ?? "saved",
    notes: parsed.data.notes ?? "",
    appliedAt: parsed.data.appliedAt ?? null,
    followUpAt: parsed.data.followUpAt ?? null,
    resumeId: parsed.data.resumeId ?? null,
    createdAt: "",
    updatedAt: "",
  });
  return privateJson({ application: saved });
}
