"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { PageHeader } from "@/components/page-header";
import { ThemePreferenceControl } from "@/components/theme-toggle";
import { PageSkeleton } from "@/components/empty-state";

type AccountPayload = {
  user: { name: string; email: string; username: string | null; totpEnabled: boolean; hasPassword: boolean } | null;
  providers: Array<{ provider: string }>;
  passkeys: Array<{ id: string }>;
  sessions: Array<{ id: string; deviceLabel: string; ip: string; lastSeenAt: string }>;
  connectors: Array<{ connector: string; status: string }>;
  audit: Array<{ id: string; kind: string; detail: string; created_at: string }>;
};

export default function SettingsPage() {
  const router = useRouter();
  const [data, setData] = useState<AccountPayload | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [totpUri, setTotpUri] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [extensionToken, setExtensionToken] = useState("");
  const [status, setStatus] = useState("");
  const [publicUsername, setPublicUsername] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [fields, setFields] = useState<Record<string, boolean>>({
    summary: true,
    experience: true,
    projects: true,
    education: true,
    skills: true,
    email: false,
    phone: false,
    resume: true,
  });

  async function load() {
    const res = await fetch("/api/account");
    const payload = (await res.json()) as AccountPayload;
    setData(payload);
    setName(payload.user?.name ?? "");
    setUsername(payload.user?.username ?? "");
    const pub = await fetch("/api/public-profile").then((item) => item.json());
    if (pub.settings) {
      setPublicUsername(pub.settings.username);
      setVisibility(pub.settings.visibility);
      setFields((current) => ({ ...current, ...pub.settings.fieldVisibility }));
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/account").then((res) => res.json()), fetch("/api/public-profile").then((res) => res.json())])
      .then(([payload, pub]) => {
        if (cancelled) return;
        setData(payload);
        setName(payload.user?.name ?? "");
        setUsername(payload.user?.username ?? "");
        if (pub.settings) {
          setPublicUsername(pub.settings.username);
          setVisibility(pub.settings.visibility);
          setFields((current) => ({ ...current, ...pub.settings.fieldVisibility }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveProfile() {
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, username: username || undefined }),
    });
    const payload = await res.json();
    setStatus(res.ok ? "Profile saved." : payload.error);
    await load();
  }

  async function savePassword() {
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, password }),
    });
    const payload = await res.json();
    setStatus(res.ok ? "Password saved." : payload.error);
  }

  async function startTotp() {
    const res = await fetch("/api/account/totp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "start" }),
    });
    const payload = await res.json();
    setTotpUri(payload.uri ?? "");
  }

  async function confirmTotp() {
    const res = await fetch("/api/account/totp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "confirm", code: totpCode }),
    });
    const payload = await res.json();
    if (!res.ok) {
      setStatus(payload.error);
      return;
    }
    setBackupCodes(payload.backupCodes ?? []);
    setStatus("Two-factor authentication is on.");
    await load();
  }

  async function addPasskey() {
    const start = await fetch("/api/account/passkey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "register-options" }),
    });
    const started = await start.json();
    if (!start.ok) {
      setStatus(started.error);
      return;
    }
    const response = await startRegistration({ optionsJSON: started.options });
    const finish = await fetch("/api/account/passkey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "register", challengeId: started.challengeId, response }),
    });
    const payload = await finish.json();
    setStatus(finish.ok ? "Passkey saved." : payload.error);
    await load();
  }

  async function revokeSession(sessionId: string) {
    await fetch("/api/account/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "revoke", sessionId }),
    });
    await load();
  }

  async function revokeAll() {
    await fetch("/api/account/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "revoke_all" }),
    });
    router.push("/signin");
  }

  async function exportData() {
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "export" }),
    });
    const payload = await res.json();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "onesheet-data.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    await fetch("/api/account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "delete" }),
    });
    router.push("/signin");
  }

  async function connector(action: "disconnect" | "revoke", connectorId: string) {
    await fetch("/api/account/connectors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, connector: connectorId }),
    });
    await load();
  }

  async function linkProvider(provider: string) {
    const res = await fetch("/api/account/oauth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, action: "demo" }),
    });
    const payload = await res.json();
    if (payload.redirect) router.push(String(payload.redirect));
    await load();
  }

  async function unlinkProvider(provider: string) {
    await fetch("/api/account/oauth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, action: "unlink" }),
    });
    await load();
  }

  async function makeToken() {
    const res = await fetch("/api/account/extension", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const payload = await res.json();
    setExtensionToken(payload.token ?? "");
  }

  async function savePublic() {
    const res = await fetch("/api/public-profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: publicUsername, visibility, fieldVisibility: fields }),
    });
    const payload = await res.json();
    setStatus(res.ok ? "Public profile saved." : payload.error);
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Settings" description="Account, security, connected sources, and privacy." />
      {!data ? <PageSkeleton rows={2} /> : null}
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Profile</h2>
        <label className="block text-sm">
          Name
          <input className="os-input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        </label>
        <label className="block text-sm">
          Username
          <input className="os-input mt-1" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" />
        </label>
        <p className="text-sm text-muted">{data?.user?.email}</p>
        <button className="os-btn" type="button" onClick={() => void saveProfile()}>
          Save profile
        </button>
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Connected accounts</h2>
        <div className="flex flex-wrap gap-2">
          {["google", "github", "linkedin"].map((provider) => (
            <button key={provider} className="os-btn-secondary" type="button" onClick={() => void linkProvider(provider)}>
              Link {provider}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          Linked: {(data?.providers ?? []).map((item) => item.provider).join(", ") || "none"}
        </p>
        <div className="flex flex-wrap gap-2">
          {(data?.providers ?? []).map((item) => (
            <button key={item.provider} className="os-btn-secondary" type="button" onClick={() => void unlinkProvider(item.provider)}>
              Unlink {item.provider}
            </button>
          ))}
        </div>
        {(data?.connectors ?? []).map((item) => (
          <div key={item.connector} className="flex flex-wrap items-center gap-2 text-sm">
            <span>
              {item.connector}: {item.status}
            </span>
            <button className="os-btn-secondary" type="button" onClick={() => void connector("revoke", item.connector)}>
              Revoke
            </button>
            <button className="os-btn-secondary" type="button" onClick={() => void connector("disconnect", item.connector)}>
              Disconnect
            </button>
          </div>
        ))}
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Security</h2>
        <input className="os-input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" />
        <input className="os-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" />
        <button className="os-btn-secondary" type="button" onClick={() => void savePassword()}>
          Update password
        </button>
        <div className="flex flex-wrap gap-2">
          <button className="os-btn-secondary" type="button" onClick={() => void startTotp()}>
            Set up authenticator
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void addPasskey()}>
            Add a passkey
          </button>
        </div>
        {totpUri ? <p className="break-all text-xs text-muted">{totpUri}</p> : null}
        <input className="os-input" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="Authenticator code" />
        <button className="os-btn-secondary" type="button" onClick={() => void confirmTotp()}>
          Confirm authenticator
        </button>
        {backupCodes.length ? <p className="text-sm">Backup codes: {backupCodes.join(", ")}</p> : null}
        <p className="text-sm text-muted">Passkeys: {data?.passkeys.length ?? 0}</p>
        <h3 className="font-semibold">Sessions</h3>
        {(data?.sessions ?? []).map((session) => (
          <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {session.deviceLabel} · {session.ip}
            </span>
            <button className="os-btn-secondary" type="button" onClick={() => void revokeSession(session.id)}>
              Sign out
            </button>
          </div>
        ))}
        <button className="os-btn-secondary" type="button" onClick={() => void revokeAll()}>
          Sign out of all sessions
        </button>
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Public profile</h2>
        <input className="os-input" value={publicUsername} onChange={(e) => setPublicUsername(e.target.value)} placeholder="username" />
        <select className="os-input" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
          <option value="private">Private</option>
          <option value="unlisted">Unlisted</option>
          <option value="public">Public</option>
        </select>
        {Object.keys(fields).map((field) => (
          <label key={field} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={fields[field]}
              onChange={(e) => setFields((current) => ({ ...current, [field]: e.target.checked }))}
            />
            Show {field}
          </label>
        ))}
        <button className="os-btn" type="button" onClick={() => void savePublic()}>
          Save public profile
        </button>
        {publicUsername ? (
          <Link href={`/u/${publicUsername}`} className="text-sm font-semibold text-accent">
            Open /u/{publicUsername}
          </Link>
        ) : null}
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Browser extension</h2>
        <p className="text-sm text-muted">Create a token for the Chrome extension. The extension fills forms and never submits them.</p>
        <button className="os-btn-secondary" type="button" onClick={() => void makeToken()}>
          Create extension token
        </button>
        {extensionToken ? <p className="break-all text-xs">{extensionToken}</p> : null}
      </section>
      <section className="os-card space-y-3 p-4">
        <h2 className="font-semibold">Audit log</h2>
        {(data?.audit ?? []).map((event) => (
          <p key={event.id} className="text-sm text-muted">
            {event.kind} {event.detail} · {event.created_at}
          </p>
        ))}
      </section>
      <section className="os-card p-4">
        <h2 className="font-semibold">Appearance</h2>
        <div className="mt-4">
          <ThemePreferenceControl />
        </div>
      </section>
      <section className="os-card p-4">
        <h2 className="font-semibold">Data</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="os-btn-secondary" type="button" onClick={() => void exportData()}>
            Download my data
          </button>
          <button className="os-btn-secondary" type="button" onClick={() => void deleteAccount()}>
            Delete account
          </button>
        </div>
        {status ? <p className="mt-3 text-sm">{status}</p> : null}
      </section>
    </div>
  );
}
