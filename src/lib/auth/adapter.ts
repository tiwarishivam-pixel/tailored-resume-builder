import type { Adapter, AdapterAccount, AdapterSession, AdapterUser } from "@auth/core/adapters";
import { sql } from "../db";
import { hashToken, newId } from "./tokens";
import { createUser, getUserByEmail, getUserById, updateUser } from "./users";

function toAdapterUser(user: {
  id: string;
  name: string;
  email: string;
  emailVerified: string | null;
  image: string | null;
}): AdapterUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified ? new Date(user.emailVerified) : null,
    image: user.image,
  };
}

export function OneSheetAdapter(): Adapter {
  return {
    async createUser(user) {
      const created = await createUser({
        name: user.name ?? "",
        email: user.email,
        emailVerified: Boolean(user.emailVerified),
      });
      return toAdapterUser(created);
    },
    async getUser(id) {
      const user = await getUserById(id);
      return user ? toAdapterUser(user) : null;
    },
    async getUserByEmail(email) {
      const user = await getUserByEmail(email);
      return user ? toAdapterUser(user) : null;
    },
    async getUserByAccount({ provider, providerAccountId }) {
      const rows = await sql<{ user_id: string }>(
        "select user_id from accounts where provider = $1 and provider_account_id = $2",
        [provider, providerAccountId],
      );
      if (!rows[0]) return null;
      const user = await getUserById(rows[0].user_id);
      return user ? toAdapterUser(user) : null;
    },
    async updateUser(user) {
      const updated = await updateUser(user.id, {
        name: user.name ?? undefined,
        email: user.email ?? undefined,
        emailVerified: user.emailVerified ? true : undefined,
        image: user.image ?? undefined,
      });
      return toAdapterUser(updated);
    },
    async linkAccount(account: AdapterAccount) {
      await sql(
        `insert into accounts (
          id, user_id, type, provider, provider_account_id, refresh_token, access_token,
          expires_at, token_type, scope, id_token, session_state
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        on conflict (provider, provider_account_id) do update set user_id = excluded.user_id`,
        [
          newId("acc"),
          account.userId,
          account.type,
          account.provider,
          account.providerAccountId,
          account.refresh_token ?? null,
          account.access_token ?? null,
          account.expires_at ?? null,
          account.token_type ?? null,
          account.scope ?? null,
          account.id_token ?? null,
          account.session_state ?? null,
        ],
      );
    },
    async createSession(session) {
      const id = newId("ses");
      const user = await getUserById(session.userId);
      await sql(
        `insert into sessions (id, session_token_hash, user_id, expires, two_factor_ok)
         values ($1, $2, $3, $4, $5)`,
        [id, hashToken(session.sessionToken), session.userId, session.expires.toISOString(), !user?.totpEnabled],
      );
      return session;
    },
    async getSessionAndUser(sessionToken) {
      const rows = await sql<Record<string, unknown>>(
        "select * from sessions where session_token_hash = $1",
        [hashToken(sessionToken)],
      );
      const row = rows[0];
      if (!row) return null;
      const user = await getUserById(String(row.user_id));
      if (!user) return null;
      const session: AdapterSession = {
        sessionToken,
        userId: user.id,
        expires: new Date(String(row.expires)),
      };
      return { session, user: toAdapterUser(user) };
    },
    async updateSession(session) {
      if (session.expires) {
        await sql("update sessions set expires = $2 where session_token_hash = $1", [
          hashToken(session.sessionToken),
          session.expires.toISOString(),
        ]);
      }
      return session as AdapterSession;
    },
    async deleteSession(sessionToken) {
      await sql("delete from sessions where session_token_hash = $1", [hashToken(sessionToken)]);
    },
    async createVerificationToken(token) {
      await sql(
        `insert into verification_tokens (identifier, token_hash, purpose, expires)
         values ($1, $2, 'authjs', $3)
         on conflict (identifier, purpose, token_hash) do nothing`,
        [token.identifier, token.token, token.expires.toISOString()],
      );
      return token;
    },
    async useVerificationToken({ identifier, token }) {
      const rows = await sql<{ expires: string }>(
        `select expires from verification_tokens
         where identifier = $1 and purpose = 'authjs' and token_hash = $2`,
        [identifier, token],
      );
      await sql(
        `delete from verification_tokens where identifier = $1 and purpose = 'authjs' and token_hash = $2`,
        [identifier, token],
      );
      if (!rows[0]) return null;
      return { identifier, token, expires: new Date(rows[0].expires) };
    },
  };
}
