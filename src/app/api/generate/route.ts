import { requireViewer, privateJson } from "@/lib/auth";
import { runPipeline, safeCoverLetter } from "@/lib/pipeline/run";
import { profileSchema } from "@/lib/schema";
import { filterProfileForJd } from "@/lib/ingest/filter";
import { getGenerationProfile, markProfileVerified } from "@/lib/ingest/store";
import { insertResume } from "@/lib/store";
import { analyzeJobDescription } from "@/lib/llm";
import { writeLetter } from "@/lib/letters";
import { enforceLlmQuota } from "@/lib/llm/quota";
import { parsePaperSize } from "@/lib/paper";
import { progressEvent, type GenerateStepId } from "@/lib/generate-progress";
import { runWithCacheOwner } from "@/lib/pipeline/cache";
import { outcomeInsightFor, trackFromRole } from "@/lib/outcome-learn";
import { getPrefs } from "@/lib/prefs";
import { currentUsage, runWithUsage } from "@/lib/llm/usage";
import { recordGenerationMetric } from "@/lib/telemetry";
import { scoreResume } from "@/lib/scorecard";

export const maxDuration = 60;

async function generateResume(
  request: Request,
  onProgress?: (step: GenerateStepId) => void,
): Promise<Response> {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const limited = await enforceLlmQuota(request, viewer.sub);
  if (limited) return limited;
  const body = (await request.json()) as {
    jdText?: string;
    jobUrl?: string;
    profile?: unknown;
    paperSize?: string;
    selectedIds?: string[];
    stream?: boolean;
  };
  const profile = body.profile ? profileSchema.parse(body.profile) : await getGenerationProfile(viewer.sub);
  if (body.profile) await markProfileVerified(viewer.sub, profile);
  if (!profile.contact.fullName) {
    return privateJson({ error: "Save a profile with your name first, then verify imported facts." }, 400);
  }
  const jdText = body.jdText?.trim() ?? "";
  return runWithCacheOwner(viewer.sub, () =>
    runWithUsage(async () => {
      const analysis = await analyzeJobDescription(jdText).catch(() => null);
      const scoped = analysis ? filterProfileForJd(profile, analysis) : profile;
      const paperSize = parsePaperSize(body.paperSize, jdText);
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.filter((id) => typeof id === "string").slice(0, 4) : undefined;
      const prefs = await getPrefs(viewer.sub);
      const insight = analysis
        ? await outcomeInsightFor(viewer.sub, trackFromRole(analysis, { ...profile, roleTrack: profile.roleTrack ?? (prefs.roleTrack as typeof profile.roleTrack) }))
        : undefined;
      const result = await runPipeline(scoped, jdText, { paper: paperSize, selectedIds, onProgress, outcomeInsight: insight });
      (result as { paperSize?: string }).paperSize = paperSize;
      const usage = currentUsage();
      const card =
        result.resume && result.analysis
          ? await scoreResume({
              profile: scoped,
              analysis: result.analysis,
              resume: result.resume,
              pageCount: result.pageCount,
              pdf: result.pdfBase64 ? Buffer.from(result.pdfBase64, "base64") : undefined,
              sectionOrder: result.sectionOrder,
              hiddenSections: result.hiddenSections,
            }).catch(() => null)
          : null;
      await recordGenerationMetric({
        ownerSub: viewer.sub,
        tokensIn: usage.input,
        tokensOut: usage.output,
        latencyMs: result.stageMs ?? {},
        repairCount: result.repairs ?? 0,
        gateFailures: result.gates.filter((gate) => !gate.ok).map((gate) => gate.id),
        scores: {
          match: result.matchScore,
          scan: result.recruiterScan?.score ?? 0,
          average: card?.average ?? 0,
        },
      }).catch(() => undefined);
      if (result.rejected) return privateJson({ error: result.rejected }, 400);
      if (!result.ok || !result.resume) {
        return privateJson({ error: "The resume did not pass the quality gates.", result }, 422);
      }
      const id = `r_${Math.random().toString(36).slice(2, 10)}`;
      const coverLetter = await safeCoverLetter(profile, result);
      const recruiterMessage = result.analysis ? await writeLetter("recruiter", profile, result.analysis) : "";
      const hiringMessage = result.analysis ? await writeLetter("hiring_manager", profile, result.analysis) : "";
      await insertResume(viewer.sub, {
        id,
        title: result.analysis?.title || "Tailored resume",
        company: result.analysis?.company || "",
        jobUrl: body.jobUrl?.trim() || "",
        jdText,
        result,
        coverLetter,
        recruiterMessage,
        hiringMessage,
      });
      return privateJson({
        id,
        result: { ...result, pdfBase64: undefined, svg: undefined },
        coverLetter,
        recruiterMessage,
        hiringMessage,
      });
    }),
  );
}

export async function POST(request: Request) {
  const wantsStream = (request.headers.get("accept") ?? "").includes("text/event-stream");
  if (!wantsStream) return generateResume(request);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      try {
        const response = await generateResume(request, (step) => send({ type: "progress", ...progressEvent(step) }));
        const data = await response.json();
        if (!response.ok) send({ type: "error", error: data.error ?? "Could not generate a resume.", status: response.status });
        else send({ type: "done", ...data });
      } catch (error) {
        send({ type: "error", error: error instanceof Error ? error.message : "Could not generate a resume." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
    },
  });
}
