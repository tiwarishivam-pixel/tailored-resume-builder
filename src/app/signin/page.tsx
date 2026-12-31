"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";

function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/home";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoEnabled, setDemoEnabled] = useState(false);

  useEffect(() => {
    void fetch("/api/account/demo")
      .then((res) => res.json())
      .then((data: { enabled?: boolean }) => setDemoEnabled(Boolean(data.enabled)))
      .catch(() => setDemoEnabled(false));
  }, []);

  async function afterAuth(data: { twoFactor?: boolean }) {
    if (data.twoFactor) {
      router.push("/signin/2fa");
      return;
    }
    router.push(next);
  }

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/account/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not sign in.");
      return;
    }
    await afterAuth(data);
  }

  async function magic() {
    setError("");
    const res = await fetch("/api/account/magic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not send a sign-in link.");
      return;
    }
    setPreview(data.preview ?? "Check your email for a sign-in link.");
  }

  async function demo() {
    const res = await fetch("/api/account/demo", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not start demo mode.");
      return;
    }
    router.push(next);
  }

  async function oauth(provider: string) {
    const live = await fetch(`/api/account/oauth?provider=${provider}`);
    const info = await live.json().catch(() => ({}));
    if (!info.demo) {
      if (info.live === false) {
        setError("That sign-in provider is not configured.");
        return;
      }
      router.push(`/api/auth/signin/${provider}`);
      return;
    }
    const res = await fetch("/api/account/oauth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, action: "demo" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not sign in with that provider.");
      return;
    }
    await afterAuth(data);
  }

  async function passkey() {
    setError("");
    const start = await fetch("/api/account/passkey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "login-options", email }),
    });
    const started = await start.json();
    if (!start.ok) {
      setError(started.error ?? "Could not start passkey sign-in.");
      return;
    }
    try {
      const response = await startAuthentication({ optionsJSON: started.options });
      const finish = await fetch("/api/account/passkey", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", challengeId: started.challengeId, response }),
      });
      const data = await finish.json();
      if (!finish.ok) {
        setError(data.error ?? "Passkey sign-in failed.");
        return;
      }
      router.push(next);
    } catch {
      setError("Passkey sign-in was cancelled.");
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-3 py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Sign in to OneSheet</h1>
        <p className="mt-1 text-sm text-muted">Use email, a magic link, a passkey, or a connected account.</p>
        <form className="mt-4 space-y-3" onSubmit={(event) => void login(event)}>
          <label className="block text-sm">
            Email
            <input className="os-input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          </label>
          <label className="block text-sm">
            Password
            <input className="os-input mt-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          </label>
          <button className="os-btn w-full" type="submit" disabled={busy}>
            Sign in
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="os-btn-secondary" type="button" onClick={() => void magic()}>
            Email me a link
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void passkey()}>
            Use a passkey
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="os-btn-secondary" type="button" onClick={() => void oauth("google")}>
            Google
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void oauth("github")}>
            GitHub
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void oauth("linkedin")}>
            LinkedIn
          </button>
        </div>
        {demoEnabled ? (
          <button className="os-btn-secondary mt-3 w-full" type="button" onClick={() => void demo()}>
            Continue with the demo account
          </button>
        ) : null}
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        {preview ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{preview}</p> : null}
        <p className="mt-4 text-sm">
          <Link href="/signup" className="font-semibold text-accent">
            Create an account
          </Link>
          {" · "}
          <Link href="/reset" className="font-semibold text-accent">
            Reset password
          </Link>
        </p>
      </section>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading sign in</p>}>
      <SignInForm />
    </Suspense>
  );
}
