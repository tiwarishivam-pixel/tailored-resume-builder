import { sql } from "../db";
import { newId } from "./tokens";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  emailVerified: string | null;
  image: string | null;
  passwordHash: string | null;
  username: string | null;
  totpEnabled: boolean;
  totpSecretCipher: string | null;
};

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email),
    emailVerified: row.email_verified ? String(row.email_verified) : null,
    image: row.image ? String(row.image) : null,
    passwordHash: row.password_hash ? String(row.password_hash) : null,
    username: row.username ? String(row.username) : null,
    totpEnabled: Boolean(row.totp_enabled),
    totpSecretCipher: row.totp_secret_cipher ? String(row.totp_secret_cipher) : null,
  };
}

export async function getUserById(id: string): Promise<UserRecord | null> {
  const rows = await sql<Record<string, unknown>>("select * from users where id = $1", [id]);
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  const rows = await sql<Record<string, unknown>>("select * from users where lower(email) = lower($1)", [email]);
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function createUser(input: {
  id?: string;
  name: string;
  email: string;
  passwordHash?: string | null;
  emailVerified?: boolean;
  username?: string | null;
}): Promise<UserRecord> {
  const id = input.id ?? newId("usr");
  await sql(
    `insert into users (id, name, email, email_verified, password_hash, username)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      input.name,
      input.email.toLowerCase(),
      input.emailVerified ? new Date().toISOString() : null,
      input.passwordHash ?? null,
      input.username ?? null,
    ],
  );
  const user = await getUserById(id);
  if (!user) throw new Error("Could not create the account.");
  return user;
}

export async function updateUser(
  id: string,
  patch: Partial<{
    name: string;
    email: string;
    emailVerified: boolean;
    passwordHash: string | null;
    username: string | null;
    totpEnabled: boolean;
    totpSecretCipher: string | null;
    image: string | null;
  }>,
): Promise<UserRecord> {
  const current = await getUserById(id);
  if (!current) throw new Error("Account not found.");
  await sql(
    `update users set
      name = $2,
      email = $3,
      email_verified = $4,
      password_hash = $5,
      username = $6,
      totp_enabled = $7,
      totp_secret_cipher = $8,
      image = $9,
      updated_at = now()
     where id = $1`,
    [
      id,
      patch.name ?? current.name,
      (patch.email ?? current.email).toLowerCase(),
      patch.emailVerified === undefined ? current.emailVerified : patch.emailVerified ? new Date().toISOString() : null,
      patch.passwordHash === undefined ? current.passwordHash : patch.passwordHash,
      patch.username === undefined ? current.username : patch.username,
      patch.totpEnabled ?? current.totpEnabled,
      patch.totpSecretCipher === undefined ? current.totpSecretCipher : patch.totpSecretCipher,
      patch.image === undefined ? current.image : patch.image,
    ],
  );
  const user = await getUserById(id);
  if (!user) throw new Error("Account not found.");
  return user;
}

export async function ensureDemoUser(): Promise<UserRecord> {
  const existing = await getUserById("user:dev");
  const user =
    existing ??
    (await createUser({
      id: "user:dev",
      name: "Demo User",
      email: "dev@example.com",
      emailVerified: true,
      username: "demo",
    }));
  const { seedDemoProfile } = await import("../demo-seed");
  await seedDemoProfile();
  return user;
}
