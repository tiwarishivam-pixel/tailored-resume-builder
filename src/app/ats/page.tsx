"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";

export default function AtsPage() {
  const [result, setResult] = useState<{
    text: string;
    score: number;
    fields: Array<{ name: string; value: string; found: boolean }>;
    fixes: string[];
  } | null>(null);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setError("");
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/ats", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not read that file.");
      return;
    }
    setResult(data);
  }

  return (
    <div className="space-y-3">
      <PageHeader title="ATS checker" description="Upload a PDF or DOCX and see the text and fields an ATS can read." />
      <section className="os-card p-4">
        <input
          type="file"
          accept=".pdf,.docx,application/pdf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
      </section>
      {result ? (
        <>
          <section className="os-card p-4">
            <h2 className="font-semibold">Score {result.score}</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {result.fields.map((field) => (
                <li key={field.name}>
                  {field.name}: {field.found ? field.value : "Not found"}
                </li>
              ))}
            </ul>
          </section>
          <section className="os-card p-4">
            <h2 className="font-semibold">Fixes</h2>
            {result.fixes.map((fix) => (
              <p key={fix} className="mt-2 text-sm text-muted">
                {fix}
              </p>
            ))}
            <Link href="/sources" className="os-btn mt-4 inline-flex">
              Rebuild with OneSheet
            </Link>
          </section>
          <section className="os-card p-4">
            <h2 className="font-semibold">Parsed text</h2>
            <pre className="mt-2 whitespace-pre-wrap text-xs text-muted">{result.text}</pre>
          </section>
        </>
      ) : null}
    </div>
  );
}
