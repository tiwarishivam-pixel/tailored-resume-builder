import { sql } from "../db";
import { emptyProfile, type Profile } from "../schema";
import { getProfile, saveProfile } from "../store";
import { decryptSecret, encryptSecret } from "./crypto";
import { factsFromProfile, profileFromFacts } from "./merge";
import type { ConnectorId, ProfileConflict, ProfileFact } from "./types";

export async function listFacts(owner: string): Promise<ProfileFact[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, kind, label, payload, provenance, confidence, status
     from profile_facts where owner_sub = $1 order by created_at asc`,
    [owner],
  );
  return rows.map((row) => ({
    id: String(row.id),
    kind: row.kind as ProfileFact["kind"],
    label: String(row.label),
    payload: row.payload as Record<string, unknown>,
    provenance: row.provenance as ProfileFact["provenance"],
    confidence: Number(row.confidence ?? 0.7),
    status: row.status as ProfileFact["status"],
  }));
}

export async function replaceFacts(owner: string, facts: ProfileFact[]): Promise<void> {
  await sql("delete from profile_facts where owner_sub = $1", [owner]);
  for (const fact of facts) {
    await sql(
      `insert into profile_facts (id, owner_sub, kind, label, payload, provenance, confidence, status)
       values ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8)`,
      [
        fact.id,
        owner,
        fact.kind,
        fact.label,
        JSON.stringify(fact.payload),
        JSON.stringify(fact.provenance),
        fact.confidence,
        fact.status,
      ],
    );
  }
}

export async function listConflicts(owner: string): Promise<ProfileConflict[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, field, left_fact_id, right_fact_id, detail, status
     from profile_conflicts where owner_sub = $1 order by created_at asc`,
    [owner],
  );
  return rows.map((row) => ({
    id: String(row.id),
    field: String(row.field),
    leftFactId: String(row.left_fact_id),
    rightFactId: String(row.right_fact_id),
    detail: String(row.detail),
    status: row.status as ProfileConflict["status"],
  }));
}

export async function replaceConflicts(owner: string, conflicts: ProfileConflict[]): Promise<void> {
  await sql("delete from profile_conflicts where owner_sub = $1", [owner]);
  for (const conflict of conflicts) {
    await sql(
      `insert into profile_conflicts (id, owner_sub, field, left_fact_id, right_fact_id, detail, status)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [conflict.id, owner, conflict.field, conflict.leftFactId, conflict.rightFactId, conflict.detail, conflict.status],
    );
  }
}

export async function getConnector(owner: string, connector: ConnectorId) {
  const rows = await sql<Record<string, unknown>>(
    `select connector, status, consent_at, last_sync_at, token_cipher, meta
     from connector_accounts where owner_sub = $1 and connector = $2`,
    [owner, connector],
  );
  return rows[0] ?? null;
}

export async function listConnectors(owner: string) {
  return sql<Record<string, unknown>>(
    `select connector, status, consent_at, last_sync_at, meta
     from connector_accounts where owner_sub = $1`,
    [owner],
  );
}

export async function saveConnector(
  owner: string,
  connector: ConnectorId,
  input: { status: string; token?: string; meta?: Record<string, unknown> },
): Promise<void> {
  const cipher = input.token ? await encryptSecret(input.token) : null;
  await sql(
    `insert into connector_accounts (owner_sub, connector, status, consent_at, last_sync_at, token_cipher, meta)
     values ($1,$2,$3, now(), now(), $4, $5::jsonb)
     on conflict (owner_sub, connector) do update set
       status = excluded.status,
       consent_at = coalesce(connector_accounts.consent_at, now()),
       last_sync_at = now(),
       token_cipher = coalesce(excluded.token_cipher, connector_accounts.token_cipher),
       meta = excluded.meta`,
    [owner, connector, input.status, cipher, JSON.stringify(input.meta ?? {})],
  );
}

export async function readConnectorToken(owner: string, connector: ConnectorId): Promise<string | null> {
  const row = await getConnector(owner, connector);
  const cipher = row?.token_cipher ? String(row.token_cipher) : "";
  if (!cipher) return null;
  return decryptSecret(cipher);
}

export async function disconnectConnector(owner: string, connector: ConnectorId): Promise<void> {
  await sql("delete from connector_accounts where owner_sub = $1 and connector = $2", [owner, connector]);
}

export async function syncVerifiedProfile(owner: string): Promise<Profile> {
  const facts = await listFacts(owner);
  if (!facts.length) return getProfile(owner);
  const profile = profileFromFacts(facts);
  if (!profile.contact.fullName) {
    const current = await getProfile(owner);
    if (current.contact.fullName) return current;
  }
  await saveProfile(owner, profile.contact.fullName ? profile : emptyProfile());
  return profile.contact.fullName ? profile : await getProfile(owner);
}

export async function markProfileVerified(owner: string, profile: Profile): Promise<void> {
  await replaceFacts(owner, factsFromProfile(profile, "form", "profile-form"));
  await replaceConflicts(owner, []);
  await saveProfile(owner, profile);
}

export async function getGenerationProfile(owner: string): Promise<Profile> {
  const facts = await listFacts(owner);
  if (facts.some((fact) => fact.status === "verified")) {
    const profile = profileFromFacts(facts);
    if (profile.contact.fullName) return profile;
  }
  return getProfile(owner);
}

export async function deleteUserData(owner: string): Promise<void> {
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
}
