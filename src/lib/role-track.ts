export const ROLE_TRACKS = ["tech", "product", "business", "student"] as const;
export type RoleTrack = (typeof ROLE_TRACKS)[number];

export const ROLE_TRACK_LABELS: Record<RoleTrack, string> = {
  tech: "Tech",
  product: "Product and Design",
  business: "Business and Ops",
  student: "Student or Fresher",
};

export function parseRoleTrack(value: unknown): RoleTrack {
  return ROLE_TRACKS.includes(value as RoleTrack) ? (value as RoleTrack) : "tech";
}

export function optionalRoleTrack(value: unknown): RoleTrack | null {
  return ROLE_TRACKS.includes(value as RoleTrack) ? (value as RoleTrack) : null;
}

export function trackSampleKey(track: RoleTrack): "fresher" | "experienced" | "marketing" {
  if (track === "business") return "marketing";
  if (track === "student") return "fresher";
  if (track === "product") return "experienced";
  return "fresher";
}

export function trackTemplateId(track: RoleTrack): string {
  if (track === "product") return "design-ats";
  if (track === "business") return "business-impact";
  if (track === "student") return "fresher-campus";
  return "technical-github";
}

export function trackJobRole(track: RoleTrack): string {
  if (track === "product") return "product";
  if (track === "business") return "operations";
  if (track === "student") return "intern";
  return "software";
}

export function trackChatPrompt(track: RoleTrack): string {
  if (track === "product") {
    return "This user is on the Product and Design track. Prefer product, design, and research roles, and talk about case studies and shipped product work.";
  }
  if (track === "business") {
    return "This user is on the Business and Ops track. Prefer marketing, sales, operations, and analyst roles, and talk about outcomes and process.";
  }
  if (track === "student") {
    return "This user is on the Student or Fresher track. Prefer internships and new-grad roles, and use projects, coursework, and campus work as proof.";
  }
  return "This user is on the Tech track. Prefer software, data, and engineering roles, and talk about projects, stack, and shipped systems.";
}

export function trackIsFresher(track: RoleTrack): boolean {
  return track === "student";
}
