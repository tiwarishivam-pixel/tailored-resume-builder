"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";

type ResumeRow = { id: string; title: string; company: string; matchScore: number };

export default function HomePage() {
  const [name, setName] = useState("");
  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/profile").then((res) => res.json()), fetch("/api/resumes").then((res) => res.json())])
      .then(([profileData, resumeData]) => {
        setName(profileData.profile?.contact?.fullName ?? "");
        setResumes((resumeData.resumes ?? []).slice(0, 4));
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-3">
      <section className="os-card p-4">
        <p className="text-sm font-semibold text-accent">OneSheet</p>
        <h1 className="mt-1 text-2xl font-semibold">Find a role, then tailor one page.</h1>
        <p className="mt-2 text-sm text-muted">
          Search public job boards, rank them against your stored profile, and generate a one-page resume from verified facts.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/chat" className="os-btn">
            Open chat
          </Link>
          <Link href="/jobs" className="os-btn-secondary">
            Browse jobs
          </Link>
          <Link href="/new" className="os-btn-secondary">
            Tailor a job
          </Link>
        </div>
      </section>

      {loading ? (
        <section className="os-card space-y-2 p-4">
          <div className="skeleton h-4 w-40" />
          <div className="skeleton h-16 w-full" />
        </section>
      ) : null}

      {!loading && !name ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Finish setup</h2>
          <p className="mt-1 text-sm text-muted">Upload a resume, paste a job, and check the facts on one screen.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/start" className="os-btn">
              Quick Start
            </Link>
            <Link href="/sources" className="os-btn-secondary">
              Import more
            </Link>
          </div>
        </section>
      ) : null}

      <section className="os-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Start a search</h2>
          <Link href="/chat" className="text-sm font-semibold text-accent">
            Ask the agent
          </Link>
        </div>
        <p className="mt-2 text-sm text-muted">
          {name ? `Signed in as ${name}. Ask for jobs, or paste a role to tailor a resume.` : "Add a profile first so job matches use verified facts."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/jobs" className="rounded-full border border-line px-3 py-1.5 text-sm">
            Fresher roles
          </Link>
          <Link href="/templates" className="rounded-full border border-line px-3 py-1.5 text-sm">
            Browse templates
          </Link>
          <Link href="/sources" className="rounded-full border border-line px-3 py-1.5 text-sm">
            Connect sources
          </Link>
        </div>
      </section>

      <section className="os-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recent resumes</h2>
          <Link href="/history" className="text-sm font-semibold text-accent">
            See all
          </Link>
        </div>
        {resumes.length === 0 && !loading ? (
          <div className="mt-3">
            <EmptyState title="No tailored resumes yet" body="Open Jobs or paste a description to make your first one-page resume." />
          </div>
        ) : null}
        <div className="mt-3 space-y-2">
          {resumes.map((resume) => (
            <Link key={resume.id} href={`/r/${resume.id}`} className="block rounded-lg border border-line px-3 py-2">
              <div className="font-semibold">{resume.title}</div>
              <div className="text-xs text-muted">
                {resume.company || "Company not named"} · {resume.matchScore}% match
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
