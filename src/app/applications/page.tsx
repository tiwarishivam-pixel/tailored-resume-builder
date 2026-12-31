"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";

const COLUMNS = ["saved", "applied", "interview", "offer", "rejected"] as const;

type Application = {
  id: string;
  title: string;
  company: string;
  url: string;
  status: (typeof COLUMNS)[number];
  notes: string;
  appliedAt: string | null;
  followUpAt: string | null;
};

export default function ApplicationsPage() {
  const [rows, setRows] = useState<Application[]>([]);
  const [followUps, setFollowUps] = useState<Application[]>([]);

  async function load() {
    const res = await fetch("/api/applications");
    const data = await res.json();
    setRows(data.applications ?? []);
    setFollowUps(data.followUps ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/applications")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setRows(data.applications ?? []);
        setFollowUps(data.followUps ?? []);
      })
      .catch(() => undefined);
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

  async function saveNotes(row: Application, notes: string, followUpAt: string) {
    await fetch("/api/applications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...row, notes, followUpAt: followUpAt || null }),
    });
    await load();
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Applications" description="Track saved roles, interviews, offers, and follow-up dates." />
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
      <div className="grid gap-3 md:grid-cols-5">
        {COLUMNS.map((column) => (
          <section key={column} className="os-card p-3">
            <h2 className="text-sm font-semibold capitalize">{column}</h2>
            <div className="mt-3 space-y-3">
              {rows
                .filter((row) => row.status === column)
                .map((row) => (
                  <article key={row.id} className="rounded-lg border border-line p-2">
                    <p className="text-sm font-semibold">{row.title}</p>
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
