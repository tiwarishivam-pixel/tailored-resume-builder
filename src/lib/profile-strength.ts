import type { Profile } from "./schema";

export function profileStrength(profile: Profile): { score: number; label: string } {
  let score = 0;
  if (profile.contact.fullName.trim()) score += 15;
  if (profile.contact.email.trim()) score += 10;
  if (profile.contact.location.trim()) score += 5;
  if (profile.summary.trim()) score += 15;
  if (profile.education.length) score += 15;
  if (profile.experience.length) score += 15;
  if (profile.projects.length) score += 10;
  if (profile.skills.some((group) => group.items.length)) score += 10;
  if (profile.achievements.length || profile.certifications.length) score += 5;
  const bounded = Math.max(0, Math.min(100, score));
  const label = bounded >= 85 ? "Strong" : bounded >= 55 ? "Good" : bounded > 0 ? "Getting started" : "Not started";
  return { score: bounded, label };
}
