import * as OTPAuth from "otpauth";
import { hashPassword, verifyPassword } from "./password";
import { randomToken } from "./tokens";
import { sql } from "../db";
import { newId } from "./tokens";

export function newTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function totpUri(email: string, secret: string): string {
  return new OTPAuth.TOTP({
    issuer: "OneSheet",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).toString();
}

export function verifyTotp(secret: string, token: string): boolean {
  const totp = new OTPAuth.TOTP({
    issuer: "OneSheet",
    label: "OneSheet",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  return totp.validate({ token: token.replace(/\s/g, ""), window: 1 }) !== null;
}

export async function replaceBackupCodes(userId: string): Promise<string[]> {
  await sql("delete from backup_codes where user_id = $1", [userId]);
  const codes = Array.from({ length: 8 }, () => randomToken(5).slice(0, 8).toUpperCase());
  for (const code of codes) {
    await sql("insert into backup_codes (id, user_id, code_hash) values ($1, $2, $3)", [
      newId("bak"),
      userId,
      await hashPassword(code),
    ]);
  }
  return codes;
}

export async function consumeBackupCode(userId: string, code: string): Promise<boolean> {
  const rows = await sql<{ id: string; code_hash: string }>(
    "select id, code_hash from backup_codes where user_id = $1 and used_at is null",
    [userId],
  );
  for (const row of rows) {
    if (await verifyPassword(row.code_hash, code.trim().toUpperCase())) {
      await sql("update backup_codes set used_at = now() where id = $1", [row.id]);
      return true;
    }
  }
  return false;
}
