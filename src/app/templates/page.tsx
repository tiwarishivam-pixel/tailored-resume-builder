"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

type TemplateCard = {
  id: string;
  name: string;
  blurb: string;
  domain: string[];
  experience: string;
  polished: boolean;
  accent: string;
  layout: string;
};

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<TemplateCard[]>([]);
  const [domain, setDomain] = useState("all");
  const [experience, setExperience] = useState("all");
  const [loading, setLoading] = useState(true);
  const [insight, setInsight] = useState("");

  useEffect(() => {
    fetch("/api/templates")
      .then((res) => res.json())
      .then((data) => setTemplates(data.templates ?? []))
      .finally(() => setLoading(false));
    fetch("/api/outcome-insight")
      .then((res) => res.json())
      .then((data) => setInsight(typeof data.insight === "string" ? data.insight : ""))
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(
    () =>
      templates.filter((item) => {
        const domainOk = domain === "all" || item.domain.includes(domain) || item.domain.includes("general");
        const expOk = experience === "all" || item.experience === experience || item.experience === "any";
        return domainOk && expOk;
      }),
    [templates, domain, experience],
  );

  return (
    <div className="space-y-3">
      <PageHeader
        title="Templates"
        description={`${templates.length || "ATS-safe"} layouts. Switching a template keeps the content and changes only the layout.`}
      />
      {insight ? <p className="os-card p-4 text-sm text-muted">{insight}</p> : null}
      <section className="os-card flex flex-wrap gap-2 p-4">
        <select className="os-input max-w-48" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain">
          <option value="all">All domains</option>
          <option value="engineering">Engineering</option>
          <option value="data">Data</option>
          <option value="marketing">Marketing</option>
          <option value="sales">Sales</option>
          <option value="design">Design</option>
          <option value="operations">Operations</option>
          <option value="research">Research</option>
        </select>
        <select className="os-input max-w-48" value={experience} onChange={(e) => setExperience(e.target.value)} aria-label="Experience level">
          <option value="all">All levels</option>
          <option value="fresher">Fresher</option>
          <option value="experienced">Experienced</option>
        </select>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {loading
          ? [1, 2, 3, 4].map((item) => (
              <article key={item} className="os-card overflow-hidden">
                <div className="skeleton h-36 w-full rounded-none" />
                <div className="space-y-2 p-4">
                  <div className="skeleton h-4 w-32" />
                  <div className="skeleton h-3 w-full" />
                </div>
              </article>
            ))
          : null}
        {!loading && filtered.length === 0 ? (
          <EmptyState title="No templates match" body="Clear a filter to see the full template gallery." />
        ) : null}
        {filtered.map((item) => (
          <article key={item.id} className="os-card overflow-hidden">
            <div className="h-36 border-b border-line bg-[var(--input)] p-4">
              <div className="h-2 w-24 rounded" style={{ background: item.accent }} />
              <div className="mt-3 h-2 w-40 rounded bg-accent-soft" />
              <div className="mt-4 space-y-2">
                <div className="h-1.5 w-full rounded bg-[var(--chip)]" />
                <div className="h-1.5 w-5/6 rounded bg-[var(--chip)]" />
                <div className="h-1.5 w-2/3 rounded bg-[var(--chip)]" />
              </div>
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-medium">{item.name}</h2>
                {item.polished ? <span className="text-xs font-semibold text-accent">Polished</span> : null}
              </div>
              <p className="mt-1 text-sm text-muted">{item.blurb}</p>
              <p className="mt-2 text-xs text-muted">
                {item.layout} · {item.experience}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
