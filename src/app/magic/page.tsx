"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function MagicForm() {
  const search = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState("Signing in");

  useEffect(() => {
    fetch("/api/account/magic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: search.get("email"), token: search.get("token") }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) {
          setStatus(data.error ?? "That link is invalid.");
          return;
        }
        router.push(data.twoFactor ? "/signin/2fa" : "/");
      })
      .catch(() => setStatus("Could not use that link."));
  }, [router, search]);

  return (
    <div className="mx-auto max-w-md py-8">
      <section className="os-card p-5">
        <h1 className="text-xl font-semibold">Magic link</h1>
        <p className="mt-2 text-sm text-muted">{status}</p>
      </section>
    </div>
  );
}

export default function MagicPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading</p>}>
      <MagicForm />
    </Suspense>
  );
}
