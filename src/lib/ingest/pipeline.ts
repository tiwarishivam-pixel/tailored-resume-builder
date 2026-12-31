import { extractFacts } from "./extract";
import { gapQuestions } from "./interview";
import { mergeFacts, profileFromFacts } from "./merge";
import { listConflicts, listFacts, replaceConflicts, replaceFacts, saveConnector, syncVerifiedProfile } from "./store";
import type { ConnectorId, RawDocument, ReviewState } from "./types";

export async function ingestDocument(owner: string, doc: RawDocument): Promise<ReviewState> {
  const incoming = await extractFacts(doc);
  const existing = await listFacts(owner);
  const merged = mergeFacts(existing, incoming);
  await replaceFacts(owner, merged.facts);
  const conflicts = [...(await listConflicts(owner)), ...merged.conflicts];
  await replaceConflicts(owner, conflicts);
  await saveConnector(owner, doc.connector, { status: "connected", meta: { sourceRef: doc.sourceRef } });
  const verifiedProfile = await syncVerifiedProfile(owner);
  return {
    facts: merged.facts,
    conflicts,
    questions: gapQuestions(profileFromFacts(merged.facts), merged.facts),
    verifiedProfile,
  };
}

export async function reviewState(owner: string): Promise<ReviewState> {
  const facts = await listFacts(owner);
  const conflicts = await listConflicts(owner);
  const verifiedProfile = profileFromFacts(facts);
  return {
    facts,
    conflicts,
    questions: gapQuestions(verifiedProfile, facts),
    verifiedProfile,
  };
}

export function assertConnector(id: string): ConnectorId {
  const allowed: ConnectorId[] = ["resume", "github", "linkedin", "website", "public", "interview", "notion", "drive", "slack"];
  if (!allowed.includes(id as ConnectorId)) throw new Error("Unknown connector.");
  return id as ConnectorId;
}
