"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, PageSkeleton } from "@/components/empty-state";
import { savedVersionPerJob } from "@/lib/versions";

type Row = {
  id: string;
  title: string;
  company: string;
  jobKey: string;
  templateId: string;
  outcome: string;
  matchScore: number;
  createdAt: string;
};

export default function VersionsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [diff, setDiff] = useState<Array<{ kind: string; text: string }>>([]);
  const [stats, setStats] = useState<Array<{ templateId: string; rate: number; callback: number; none: number }>>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/versions");
    const data = await res.json();
    setRows(data.resumes ?? []);
    setStats(data.stats ?? []);
    setLeft(data.resumes?.[0]?.id ?? "");
    setRight(data.resumes?.[1]?.id ?? data.resumes?.[0]?.id ?? "");
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/versions")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setRows(data.resumes ?? []);
        setStats(data.stats ?? []);
        setLeft(data.resumes?.[0]?.id ?? "");
        setRight(data.resumes?.[1]?.id ?? data.resumes?.[0]?.id ?? "");
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function compare() {
    const res = await fetch(`/api/versions?left=${left}&right=${right}`);
    const data = await res.json();
    setDiff(data.diff ?? []);
  }

  async function outcome(id: string, value: string) {
    await fetch("/api/versions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, outcome: value }),
    });
    await load();
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Resume versions" description="Each job keeps a saved version. Compare two versions and record whether each one got a callback." />
      {loading ? <PageSkeleton /> : null}
      {!loading && rows.length === 0 ? (
        <EmptyState title="No versions yet" body="Tailor a resume first. Each job keeps one saved version you can compare later." />
      ) : null}
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Saved version per job</h2>
        {savedVersionPerJob(rows).map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {row.title} · {row.company} · {row.matchScore}%
            </span>
            <select
              className="os-input w-40"
              aria-label={`Outcome for ${row.title}`}
              value={row.outcome}
              onChange={(e) => void outcome(row.id, e.target.value)}
            >
              <option value="">No outcome yet</option>
              <option value="callback">Callback</option>
              <option value="no_callback">No callback</option>
            </select>
          </div>
        ))}
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Earlier versions</h2>
        {rows.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {row.title} · {row.company} · {row.matchScore}%
            </span>
            <select
              className="os-input w-40"
              aria-label={`Outcome for ${row.title}`}
              value={row.outcome}
              onChange={(e) => void outcome(row.id, e.target.value)}
            >
              <option value="">No outcome yet</option>
              <option value="callback">Callback</option>
              <option value="no_callback">No callback</option>
            </select>
          </div>
        ))}
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Which versions perform best</h2>
        {stats.map((item) => (
          <p key={item.templateId} className="text-sm">
            {item.templateId}: {item.rate}% callback ({item.callback} yes, {item.none} no)
          </p>
        ))}
      </section>
      <section className="os-card space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <select className="os-input" value={left} onChange={(e) => setLeft(e.target.value)}>
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
          <select className="os-input" value={right} onChange={(e) => setRight(e.target.value)}>
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
          <button className="os-btn" type="button" onClick={() => void compare()}>
            Compare
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <pre className="whitespace-pre-wrap text-xs">
            {diff
              .filter((line) => line.kind !== "add")
              .map((line) => `${line.kind === "remove" ? "- " : "  "}${line.text}`)
              .join("\n")}
          </pre>
          <pre className="whitespace-pre-wrap text-xs">
            {diff
              .filter((line) => line.kind !== "remove")
              .map((line) => `${line.kind === "add" ? "+ " : "  "}${line.text}`)
              .join("\n")}
          </pre>
        </div>
      </section>
    </div>
  );
}
