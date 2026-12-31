import { sql } from "./db";
import { listFacts, listConnectors } from "./ingest/store";
import { getProfile, listResumes } from "./store";
import { listAudit } from "./auth/audit";
import { getUserById } from "./auth/users";

export async function exportUserData(owner: string) {
  const user = await getUserById(owner);
  const [profile, facts, resumes, connectors, applications, searches, notifications, chats, audit, publicProfile] =
    await Promise.all([
      getProfile(owner),
      listFacts(owner),
      listResumes(owner),
      listConnectors(owner),
      sql("select * from applications where owner_sub = $1", [owner]),
      sql("select * from saved_searches where owner_sub = $1", [owner]),
      sql("select id, kind, title, body, href, read_at, created_at from notifications where owner_sub = $1", [owner]),
      sql("select id, title, state, created_at, updated_at from chat_threads where owner_sub = $1", [owner]),
      listAudit(owner),
      sql("select username, visibility, field_visibility, contact_email from public_profiles where owner_sub = $1", [owner]),
    ]);
  return {
    exportedAt: new Date().toISOString(),
    account: user
      ? { id: user.id, name: user.name, email: user.email, username: user.username, emailVerified: user.emailVerified }
      : null,
    profile,
    facts,
    resumes,
    connectors,
    applications,
    searches,
    notifications,
    chats,
    audit,
    publicProfile: publicProfile[0] ?? null,
  };
}

export async function eraseAccount(owner: string): Promise<void> {
  await sql("delete from profile_facts where owner_sub = $1", [owner]);
  await sql("delete from profile_conflicts where owner_sub = $1", [owner]);
  await sql("delete from connector_accounts where owner_sub = $1", [owner]);
  await sql("delete from resumes where owner_sub = $1", [owner]);
  await sql("delete from profiles where owner_sub = $1", [owner]);
  await sql("delete from chat_messages where owner_sub = $1", [owner]);
  await sql("delete from chat_threads where owner_sub = $1", [owner]);
  await sql("delete from applications where owner_sub = $1", [owner]);
  await sql("delete from saved_searches where owner_sub = $1", [owner]);
  await sql("delete from notifications where owner_sub = $1", [owner]);
  await sql("delete from public_profiles where owner_sub = $1", [owner]);
  await sql("delete from audit_events where user_id = $1", [owner]);
  await sql("delete from mailbox where user_id = $1", [owner]);
  await sql("delete from known_devices where user_id = $1", [owner]);
  await sql("delete from extension_tokens where user_id = $1", [owner]);
  await sql("delete from backup_codes where user_id = $1", [owner]);
  await sql("delete from webauthn_credentials where user_id = $1", [owner]);
  await sql("delete from sessions where user_id = $1", [owner]);
  await sql("delete from accounts where user_id = $1", [owner]);
  await sql("delete from users where id = $1", [owner]);
}
