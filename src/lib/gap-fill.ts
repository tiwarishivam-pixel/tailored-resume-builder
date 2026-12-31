import { newId, type Profile } from "./schema";

const RESOURCES: Record<string, { title: string; url: string }> = {
  kubernetes: { title: "Kubernetes basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
  react: { title: "React docs", url: "https://react.dev/learn" },
  typescript: { title: "TypeScript handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html" },
  sql: { title: "PostgreSQL tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" },
  python: { title: "Python tutorial", url: "https://docs.python.org/3/tutorial/" },
  go: { title: "A Tour of Go", url: "https://go.dev/tour/" },
  aws: { title: "AWS getting started", url: "https://aws.amazon.com/getting-started/" },
  docker: { title: "Docker get started", url: "https://docs.docker.com/get-started/" },
};

export function learningResource(skill: string): { title: string; url: string } {
  const key = skill.trim().toLowerCase();
  return RESOURCES[key] ?? { title: `Learn ${skill}`, url: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(skill)}` };
}

export function recordSkillExperience(profile: Profile, skill: string, answer: string): Profile {
  const text = answer.trim();
  const next: Profile = {
    ...profile,
    skills: profile.skills.map((group) => ({ ...group, items: [...group.items] })),
    projects: [...profile.projects],
  };
  const already = next.skills.some((group) => group.items.some((item) => item.toLowerCase() === skill.toLowerCase()));
  if (!already) {
    if (next.skills[0]) next.skills[0].items.push(skill);
    else next.skills.push({ id: newId("sk"), category: "Skills", items: [skill] });
  }
  next.projects.push({
    id: newId("proj"),
    name: `${skill} experience`,
    role: "",
    start: "",
    end: "",
    url: "",
    tech: [skill],
    bullets: [text],
  });
  return next;
}
