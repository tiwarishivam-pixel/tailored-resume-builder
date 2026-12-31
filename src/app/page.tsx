import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-line bg-card p-8">
        <p className="text-sm font-medium text-accent">For students and job seekers</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-semibold tracking-tight">
          One job. One page. Only facts from your profile.
        </h1>
        <p className="mt-4 max-w-2xl text-muted">
          OneSheet reads a job description, picks the evidence you already have, and lays it out in a
          recruiter-safe template. The model never draws the page, and a quality gate blocks invented claims.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/profile" className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white">
            Build profile
          </Link>
          <Link href="/new" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium">
            Tailor to a job
          </Link>
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["1. Profile", "Import a resume, GitHub, LinkedIn export, Notion, Drive, or other sources, then verify the facts."],
          ["2. Job description", "Paste the JD or try a URL. Short or non-job text is rejected."],
          ["3. Gated resume", "Evidence mapping, rewrite, lint, one-page fit, and ATS parse all have to pass."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-2 text-sm text-muted">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
