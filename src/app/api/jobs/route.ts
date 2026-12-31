import { requireViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile } from "@/lib/ingest/store";
import { rankJobs } from "@/lib/jobs/rank";
import { searchJobs } from "@/lib/jobs/search";
import type { JobFilters } from "@/lib/jobs/types";
import { getPrefs } from "@/lib/prefs";
import { optionalRoleTrack, trackIsFresher, trackJobRole } from "@/lib/role-track";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as JobFilters;
  const profile = await getGenerationProfile(viewer.sub);
  const track = optionalRoleTrack((await getPrefs(viewer.sub)).roleTrack);
  const found = await searchJobs({
    query: body.query,
    role: body.role || (track ? trackJobRole(track) : undefined),
    location: body.location,
    remote: body.remote === true,
    fresher: body.fresher === true || (track ? trackIsFresher(track) : false),
    salaryMin: typeof body.salaryMin === "number" ? body.salaryMin : undefined,
  });
  const jobs = rankJobs(profile, found.jobs, body);
  return privateJson({
    mode: found.mode,
    sources: found.sources,
    jobs,
    aggregators: found.aggregators,
    boardCount: found.boardCount,
  });
}
