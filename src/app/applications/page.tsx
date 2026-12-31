"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, PageSkeleton } from "@/components/empty-state";

const COLUMNS = ["saved", "applied", "interview", "offer", "rejected"] as const;

const OUTCOMES = [
  { id: "callback", label: "Callback" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "rejected", label: "Rejected" },
  { id: "no_reply", label: "No reply" },
] as const;

type Application = {
  id: string;
  title: string;
  company: string;
  url: string;
  status: (typeof COLUMNS)[number];
  notes: string;
  appliedAt: string | null;
  followUpAt: string | null;
  resumeId: string | null;
  outcome: string;
};

type Stats = {
  templates: Array<{ templateId: string; callbacks: number; total: number; rate: number }>;
  versions: Array<{ resumeId: string; title: string; callbacks: number; total: number; rate: number }>;
};

export default function ApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [followUps, setFollowUps] = useState<Application[]>([]);
  const [stats, setStats] = useState<Stats>({ templates: [], versions: [] });
  const [drafts, setDrafts] = useState<Array<{ id: string; title: string; company: string; draft: string }>>([]);
  const [copied, setCopied] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/applications");
    const data = await res.json();
    setRows(data.applications ?? []);
    setFollowUps(data.followUps ?? []);
    setStats(data.stats ?? { templates: [], versions: [] });
    setDrafts(data.drafts ?? []);
    setLoading(false);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/applications")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setRows(data.applications ?? []);
        setFollowUps(data.followUps ?? []);
        setStats(data.stats ?? { templates: [], versions: [] });
        setDrafts(data.drafts ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function move(row: Application, status: Application["status"]) {
    await fetch("/api/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...row,
        status,
        appliedAt: status === "applied" ? row.appliedAt || new Date().toISOString() : row.appliedAt,
      }),
    });
    await load();
  }

  async function saveOutcome(row: Application, outcome: string) {
    await fetch("/api/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...row, outcome }),
    });
    await load();
  }

  async function saveNotes(row: Application, notes: string, followUpAt: string) {
    await fetch("/api/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...row, notes, followUpAt: followUpAt || null }),
    });
    await load();
  }

  return (
    <div className="space-y-3 pb-20 md:pb-0">
      <PageHeader title="Applications" description="Track saved roles, interviews, offers, and follow-up dates." />
      {loading ? <PageSkeleton /> : null}
      {!loading && rows.length === 0 ? (
        <EmptyState
          title="No applications yet"
          body="Save a role from Jobs, then record the outcome here. Follow-up drafts appear after seven days."
        />
      ) : null}
      {stats.templates.length || stats.versions.length ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">What earned a callback</h2>
          <p className="mt-1 text-sm text-muted">Callback, interview, and offer count as a yes. You send any follow-up yourself.</p>
          <ul className="mt-3 space-y-1 text-sm">
            {stats.templates.map((item) => (
              <li key={item.templateId}>
                {item.templateId === "unlinked" ? "No resume linked" : `Template ${item.templateId}`}: {item.callbacks} of {item.total} ({item.rate}%)
              </li>
            ))}
            {stats.versions.map((item) => (
              <li key={item.resumeId || item.title}>
                {item.title}: {item.callbacks} of {item.total} ({item.rate}%)
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {drafts.length ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Seven-day follow-up drafts</h2>
          <p className="mt-1 text-sm text-muted">Copy a draft and send it yourself. OneSheet does not send email for you.</p>
          {drafts.map((item) => (
            <div key={item.id} className="mt-3 rounded-lg border border-line p-3">
              <p className="text-sm font-semibold">
                {item.title} at {item.company}
              </p>
              <pre className="mt-2 whitespace-pre-wrap text-sm">{item.draft}</pre>
              <button
                type="button"
                className="os-btn-secondary mt-2"
                onClick={() => {
                  void navigator.clipboard.writeText(item.draft);
                  setCopied(item.id);
                }}
              >
                {copied === item.id ? "Copied" : "Copy draft"}
              </button>
            </div>
          ))}
        </section>
      ) : null}
      {followUps.length ? (
        <section className="os-card p-4">
          <h2 className="font-semibold">Follow-up reminders</h2>
          {followUps.map((item) => (
            <p key={item.id} className="mt-2 text-sm">
              {item.title} at {item.company}
            </p>
          ))}
        </section>
      ) : null}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <article key={row.id} className="os-card p-3">
            <p className="text-sm font-semibold">{row.title}</p>
            <p className="text-xs text-muted">
              {row.company} · {row.status}
            </p>
            <select
              className="os-input mt-2"
              aria-label={`Outcome for ${row.title}`}
              value={row.outcome}
              onChange={(event) => void saveOutcome(row, event.target.value)}
            >
              <option value="">Record outcome</option>
              {OUTCOMES.map((outcome) => (
                <option key={outcome.id} value={outcome.id}>
                  {outcome.label}
                </option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLUMNS.filter((status) => status !== row.status).map((status) => (
                <button key={status} type="button" className="os-btn-secondary" onClick={() => void move(row, status)}>
                  Move to {status}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
      <div className="hidden gap-3 md:grid md:grid-cols-2 xl:grid-cols-5">
        {COLUMNS.map((column) => (
          <section key={column} className="os-card min-w-0 p-3">
            <h2 className="text-sm font-semibold capitalize">{column}</h2>
            <div className="mt-3 space-y-3">
              {rows
                .filter((row) => row.status === column)
                .map((row) => (
                  <article key={row.id} className="rounded-lg border border-line p-2">
                    <p className="text-sm font-semibold leading-snug">{row.title}</p>
                    <p className="text-xs text-muted">{row.company}</p>
                    <textarea
                      className="os-input mt-2 min-h-16 text-xs"
                      defaultValue={row.notes}
                      onBlur={(event) => void saveNotes(row, event.target.value, row.followUpAt ?? "")}
                    />
                    <input
                      className="os-input mt-2 text-xs"
                      type="date"
                      defaultValue={row.followUpAt ? row.followUpAt.slice(0, 10) : ""}
                      onBlur={(event) => void saveNotes(row, row.notes, event.target.value)}
                    />
                    <select
                      className="os-input mt-2 text-xs"
                      aria-label={`Outcome for ${row.title}`}
                      value={row.outcome}
                      onChange={(event) => void saveOutcome(row, event.target.value)}
                    >
                      <option value="">Record outcome</option>
                      {OUTCOMES.map((outcome) => (
                        <option key={outcome.id} value={outcome.id}>
                          {outcome.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="os-input mt-2 text-xs"
                      value={row.status}
                      onChange={(event) => void move(row, event.target.value as Application["status"])}
                    >
                      {COLUMNS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </article>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
