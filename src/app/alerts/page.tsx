"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export default function AlertsPage() {
  const [name, setName] = useState("Fresher roles");
  const [role, setRole] = useState("");
  const [minScore, setMinScore] = useState(60);
  const [searches, setSearches] = useState<Array<{ id: string; name: string; min_score: number }>>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string }>>([]);

  async function load() {
    const res = await fetch("/api/alerts");
    const data = await res.json();
    setSearches(data.searches ?? []);
    setNotifications(data.notifications ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/alerts")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setSearches(data.searches ?? []);
        setNotifications(data.notifications ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    await fetch("/api/alerts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, role, minScore }),
    });
    await load();
  }

  async function runNow() {
    await fetch("/api/cron/alerts");
    await load();
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Job alerts" description="Save a search with a minimum match score. The daily job sends in-app notices and email digests." />
      <section className="os-card space-y-3 p-4">
        <label className="block text-sm">
          Search name
          <input className="os-input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Search name" />
        </label>
        <label className="block text-sm">
          Role
          <input className="os-input mt-1" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role" />
        </label>
        <label className="block text-sm">
          Minimum match score
          <input className="os-input mt-1" type="number" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="os-btn" type="button" onClick={() => void save()}>
            Save search
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void runNow()}>
            Run alerts now
          </button>
        </div>
      </section>
      <section className="os-card p-4">
        <h2 className="font-semibold">Saved searches</h2>
        {searches.length === 0 ? (
          <EmptyState title="No saved searches" body="Save a role and a minimum match score to get a daily notice." />
        ) : null}
        {searches.map((search) => (
          <p key={search.id} className="mt-2 text-sm">
            {search.name} · {search.min_score}+
          </p>
        ))}
      </section>
      <section className="os-card p-4">
        <h2 className="font-semibold">Notifications</h2>
        {notifications.length === 0 ? <p className="mt-2 text-sm text-muted">No alerts yet. Run alerts after you save a search.</p> : null}
        {notifications.map((item) => (
          <p key={item.id} className="mt-2 text-sm">
            {item.title}. {item.body}
          </p>
        ))}
      </section>
    </div>
  );
}
