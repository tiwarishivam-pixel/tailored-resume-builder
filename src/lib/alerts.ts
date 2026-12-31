import { sql } from "./db";
import { newId } from "./auth/tokens";
import { getGenerationProfile } from "./ingest/store";
import { rankJobs } from "./jobs/rank";
import { searchJobs } from "./jobs/search";
import { sendMail } from "./auth/mail";
import { getUserById } from "./auth/users";

export async function listSearches(owner: string) {
  return sql<Record<string, unknown>>("select * from saved_searches where owner_sub = $1 order by created_at desc", [owner]);
}

export async function saveSearch(
  owner: string,
  input: { name: string; role: string; location: string; remote: boolean; fresher: boolean; minScore: number },
) {
  const id = newId("sch");
  await sql(
    `insert into saved_searches (id, owner_sub, name, role, location, remote, fresher, min_score)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, owner, input.name, input.role, input.location, input.remote, input.fresher, input.minScore],
  );
  return id;
}

export async function deleteSearch(owner: string, id: string) {
  await sql("delete from saved_searches where owner_sub = $1 and id = $2", [owner, id]);
}

export async function addNotification(owner: string, input: { kind: string; title: string; body: string; href: string }) {
  await sql(
    `insert into notifications (id, owner_sub, kind, title, body, href) values ($1,$2,$3,$4,$5,$6)`,
    [newId("ntf"), owner, input.kind, input.title, input.body, input.href],
  );
}

export async function listNotifications(owner: string) {
  return sql(
    "select id, kind, title, body, href, read_at, created_at from notifications where owner_sub = $1 order by created_at desc limit 40",
    [owner],
  );
}

export async function runJobAlerts(): Promise<{ users: number; notices: number }> {
  const searches = await sql<Record<string, unknown>>("select * from saved_searches");
  let notices = 0;
  const owners = new Set<string>();
  for (const search of searches) {
    const owner = String(search.owner_sub);
    owners.add(owner);
    const profile = await getGenerationProfile(owner);
    const found = await searchJobs({
      role: String(search.role ?? ""),
      location: String(search.location ?? ""),
      remote: Boolean(search.remote),
      fresher: Boolean(search.fresher),
    });
    const ranked = rankJobs(profile, found.jobs).filter((job) => job.matchScore >= Number(search.min_score ?? 60));
    for (const job of ranked.slice(0, 5)) {
      await addNotification(owner, {
        kind: "job_alert",
        title: `${job.title} at ${job.company}`,
        body: `${job.matchScore}% match for ${String(search.name)}`,
        href: "/jobs",
      });
      notices += 1;
    }
    const user = await getUserById(owner);
    if (user && ranked.length) {
      await sendMail({
        userId: owner,
        email: user.email,
        subject: `OneSheet job digest: ${String(search.name)}`,
        body: ranked
          .slice(0, 5)
          .map((job) => `${job.title} at ${job.company} (${job.matchScore}%): ${job.url}`)
          .join("\n"),
      });
    }
  }
  return { users: owners.size, notices };
}
