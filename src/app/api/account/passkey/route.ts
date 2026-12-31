import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { requireViewer, privateJson } from "@/lib/auth";
import { writeAudit } from "@/lib/auth/audit";
import { saveChallenge, takeChallenge } from "@/lib/auth/challenges";
import { guardPost, withSession } from "@/lib/auth/http";
import { readCookie, requestOrigin } from "@/lib/auth/request";
import { createSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { getUserByEmail, getUserById } from "@/lib/auth/users";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/request";
import { sql } from "@/lib/db";

function rp(request: Request) {
  const url = new URL(request.url);
  return { rpID: url.hostname, origin: requestOrigin(request) };
}

function b64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function fromB64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, "base64url"));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    email?: string;
    challengeId?: string;
    response?: unknown;
  };
  const { rpID, origin } = rp(request);

  if (body.action === "login-options") {
    const csrf = guardPost(request);
    if (csrf) return csrf;
    const limited = await consumeRateLimit(`passkey-options:${clientIp(request)}`, 8);
    if (!limited.ok) return privateJson({ error: limited.error }, 429);
    const user = body.email ? await getUserByEmail(body.email) : null;
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "preferred",
    });
    const challengeId = await saveChallenge({
      userId: user?.id ?? null,
      kind: "passkey-login",
      payload: options.challenge,
    });
    return privateJson({ options, challengeId });
  }

  if (body.action === "login") {
    const csrf = guardPost(request);
    if (csrf) return csrf;
    const limited = await consumeRateLimit(`passkey-login:${clientIp(request)}`, 8);
    if (!limited.ok) return privateJson({ error: limited.error }, 429);
    const challenge = body.challengeId ? await takeChallenge(body.challengeId, "passkey-login") : null;
    if (!challenge || !body.response) return privateJson({ error: "Passkey sign-in failed." }, 401);
    const response = body.response as { id: string };
    const rows = await sql<{ id: string; user_id: string; public_key: string; counter: number }>(
      "select id, user_id, public_key, counter from webauthn_credentials where id = $1",
      [response.id],
    );
    const cred = rows[0];
    if (!cred) return privateJson({ error: "Passkey sign-in failed." }, 401);
    const verified = await verifyAuthenticationResponse({
      response: body.response as never,
      expectedChallenge: challenge.payload,
      expectedOrigin: origin,
      expectedRPID: rpID,
      authenticator: {
        credentialID: fromB64(cred.id),
        credentialPublicKey: fromB64(cred.public_key),
        counter: cred.counter,
      },
    });
    if (!verified.verified) return privateJson({ error: "Passkey sign-in failed." }, 401);
    await sql("update webauthn_credentials set counter = $2 where id = $1", [
      cred.id,
      verified.authenticationInfo.newCounter,
    ]);
    const user = await getUserById(cred.user_id);
    if (!user) return privateJson({ error: "Passkey sign-in failed." }, 401);
    const created = await createSession({
      user,
      request,
      twoFactorOk: true,
      rotateFrom: readCookie(request, SESSION_COOKIE),
    });
    await writeAudit({ userId: user.id, kind: "passkey_sign_in" });
    return withSession({ ok: true }, created.token, request);
  }

  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const user = await getUserById(viewer.sub);
  if (!user) return privateJson({ error: "Account not found." }, 404);

  if (body.action === "register-options") {
    const existing = await sql<{ id: string }>("select id from webauthn_credentials where user_id = $1", [user.id]);
    const options = await generateRegistrationOptions({
      rpName: "OneSheet",
      rpID,
      userID: user.id,
      userName: user.email,
      userDisplayName: user.name || user.email,
      excludeCredentials: existing.map((cred) => ({ id: Buffer.from(cred.id, "base64url"), type: "public-key" as const })),
      authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
    });
    const challengeId = await saveChallenge({ userId: user.id, kind: "passkey-register", payload: options.challenge });
    return privateJson({ options, challengeId });
  }

  if (body.action === "register") {
    const challenge = body.challengeId ? await takeChallenge(body.challengeId, "passkey-register") : null;
    if (!challenge || !body.response) return privateJson({ error: "Passkey setup expired. Try again." }, 400);
    const verified = await verifyRegistrationResponse({
      response: body.response as never,
      expectedChallenge: challenge.payload,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });
    if (!verified.verified || !verified.registrationInfo) {
      return privateJson({ error: "Could not save that passkey." }, 400);
    }
    const info = verified.registrationInfo;
    await sql(
      `insert into webauthn_credentials (id, user_id, public_key, counter)
       values ($1, $2, $3, $4)
       on conflict (id) do update set public_key = excluded.public_key, counter = excluded.counter`,
      [b64(info.credentialID), user.id, b64(info.credentialPublicKey), info.counter],
    );
    await writeAudit({ userId: user.id, kind: "passkey_add" });
    return privateJson({ ok: true });
  }

  if (body.action === "remove" && typeof (body as { id?: string }).id === "string") {
    await sql("delete from webauthn_credentials where user_id = $1 and id = $2", [
      user.id,
      (body as { id: string }).id,
    ]);
    await writeAudit({ userId: user.id, kind: "passkey_remove" });
    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unknown passkey action." }, 400);
}
