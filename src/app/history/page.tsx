"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

type Row = {
  id: string;
  title: string;
  company: string;
  jobUrl: string;
  matchScore: number;
  createdAt: string;
  usedFallback: boolean;
};

export default function HistoryPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/resumes")
      .then((res) => res.json())
      .then((data) => setRows(data.resumes ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Resumes"
        description="Open a tailored resume, switch its template, or start a new one."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/versions" className="os-btn-secondary">
              Versions
            </Link>
            <Link href="/ats" className="os-btn-secondary">
              ATS checker
            </Link>
            <Link href="/new" className="os-btn">
              Tailor a job
            </Link>
          </div>
        }
      />
      {loading
        ? [1, 2, 3].map((item) => (
            <section key={item} className="os-card space-y-2 p-4">
              <div className="skeleton h-4 w-48" />
              <div className="skeleton h-3 w-32" />
            </section>
          ))
        : null}
      {!loading && rows.length === 0 ? (
        <EmptyState
          title="No tailored resumes yet"
          body="Paste a job description or pick a role from Jobs. The first resume takes about a minute."
          action={
            <Link href="/new" className="os-btn">
              Tailor a job
            </Link>
          }
        />
      ) : null}
      <div className="space-y-3">
        {rows.map((row) => (
          <Link key={row.id} href={`/r/${row.id}`} className="os-card block p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{row.title}</div>
                <div className="text-sm text-muted">
                  {row.company || "Company not named"} · {new Date(row.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </div>
              </div>
              <div className="text-sm font-semibold text-accent">{row.matchScore}% match</div>
            </div>
            {row.usedFallback ? <p className="mt-2 text-xs text-muted">Conservative fallback wording was used.</p> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
