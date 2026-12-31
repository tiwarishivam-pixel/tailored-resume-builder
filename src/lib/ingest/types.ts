import type { Profile } from "../schema";

export const CONNECTOR_IDS = [
  "resume",
  "github",
  "linkedin",
  "website",
  "public",
  "interview",
  "notion",
  "drive",
  "slack",
] as const;

export type ConnectorId = (typeof CONNECTOR_IDS)[number];

export type FactStatus = "suggested" | "verified" | "rejected";

export type Provenance = {
  source: ConnectorId | "form";
  sourceRef: string;
  confidence: number;
};

export type FactKind =
  | "contact"
  | "summary"
  | "education"
  | "experience"
  | "project"
  | "skill"
  | "achievement"
  | "certification"
  | "extra";

export type ProfileFact = {
  id: string;
  kind: FactKind;
  label: string;
  payload: Record<string, unknown>;
  provenance: Provenance[];
  confidence: number;
  status: FactStatus;
};

export type ProfileConflict = {
  id: string;
  field: string;
  leftFactId: string;
  rightFactId: string;
  detail: string;
  status: "open" | "resolved";
};

export type RawDocument = {
  connector: ConnectorId;
  sourceRef: string;
  text: string;
  structured?: Record<string, unknown>;
};

export type ConnectorInfo = {
  id: ConnectorId;
  name: string;
  description: string;
  scopes: string[];
  status: "ready" | "demo" | "coming" | "off";
  connected: boolean;
};

export type InterviewQuestion = {
  id: string;
  prompt: string;
  field: string;
};

export type ReviewState = {
  facts: ProfileFact[];
  conflicts: ProfileConflict[];
  questions: InterviewQuestion[];
  verifiedProfile: Profile;
};
