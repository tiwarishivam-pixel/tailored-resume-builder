import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { fetchJobDescription } from "./fetch-jd";
import { parseResumeText } from "./llm";
import { runPipeline } from "./pipeline/run";
import { extractResumeText } from "./parse-upload";
import type { Profile } from "./schema";

export type TryPreview = {
  token: string;
  title: string;
  company: string;
  matchScore: number;
  svg: string;
  pdf: Buffer;
  downloads: number;
  createdAt: number;
};

const TTL_MS = 30 * 60 * 1000;
const MAX_DOWNLOADS = 1;
const store = new Map<string, TryPreview>();

function prune() {
  const now = Date.now();
  for (const [token, item] of store) {
    if (now - item.createdAt > TTL_MS) store.delete(token);
  }
}

export async function watermarkPdf(pdf: Buffer): Promise<Buffer> {
  const doc = await PDFDocument.load(pdf);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.drawText("OneSheet preview", {
      x: width * 0.16,
      y: height * 0.42,
      size: 34,
      font,
      color: rgb(0.55, 0.55, 0.55),
      opacity: 0.28,
      rotate: degrees(32),
    });
    page.drawText("Sign up to save an unmarked copy", {
      x: 36,
      y: 22,
      size: 9,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
  }
  return Buffer.from(await doc.save());
}

export async function resumeTextFromInput(input: { file?: File | null; resumeText?: string }): Promise<string> {
  if (input.file && input.file.size > 0) return extractResumeText(input.file);
  const text = input.resumeText?.trim() ?? "";
  if (text.length < 40) throw new Error("Upload a PDF or DOCX, or paste at least a short resume.");
  return text.slice(0, 20000);
}

export async function jobTextFromInput(input: { jdText?: string; jobUrl?: string }): Promise<string> {
  const pasted = input.jdText?.trim() ?? "";
  if (pasted.length >= 80) return pasted.slice(0, 20000);
  const url = input.jobUrl?.trim() ?? "";
  if (!url) throw new Error("Paste a job description or a public job link.");
  const page = await fetchJobDescription(url);
  return page.text;
}

export async function buildTryPreview(resumeText: string, jdText: string): Promise<TryPreview> {
  const profile: Profile = await parseResumeText(resumeText);
  if (!profile.contact.fullName.trim()) {
    profile.contact.fullName = "Candidate";
  }
  const result = await runPipeline(profile, jdText);
  if (result.rejected) throw new Error(result.rejected);
  if (!result.ok || !result.resume) throw new Error("The resume did not pass the quality gates. Try a fuller job description.");
  const { fitOnePage } = await import("./fit");
  const fit = await fitOnePage({
    resume: result.resume,
    templateId: result.templateId,
    sectionOrder: result.sectionOrder,
    hiddenSections: result.hiddenSections,
  });
  const pdf = await watermarkPdf(fit.render.pdf);
  prune();
  const token = `try_${Math.random().toString(36).slice(2, 12)}`;
  const preview: TryPreview = {
    token,
    title: result.analysis?.title || "Tailored resume",
    company: result.analysis?.company || "",
    matchScore: result.matchScore,
    svg: fit.render.svg,
    pdf,
    downloads: 0,
    createdAt: Date.now(),
  };
  store.set(token, preview);
  return preview;
}

export function getTryPreview(token: string): TryPreview | null {
  prune();
  return store.get(token) ?? null;
}

export function takeTryDownload(token: string): { pdf: Buffer; title: string } | { error: string; status: number } {
  const preview = getTryPreview(token);
  if (!preview) return { error: "That preview expired. Try again, or sign up to save your work.", status: 404 };
  if (preview.downloads >= MAX_DOWNLOADS) {
    return { error: "This free preview download was already used. Sign up to save and download again.", status: 403 };
  }
  preview.downloads += 1;
  return { pdf: preview.pdf, title: preview.title };
}
