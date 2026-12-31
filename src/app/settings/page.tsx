"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { ThemePreferenceControl } from "@/components/theme-toggle";

export default function SettingsPage() {
  const [status, setStatus] = useState("");

  async function deleteData() {
    await fetch("/api/privacy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "delete" }),
    });
    setStatus("Your profile, sources, chat, and resume history were deleted.");
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Settings" description="Theme follows your system setting until you choose light or dark." />
      <section className="os-card p-4">
        <h2 className="font-semibold">Appearance</h2>
        <p className="mt-1 text-sm text-muted">System is the default. Light and dark stay selected until you change them.</p>
        <div className="mt-4">
          <ThemePreferenceControl />
        </div>
      </section>
      <section className="os-card p-4">
        <h2 className="font-semibold">Data</h2>
        <p className="mt-1 text-sm text-muted">Disconnect a source or delete stored profile data.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/sources" className="os-btn-secondary">
            Manage sources
          </Link>
          <button type="button" className="os-btn-secondary" onClick={() => void deleteData()}>
            Delete my data
          </button>
        </div>
        {status ? <p className="mt-3 text-sm success-text">{status}</p> : null}
      </section>
    </div>
  );
}
