"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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

  useEffect(() => {
    fetch("/api/resumes")
      .then((res) => res.json())
      .then((data) => setRows(data.resumes ?? []));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-semibold">History</h1>
      {rows.length === 0 ? <p className="text-sm text-muted">No tailored resumes yet.</p> : null}
      <div className="space-y-3">
        {rows.map((row) => (
          <Link key={row.id} href={`/r/${row.id}`} className="block rounded-2xl border border-line bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{row.title}</div>
                <div className="text-sm text-muted">
                  {row.company || "Company not named"} · {new Date(row.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </div>
              </div>
              <div className="text-sm text-accent">{row.matchScore}% match</div>
            </div>
            {row.usedFallback ? <p className="mt-2 text-xs text-muted">Conservative fallback wording was used.</p> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
