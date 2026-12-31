import nodemailer from "nodemailer";
import { sql } from "../db";
import { newId } from "./tokens";

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim());
}

export function authPreviewAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ALLOW_AUTH_PREVIEW === "true";
}

export function productionMailUnavailable(): boolean {
  return process.env.NODE_ENV === "production" && !smtpConfigured();
}

export function publicMailPayload(mail: { delivered: boolean; preview?: string }): { ok: true; preview?: string } {
  if (authPreviewAllowed() && !mail.delivered && mail.preview) {
    return { ok: true, preview: mail.preview };
  }
  return { ok: true };
}

export async function sendMail(input: {
  userId?: string;
  email: string;
  subject: string;
  body: string;
}): Promise<{ delivered: boolean; preview?: string }> {
  await sql(
    `insert into mailbox (id, user_id, email, subject, body) values ($1, $2, $3, $4, $5)`,
    [newId("mail"), input.userId ?? null, input.email, input.subject, input.body],
  );
  if (!smtpConfigured()) {
    return { delivered: false, preview: input.body };
  }
  const port = Number(process.env.SMTP_PORT || "587");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: input.email,
    subject: input.subject,
    text: input.body,
  });
  return { delivered: true };
}

export async function latestMailbox(email: string) {
  return sql<{ id: string; subject: string; body: string; created_at: string }>(
    `select id, subject, body, created_at from mailbox where email = $1 order by created_at desc limit 8`,
    [email],
  );
}
