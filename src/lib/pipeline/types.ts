import type { AiTellReport } from "../ai-tell";
import type {
  FabricationReport,
  JdAnalysis,
  Profile,
  SectionId,
  TailoredResume,
  TemplateRecommendation,
} from "../schema";

export type GateId =
  | "schema"
  | "fabrication"
  | "jd-alignment"
  | "ai-tell"
  | "grammar"
  | "human"
  | "render"
  | "ats";

export type GateResult = {
  id: GateId;
  label: string;
  ok: boolean;
  detail: string;
};

export type EvidenceLink = {
  requirement: string;
  kind: "must" | "nice";
  evidenceIds: string[];
  gap: boolean;
};

export type EvidenceMap = {
  links: EvidenceLink[];
  gaps: string[];
  coveredMust: string[];
};

export type PlanChoice = {
  id: string;
  kind: "experience" | "project";
  label: string;
  reason: string;
  score: number;
};

export type ResumePlan = {
  template: TemplateRecommendation;
  selectedExperienceIds: string[];
  selectedProjectIds: string[];
  selectedBulletBudget: number;
  choices: PlanChoice[];
  alternates: PlanChoice[];
};

export type CriticScore = {
  relevance: number;
  specificity: number;
  clarity: number;
  professionalism: number;
  humanTone: number;
  average: number;
  notes: string[];
};

export type PipelineResult = {
  ok: boolean;
  rejected?: string;
  usedFallback: boolean;
  fallbackNotes: string[];
  analysis: JdAnalysis | null;
  evidence: EvidenceMap | null;
  plan: ResumePlan | null;
  resume: TailoredResume | null;
  gates: GateResult[];
  fabrication: FabricationReport | null;
  aiTell: AiTellReport | null;
  critic: CriticScore | null;
  matchScore: number;
  coveredKeywords: string[];
  missingKeywords: string[];
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
  templateId: string;
  templateReason: string;
  pageCount: number;
  pdfBase64?: string;
  svg?: string;
  recruiterScan?: {
    score: number;
    roleVisible: boolean;
    skillsVisible: boolean;
    proofVisible: boolean;
    fixes: string[];
  };
  outcomeInsight?: string;
  repairs?: number;
  stageMs?: Record<string, number>;
};

export type PipelineInput = {
  profile: Profile;
  jdText: string;
  jobUrl?: string;
};
