"use client";

import Link from "next/link";
import { useState } from "react";

export default function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/account/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not create the account.");
      return;
    }
    setPreview(data.preview ?? "Check your email to verify the account.");
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Create an account</h1>
        <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm">
            Name
            <input className="os-input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
          </label>
          <label className="block text-sm">
            Email
            <input className="os-input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          </label>
          <label className="block text-sm">
            Password
            <input className="os-input mt-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          </label>
          <button className="os-btn w-full" type="submit">
            Create account
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        {preview ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{preview}</p> : null}
        <p className="mt-4 text-sm">
          <Link href="/signin" className="font-semibold text-accent">
            Sign in
          </Link>
        </p>
      </section>
    </div>
  );
}
