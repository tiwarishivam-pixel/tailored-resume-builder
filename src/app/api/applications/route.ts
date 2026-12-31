import { requireViewer, privateJson } from "@/lib/auth";
import { APPLICATION_STATUSES, dueFollowUps, listApplications, upsertApplication } from "@/lib/applications";
import { APPLICATION_OUTCOMES, callbackStats, dueForFollowUp, followUpDraft } from "@/lib/follow-up";
import { getGenerationProfile } from "@/lib/ingest/store";
import { getProfile, getResume, listResumes, updateResume } from "@/lib/store";
import { z } from "zod";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const applications = await listApplications(viewer.sub);
  const resumes = await listResumes(viewer.sub);
  const byId = new Map(resumes.map((resume) => [resume.id, resume]));
  const stats = callbackStats(
    applications.map((item) => {
      const resume = item.resumeId ? byId.get(item.resumeId) : undefined;
      return {
        templateId: resume?.templateId || "unlinked",
        resumeId: item.resumeId || "",
        resumeTitle: resume?.title || item.title,
        outcome: item.outcome,
      };
    }),
  );
  const profile = (await getGenerationProfile(viewer.sub)).contact.fullName
    ? await getGenerationProfile(viewer.sub)
    : await getProfile(viewer.sub);
  const drafts = applications
    .filter((item) => dueForFollowUp(item.appliedAt, item.outcome))
    .map((item) => ({
      id: item.id,
      title: item.title,
      company: item.company,
      draft: followUpDraft({ title: item.title, company: item.company, name: profile.contact.fullName }),
    }));
  return privateJson({
    applications,
    followUps: await dueFollowUps(viewer.sub),
    stats,
    drafts,
  });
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
      outcome: z.enum(APPLICATION_OUTCOMES).or(z.literal("")).optional(),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return privateJson({ error: "Enter a job title." }, 400);
  const outcome = parsed.data.outcome ?? "";
  const statusFromOutcome =
    outcome === "interview" || outcome === "offer" || outcome === "rejected" ? outcome : parsed.data.status;
  const saved = await upsertApplication(viewer.sub, {
    id: parsed.data.id ?? undefined,
    jobId: parsed.data.jobId ?? "",
    title: parsed.data.title,
    company: parsed.data.company ?? "",
    location: parsed.data.location ?? "",
    url: parsed.data.url ?? "",
    description: parsed.data.description ?? "",
    status: statusFromOutcome ?? "saved",
    notes: parsed.data.notes ?? "",
    appliedAt: parsed.data.appliedAt ?? null,
    followUpAt: parsed.data.followUpAt ?? null,
    resumeId: parsed.data.resumeId ?? null,
    outcome,
    createdAt: "",
    updatedAt: "",
  });
  if (saved.resumeId && outcome) {
    const resume = await getResume(viewer.sub, saved.resumeId);
    if (resume) {
      await updateResume(viewer.sub, saved.resumeId, {
        outcome: outcome === "rejected" || outcome === "no_reply" ? "no_callback" : "callback",
      });
    }
  }
  return privateJson({ application: saved });
}
