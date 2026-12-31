"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function VerifyForm() {
  const search = useSearchParams();
  const [status, setStatus] = useState("Verifying email");

  useEffect(() => {
    const email = search.get("email") ?? "";
    const token = search.get("token") ?? "";
    fetch("/api/account/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, token }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => setStatus(ok ? "Email verified. You can sign in." : data.error ?? "Verification failed."))
      .catch(() => setStatus("Verification failed."));
  }, [search]);

  return (
    <div className="mx-auto max-w-md py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Email verification</h1>
        <p className="mt-2 text-sm text-muted">{status}</p>
        <Link href="/signin" className="mt-4 inline-block font-semibold text-accent">
          Sign in
        </Link>
      </section>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading</p>}>
      <VerifyForm />
    </Suspense>
  );
}
