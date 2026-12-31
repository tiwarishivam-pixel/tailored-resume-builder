"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function ResetForm() {
  const search = useSearchParams();
  const [email, setEmail] = useState(search.get("email") ?? "");
  const token = search.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function requestLink(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/account/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not send a reset link.");
      return;
    }
    setStatus(data.preview ?? "If that email exists, a reset link was sent.");
  }

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/account/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, token, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not reset the password.");
      return;
    }
    setStatus("Password updated. You can sign in.");
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Reset password</h1>
        {!token ? (
          <form className="mt-4 space-y-3" onSubmit={(event) => void requestLink(event)}>
            <label className="block text-sm">
              Email
              <input className="os-input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
            </label>
            <button className="os-btn" type="submit">
              Send reset link
            </button>
          </form>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={(event) => void finish(event)}>
            <label className="block text-sm">
              New password
              <input className="os-input mt-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" />
            </label>
            <button className="os-btn" type="submit">
              Save password
            </button>
          </form>
        )}
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        {status ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{status}</p> : null}
        <Link href="/signin" className="mt-4 inline-block font-semibold text-accent">
          Sign in
        </Link>
      </section>
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading</p>}>
      <ResetForm />
    </Suspense>
  );
}
