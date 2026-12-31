import Link from "next/link";
import { LandingHeader } from "@/components/landing-shell";
import { loadLandingPreviews } from "@/lib/landing-preview";
import { TEMPLATES } from "@/lib/templates/catalog";

const STEPS = [
  {
    title: "Add the facts you can stand behind",
    body: "Upload a resume or paste your experience. OneSheet keeps only what you confirm.",
  },
  {
    title: "Paste the job",
    body: "Drop in a job description or a public job link. We read the must-have skills and the work itself.",
  },
  {
    title: "Get one tailored page",
    body: "You get a one-page resume that leads with the matching proof, ready to download and send yourself.",
  },
];

const FAQ = [
  {
    q: "Do I need an account to try it?",
    a: "No. Try it free lets you upload a resume and paste a job, then preview a tailored page. Create an account when you want to save it.",
  },
  {
    q: "Will OneSheet invent experience?",
    a: "No. Every bullet is checked against the facts you verified. If a skill is missing, we show the gap instead of adding a claim.",
  },
  {
    q: "Where do job listings come from?",
    a: "Public Greenhouse, Lever, and Ashby boards, plus Adzuna or JSearch when those keys are set. We do not scrape Naukri, Internshala, or other closed job boards.",
  },
  {
    q: "Who can see my resume?",
    a: "Your profile and resumes stay on your account. A public profile is off unless you turn it on.",
  },
  {
    q: "Can I apply from OneSheet?",
    a: "Apply opens the original job page. You submit the application yourself. We never send applications for you.",
  },
];

export default async function LandingPage() {
  const previews = await loadLandingPreviews().catch(() => null);
  const gallery = TEMPLATES.filter((item) => item.polished).slice(0, 6);

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <LandingHeader />
      <main>
        <section className="mx-auto grid max-w-[1128px] items-center gap-8 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <p className="text-sm font-semibold text-accent">One page. Your facts. The job in front of you.</p>
            <h1 className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">
              Tailor a resume a recruiter can scan in six seconds.
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted">
              OneSheet reads the job, picks the proof you already have, and writes one clean page. Nothing is invented.
              You review the facts, then download the PDF.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/try" className="os-btn px-5 py-2.5">
                Try it free
              </Link>
              <Link href="/signup" className="os-btn-secondary px-5 py-2.5">
                Create a free account
              </Link>
              <Link href="/home" className="px-3 py-2.5 text-sm font-semibold text-accent">
                Open the app
              </Link>
            </div>
            <p className="mt-3 text-sm text-muted">No credit card. Demo mode works without a model key.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <figure className="os-card overflow-hidden">
              <figcaption className="border-b border-line px-3 py-2 text-xs font-semibold text-muted">Before</figcaption>
              <div className="landing-preview bg-white p-2">
                {previews ? (
                  <div
                    className="landing-svg"
                    aria-label="Original sample resume preview"
                    dangerouslySetInnerHTML={{ __html: previews.beforeSvg }}
                  />
                ) : (
                  <p className="p-4 text-sm text-muted">Sample resume preview is unavailable right now.</p>
                )}
              </div>
            </figure>
            <figure className="os-card overflow-hidden">
              <figcaption className="border-b border-line px-3 py-2 text-xs font-semibold text-accent">
                After, tailored for {previews?.afterTitle ?? "the role"}
              </figcaption>
              <div className="landing-preview bg-white p-2">
                {previews ? (
                  <div
                    className="landing-svg"
                    aria-label="Tailored sample resume preview"
                    dangerouslySetInnerHTML={{ __html: previews.afterSvg }}
                  />
                ) : (
                  <p className="p-4 text-sm text-muted">Tailored preview is unavailable right now.</p>
                )}
              </div>
            </figure>
          </div>
        </section>

        <section className="border-y border-line bg-[var(--card)]">
          <div className="mx-auto max-w-[1128px] px-4 py-10">
            <h2 className="text-2xl font-semibold">How it works</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="os-card p-4">
                  <p className="text-sm font-semibold text-accent">Step {index + 1}</p>
                  <h3 className="mt-1 font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-[1128px] px-4 py-10">
          <h2 className="text-2xl font-semibold">Templates that stay readable</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Switch layouts without rewriting your facts. Each template is built for a one-page ATS scan.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((template) => {
              const preview = previews?.gallery.find((item) => item.id === template.id);
              return (
                <article key={template.id} className="os-card overflow-hidden">
                  <div className="h-2" style={{ background: template.style.accent }} />
                  <div className="landing-gallery bg-white p-2">
                    {preview ? (
                      <div
                        className="landing-svg"
                        aria-label={`${template.name} resume preview`}
                        dangerouslySetInnerHTML={{ __html: preview.svg }}
                      />
                    ) : (
                      <p className="p-4 text-sm text-muted">Preview unavailable right now.</p>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold">{template.name}</h3>
                    <p className="mt-1 text-sm text-muted">{template.blurb}</p>
                    <p className="mt-3 text-xs text-muted">{template.experience === "any" ? "Any experience" : template.experience}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="border-y border-line bg-[var(--card)]">
          <div className="mx-auto grid max-w-[1128px] gap-6 px-4 py-10 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-semibold">Trust and privacy</h2>
              <p className="mt-2 text-sm text-muted">
                OneSheet is built for people who want a resume they can defend in an interview.
              </p>
            </div>
            <ul className="space-y-3 text-sm">
              <li className="os-card p-4">
                <p className="font-semibold">Facts stay yours</p>
                <p className="mt-1 text-muted">Imported lines wait for your review. Unverified claims never reach the PDF.</p>
              </li>
              <li className="os-card p-4">
                <p className="font-semibold">Connectors are optional and read-only</p>
                <p className="mt-1 text-muted">GitHub, Notion, Drive, and Slack are only used to import facts you ask for. You can disconnect in one click.</p>
              </li>
              <li className="os-card p-4">
                <p className="font-semibold">You send every application</p>
                <p className="mt-1 text-muted">We open the original job page. Follow-up drafts are for you to copy and send yourself.</p>
              </li>
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-[1128px] px-4 py-10">
          <h2 className="text-2xl font-semibold">FAQ</h2>
          <div className="mt-4 space-y-2">
            {FAQ.map((item) => (
              <details key={item.q} className="os-card p-4">
                <summary className="cursor-pointer font-semibold">{item.q}</summary>
                <p className="mt-2 text-sm text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t border-line bg-accent-soft">
          <div className="mx-auto flex max-w-[1128px] flex-col items-start gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold">Ready to tailor the next application?</h2>
              <p className="mt-1 text-sm text-muted">Try a page first, or create an account and keep your verified profile.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/try" className="os-btn">
                Try it free
              </Link>
              <Link href="/signup" className="os-btn-secondary">
                Sign up
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
