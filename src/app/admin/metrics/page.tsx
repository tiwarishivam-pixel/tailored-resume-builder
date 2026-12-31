"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";

type Metric = {
  id: string;
  createdAt: string;
  tokensIn: number;
  tokensOut: number;
  repairCount: number;
  gateFailures: string[];
  scores: Record<string, number>;
  latencyMs: Record<string, number>;
};

export default function AdminMetricsPage() {
  const [error, setError] = useState("");
  const [totals, setTotals] = useState({ generations: 0, tokens: 0, repairs: 0, failures: 0 });
  const [metrics, setMetrics] = useState<Metric[]>([]);

  useEffect(() => {
    fetch("/api/admin/metrics")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Admins only.");
          return;
        }
        setTotals(data.totals ?? { generations: 0, tokens: 0, repairs: 0, failures: 0 });
        setMetrics(data.metrics ?? []);
      })
      .catch(() => setError("Could not load metrics."));
  }, []);

  return (
    <div className="space-y-3">
      <PageHeader title="Generation metrics" description="Tokens, stage latency, repairs, gate failures, and final scores." />
      {error ? <p className="os-card p-4 text-sm">{error}</p> : null}
      <section className="grid gap-3 sm:grid-cols-4">
        <article className="os-card p-4"><p className="text-sm text-muted">Generations</p><p className="text-2xl font-semibold">{totals.generations}</p></article>
        <article className="os-card p-4"><p className="text-sm text-muted">Tokens</p><p className="text-2xl font-semibold">{totals.tokens}</p></article>
        <article className="os-card p-4"><p className="text-sm text-muted">Repairs</p><p className="text-2xl font-semibold">{totals.repairs}</p></article>
        <article className="os-card p-4"><p className="text-sm text-muted">Gate failures</p><p className="text-2xl font-semibold">{totals.failures}</p></article>
      </section>
      <section className="os-card overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="py-2 pr-4">When</th>
              <th className="py-2 pr-4">Tokens</th>
              <th className="py-2 pr-4">Repairs</th>
              <th className="py-2 pr-4">Failures</th>
              <th className="py-2 pr-4">Score</th>
              <th className="py-2">Stages</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="py-2 pr-4">{new Date(row.createdAt).toLocaleString()}</td>
                <td className="py-2 pr-4">{row.tokensIn + row.tokensOut}</td>
                <td className="py-2 pr-4">{row.repairCount}</td>
                <td className="py-2 pr-4">{row.gateFailures.join(", ") || "none"}</td>
                <td className="py-2 pr-4">{row.scores.average ?? row.scores.match ?? "n/a"}</td>
                <td className="py-2">{Object.entries(row.latencyMs).map(([name, ms]) => `${name} ${ms}ms`).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!metrics.length && !error ? <p className="mt-3 text-sm text-muted">No generations logged yet.</p> : null}
      </section>
    </div>
  );
}
