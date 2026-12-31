import { requireViewer, privateJson } from "@/lib/auth";
import { getGenerationProfile, markProfileVerified } from "@/lib/ingest/store";
import { applyStudentBoost, needsStudentBoost, STUDENT_BOOST_QUESTIONS, type StudentBoostAnswers } from "@/lib/student-boost";
import { getProfile } from "@/lib/store";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const generated = await getGenerationProfile(viewer.sub);
  const profile = generated.contact.fullName ? generated : await getProfile(viewer.sub);
  return privateJson({
    needed: needsStudentBoost(profile),
    questions: STUDENT_BOOST_QUESTIONS,
  });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { answers?: StudentBoostAnswers; skip?: boolean };
  const generated = await getGenerationProfile(viewer.sub);
  const current = generated.contact.fullName ? generated : await getProfile(viewer.sub);
  if (body.skip) return privateJson({ profile: current, skipped: true });
  const answers = body.answers ?? {};
  const next = applyStudentBoost(current, answers);
  await markProfileVerified(viewer.sub, next);
  return privateJson({ profile: next, needed: needsStudentBoost(next) });
}
