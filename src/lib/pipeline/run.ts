import { lintCoverLetter, lintResume } from "../ai-tell";
import { repairProvenance } from "../fabrication";
import { keywordReport } from "../keywords";
import { analyzeJobDescription, tailorResume, writeCoverLetter } from "../llm";
import { fitOnePage } from "../fit";
import type { Profile, SectionId, TailoredResume } from "../schema";
import { filterProfileForJd } from "../ingest/filter";
import { conservativeResume } from "./conservative";
import { criticPassed, judgeResume } from "./critic";
import { mapEvidence } from "./evidence";
import { runGates } from "./gates";
import { repairGrammar } from "./grammar";
import { repairHumanLikeness } from "../human-likeness";
import { validateJobDescription } from "./jd-guard";
import { mirrorJdVocabulary } from "./mirror";
import { applyPlan, applySelection, planResume } from "./plan";
import type { GateResult, PipelineResult } from "./types";
import { scanResume } from "../recruiter-scan";
import { applyOutcomeToPlan, preferBulletStyle, type OutcomeInsight } from "../outcome-learn";
import { llmMode } from "../llm/provider";
import { addUsage, estimateTokens } from "../llm/usage";

const MAX_REPAIRS = 3;

function allPass(gates: GateResult[]): boolean {
  return gates.every((gate) => gate.ok);
}

function emptyResult(rejected: string): PipelineResult {
  return {
    ok: false,
    rejected,
    usedFallback: false,
    fallbackNotes: [],
    analysis: null,
    evidence: null,
    plan: null,
    resume: null,
    gates: [],
    fabrication: null,
    aiTell: null,
    critic: null,
    matchScore: 0,
    coveredKeywords: [],
    missingKeywords: [],
    sectionOrder: [],
    hiddenSections: [],
    templateId: "",
    templateReason: "",
    pageCount: 0,
  };
}

async function renderAndGate(
  profile: Profile,
  analysis: NonNullable<PipelineResult["analysis"]>,
  evidence: NonNullable<PipelineResult["evidence"]>,
  resume: TailoredResume,
  sectionOrder: SectionId[],
  hiddenSections: SectionId[],
  templateId: string,
  paper?: "a4" | "letter",
) {
  const linted = lintResume(resume);
  const cleaned = repairHumanLikeness(repairGrammar(linted.resume));
  const fit = await fitOnePage({ resume: cleaned, templateId, sectionOrder, hiddenSections, paper });
  const checked = await runGates({
    profile,
    analysis,
    evidence,
    resume: fit.resume,
    render: fit.render,
    sectionOrder,
    hiddenSections,
  });
  return { fit, checked };
}

export async function runPipeline(
  inputProfile: Profile,
  jdText: string,
  options?: {
    emphasis?: string;
    paper?: "a4" | "letter";
    selectedIds?: string[];
    outcomeInsight?: OutcomeInsight;
    onProgress?: (step: "read" | "pick" | "write" | "facts" | "fit" | "render") => void;
  },
): Promise<PipelineResult> {
  let profile = inputProfile;
  const guard = validateJobDescription(jdText);
  if (!guard.ok) return emptyResult(guard.reason);

  const stageMs: Record<string, number> = {};
  const mark = (name: string, started: number) => {
    stageMs[name] = Date.now() - started;
  };
  options?.onProgress?.("read");
  let started = Date.now();
  const analysis = await analyzeJobDescription(jdText);
  mark("analyze", started);
  if (!analysis.atsKeywords?.length) analysis.atsKeywords = analysis.keywords;
  profile = filterProfileForJd(profile, analysis);
  options?.onProgress?.("pick");
  started = Date.now();
  const evidence = await mapEvidence(profile, analysis);
  const planned = await planResume(profile, analysis, evidence);
  mark("plan", started);
  const weighted = options?.outcomeInsight ? applyOutcomeToPlan(planned, options.outcomeInsight) : planned;
  const plan = options?.selectedIds?.length ? applySelection(weighted, options.selectedIds, profile) : weighted;
  const sectionOrder = plan.template.sectionOrder;
  const hiddenSections = plan.template.hiddenSections;
  const templateId = plan.template.templateId;

  const writingJd = options?.emphasis
    ? `${jdText}\n\nEmphasis for this version: ${options.emphasis}. Use only facts already in the profile.`
    : jdText;
  options?.onProgress?.("write");
  started = Date.now();
  let resume = repairProvenance(
    profile,
    mirrorJdVocabulary(
      profile,
      analysis,
      preferBulletStyle(applyPlan(await tailorResume(profile, analysis, writingJd), plan), options?.outcomeInsight?.bulletStyle ?? null),
      jdText,
    ),
  );
  mark("write", started);
  options?.onProgress?.("facts");
  started = Date.now();
  let rendered = await renderAndGate(profile, analysis, evidence, resume, sectionOrder, hiddenSections, templateId, options?.paper);
  mark("gate", started);
  options?.onProgress?.("fit");
  options?.onProgress?.("render");
  let critic = await judgeResume(profile, analysis, rendered.fit.resume, rendered.checked.gates);
  let repairs = 0;

  while ((!allPass(rendered.checked.gates) || !criticPassed(critic)) && repairs < MAX_REPAIRS) {
    repairs += 1;
    resume = repairFromGates(profile, analysis, rendered.fit.resume, rendered.checked.gates);
    rendered = await renderAndGate(profile, analysis, evidence, resume, sectionOrder, hiddenSections, templateId, options?.paper);
    critic = await judgeResume(profile, analysis, rendered.fit.resume, rendered.checked.gates);
  }

  let usedFallback = false;
  const fallbackNotes: string[] = [];
  if (!allPass(rendered.checked.gates) || !criticPassed(critic)) {
    usedFallback = true;
    fallbackNotes.push(
      "The tailored draft failed a quality gate, so this version keeps your original wording.",
    );
    if (evidence.gaps.length) {
      fallbackNotes.push(`Not claimed because the profile has no evidence: ${evidence.gaps.slice(0, 6).join(", ")}.`);
    }
    resume = applyPlan(conservativeResume(profile, analysis), plan);
    rendered = await renderAndGate(profile, analysis, evidence, resume, sectionOrder, hiddenSections, templateId, options?.paper);
    critic = await judgeResume(profile, analysis, rendered.fit.resume, rendered.checked.gates);
  }

  const keywords = keywordReport(analysis, rendered.fit.resume);
  const recruiterScan = scanResume(rendered.fit.resume, analysis, sectionOrder, hiddenSections);
  if (llmMode() === "demo") {
    addUsage(estimateTokens(`${jdText}\n${JSON.stringify(profile)}`), estimateTokens(JSON.stringify(rendered.fit.resume)));
  }
  return {
    ok: allPass(rendered.checked.gates),
    usedFallback,
    fallbackNotes,
    analysis,
    evidence,
    plan,
    resume: rendered.fit.resume,
    gates: rendered.checked.gates,
    fabrication: null,
    aiTell: rendered.checked.aiTell,
    critic,
    matchScore: keywords.score,
    coveredKeywords: keywords.covered,
    missingKeywords: keywords.missing,
    sectionOrder,
    hiddenSections,
    templateId,
    templateReason: plan.template.reason,
    pageCount: rendered.fit.render.pageCount,
    pdfBase64: rendered.fit.render.pdf.toString("base64"),
    svg: rendered.fit.render.svg,
    recruiterScan,
    outcomeInsight: options?.outcomeInsight?.insight,
    repairs,
    stageMs,
  };
}

function repairFromGates(
  profile: Profile,
  analysis: NonNullable<PipelineResult["analysis"]>,
  resume: TailoredResume,
  gates: GateResult[],
): TailoredResume {
  const failing = new Set(gates.filter((gate) => !gate.ok).map((gate) => gate.id));
  if (failing.has("fabrication") || failing.has("schema") || failing.has("grammar") || failing.has("ai-tell")) {
    return conservativeResume(profile, analysis);
  }
  if (failing.has("human")) return repairHumanLikeness(resume);
  return resume;
}

export async function safeCoverLetter(profile: Profile, result: PipelineResult): Promise<string> {
  if (!result.analysis || !result.resume) return "";
  const letter = await writeCoverLetter(profile, result.analysis, result.resume);
  return lintCoverLetter(letter).text;
}
