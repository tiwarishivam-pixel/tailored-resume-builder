"use client";

import Link from "next/link";
import { useState } from "react";
import { LandingHeader } from "@/components/landing-shell";

export default function TryPage() {
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{
    token: string;
    title: string;
    matchScore: number;
    svg: string;
    downloadPath: string;
    message: string;
  } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData();
    if (file) form.set("file", file);
    form.set("resumeText", resumeText);
    form.set("jdText", jdText);
    form.set("jobUrl", jobUrl);
    const res = await fetch("/api/try", { method: "POST", body: form });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not build that preview. Your text is still here, so you can try again.");
      return;
    }
    setPreview(data);
  }

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <LandingHeader />
      <main className="mx-auto grid max-w-[1128px] gap-4 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="os-card p-5">
          <p className="text-sm font-semibold text-accent">60-second try</p>
          <h1 className="mt-1 text-2xl font-semibold">See a tailored page before you sign up.</h1>
          <p className="mt-2 text-sm text-muted">
            Upload a resume or paste the text, then add a job description or a public job link. You get a watermarked one-page preview.
          </p>
          <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
            <label className="block text-sm font-semibold" htmlFor="try-file">
              Resume PDF or DOCX
            </label>
            <input
              id="try-file"
              className="os-input"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <label className="block text-sm font-semibold" htmlFor="try-resume">
              Or paste resume text
            </label>
            <textarea
              id="try-resume"
              className="os-input min-h-32"
              value={resumeText}
              onChange={(event) => setResumeText(event.target.value)}
              placeholder="Paste your resume here"
            />
            <label className="block text-sm font-semibold" htmlFor="try-url">
              Job link
            </label>
            <input
              id="try-url"
              className="os-input"
              value={jobUrl}
              onChange={(event) => setJobUrl(event.target.value)}
              placeholder="https://"
            />
            <label className="block text-sm font-semibold" htmlFor="try-jd">
              Or paste the job description
            </label>
            <textarea
              id="try-jd"
              className="os-input min-h-32"
              value={jdText}
              onChange={(event) => setJdText(event.target.value)}
              placeholder="Paste the job description"
            />
            <button className="os-btn" type="submit" disabled={busy}>
              {busy ? "Building your preview..." : "Make my preview"}
            </button>
          </form>
          {error ? (
            <div className="mt-3 rounded border border-line p-3 text-sm">
              <p className="danger-text">{error}</p>
              <p className="mt-1 text-muted">Your resume and job text are still on this page.</p>
            </div>
          ) : null}
        </section>

        <section className="os-card p-5">
          {preview ? (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">{preview.title}</h2>
              <p className="text-sm text-muted">{preview.matchScore}% match. {preview.message}</p>
              <div
                className="os-paper landing-svg max-h-[640px] overflow-auto p-2"
                aria-label="Watermarked resume preview"
                dangerouslySetInnerHTML={{ __html: preview.svg.replace(/<\?xml[^>]*>/, "") }}
              />
              <div className="flex flex-wrap gap-2">
                <a className="os-btn-secondary" href={preview.downloadPath}>
                  Download watermarked PDF
                </a>
                <Link href="/signup" className="os-btn">
                  Sign up and save it
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="font-semibold">Your preview will land here</h2>
              <p className="mt-2 text-sm text-muted">
                Free tries are limited by network address. Create an account when you want to keep the profile and generate again.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
