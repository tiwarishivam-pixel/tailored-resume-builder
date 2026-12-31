"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function TwoFactorPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/account/2fa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "That code is not valid.");
      return;
    }
    router.push("/home");
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Two-factor authentication</h1>
        <p className="mt-1 text-sm text-muted">Enter the code from your authenticator app or a backup code.</p>
        <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm">
            Code
            <input className="os-input mt-1" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code" />
          </label>
          <button className="os-btn" type="submit">
            Continue
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      </section>
    </div>
  );
}
