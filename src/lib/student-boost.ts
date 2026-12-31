import { newId, type Profile } from "./schema";

export const STUDENT_BOOST_QUESTIONS = [
  {
    id: "coursework",
    prompt: "Which courses should a recruiter know about?",
  },
  {
    id: "hackathon",
    prompt: "Any hackathon or competition? What did you build, and did you place?",
  },
  {
    id: "capstone",
    prompt: "Describe a college or capstone project. Add a number if you have one, such as users or time saved.",
  },
  {
    id: "leadership",
    prompt: "Any certification or leadership role you can stand behind?",
  },
] as const;

export type StudentBoostAnswers = Partial<Record<(typeof STUDENT_BOOST_QUESTIONS)[number]["id"], string>>;

export function needsStudentBoost(profile: Profile): boolean {
  return profile.experience.length + profile.projects.length < 2;
}

export function applyStudentBoost(profile: Profile, answers: StudentBoostAnswers): Profile {
  const next: Profile = {
    ...profile,
    education: profile.education.map((item) => ({ ...item, highlights: [...item.highlights] })),
    projects: [...profile.projects],
    achievements: [...profile.achievements],
    certifications: [...profile.certifications],
  };

  const coursework = answers.coursework?.trim() ?? "";
  if (coursework) {
    if (next.education[0]) {
      const line = `Coursework: ${coursework}`;
      if (!next.education[0].highlights.includes(line)) next.education[0].highlights.push(line);
    } else {
      next.education.push({
        id: newId("edu"),
        school: "",
        degree: "",
        field: "",
        start: "",
        end: "",
        gpa: "",
        location: "",
        highlights: [`Coursework: ${coursework}`],
      });
    }
  }

  const hackathon = answers.hackathon?.trim() ?? "";
  if (hackathon) {
    next.achievements.push({
      id: newId("ach"),
      title: "Hackathon or competition",
      date: "",
      description: hackathon,
    });
  }

  const capstone = answers.capstone?.trim() ?? "";
  if (capstone) {
    next.projects.push({
      id: newId("proj"),
      name: "College project",
      role: "Student",
      start: "",
      end: "",
      url: "",
      tech: [],
      bullets: [capstone],
    });
  }

  const leadership = answers.leadership?.trim() ?? "";
  if (leadership) {
    if (/certif/i.test(leadership)) {
      next.certifications.push({
        id: newId("cert"),
        name: leadership,
        issuer: "",
        date: "",
      });
    } else {
      next.achievements.push({
        id: newId("ach"),
        title: "Leadership",
        date: "",
        description: leadership,
      });
    }
  }

  return next;
}
