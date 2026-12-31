import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { sql } from "../db";

async function encryptionKey(): Promise<Buffer> {
  const fromEnv = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (fromEnv) {
    if (/^[0-9a-fA-F]{64}$/.test(fromEnv)) return Buffer.from(fromEnv, "hex");
    return Buffer.from(fromEnv.padEnd(32, "0").slice(0, 32));
  }
  const rows = await sql<{ value: string }>("select value from app_secrets where name = $1", [
    "token_encryption_key",
  ]);
  if (rows[0]?.value) return Buffer.from(rows[0].value, "hex");
  const generated = randomBytes(32);
  await sql(
    `insert into app_secrets (name, value) values ($1, $2)
     on conflict (name) do nothing`,
    ["token_encryption_key", generated.toString("hex")],
  );
  const stored = await sql<{ value: string }>("select value from app_secrets where name = $1", [
    "token_encryption_key",
  ]);
  return Buffer.from(stored[0]?.value ?? generated.toString("hex"), "hex");
}

export async function encryptSecret(plain: string): Promise<string> {
  const key = await encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${encrypted.toString("hex")}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [ivHex, tagHex, dataHex] = payload.split(".");
  if (!ivHex || !tagHex || !dataHex) throw new Error("Stored token is invalid.");
  const key = await encryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}
