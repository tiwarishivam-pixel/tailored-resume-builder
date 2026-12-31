"use client";

import { useEffect, useMemo, useState } from "react";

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

  useEffect(() => {
    fetch("/api/templates")
      .then((res) => res.json())
      .then((data) => setTemplates(data.templates ?? []));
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
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">Template gallery</h1>
        <p className="mt-1 text-sm text-muted">
          {templates.length} ATS-safe layouts. Switching a template keeps the content and changes only the layout.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <select className="rounded-lg border border-line px-3 py-2 text-sm" value={domain} onChange={(e) => setDomain(e.target.value)}>
          <option value="all">All domains</option>
          <option value="engineering">Engineering</option>
          <option value="data">Data</option>
          <option value="marketing">Marketing</option>
          <option value="sales">Sales</option>
          <option value="design">Design</option>
          <option value="operations">Operations</option>
          <option value="research">Research</option>
        </select>
        <select className="rounded-lg border border-line px-3 py-2 text-sm" value={experience} onChange={(e) => setExperience(e.target.value)}>
          <option value="all">All levels</option>
          <option value="fresher">Fresher</option>
          <option value="experienced">Experienced</option>
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <article key={item.id} className="overflow-hidden rounded-2xl border border-line bg-card">
            <div className="h-36 border-b border-line bg-white p-4">
              <div className="h-2 w-24 rounded" style={{ background: item.accent }} />
              <div className="mt-3 h-2 w-40 rounded bg-stone-200" />
              <div className="mt-4 space-y-2">
                <div className="h-1.5 w-full rounded bg-stone-100" />
                <div className="h-1.5 w-5/6 rounded bg-stone-100" />
                <div className="h-1.5 w-2/3 rounded bg-stone-100" />
              </div>
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-medium">{item.name}</h2>
                {item.polished ? <span className="text-xs text-accent">Polished</span> : null}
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
