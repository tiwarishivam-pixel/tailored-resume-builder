import { listFacts, markProfileVerified } from "./ingest/store";
import { SAMPLE_PROFILES } from "./samples";
import { getProfile } from "./store";

export const DEMO_OWNER = "user:dev";

export async function seedDemoProfile(): Promise<void> {
  const profile = await getProfile(DEMO_OWNER);
  const facts = await listFacts(DEMO_OWNER);
  const verified = facts.some((fact) => fact.status === "verified");
  if (profile.contact.fullName && verified) return;
  if (profile.contact.fullName && (profile.experience.length > 0 || profile.projects.length > 0)) {
    await markProfileVerified(DEMO_OWNER, profile);
    return;
  }
  await markProfileVerified(DEMO_OWNER, SAMPLE_PROFILES.fresher.profile);
}
