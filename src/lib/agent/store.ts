import { sql } from "../db";
import { emptyThreadState, type ThreadState } from "./types";

export type ChatThread = {
  id: string;
  title: string;
  state: ThreadState;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: unknown;
  createdAt: string;
};

function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function listThreads(owner: string): Promise<ChatThread[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, title, state, updated_at from chat_threads where owner_sub = $1 order by updated_at desc`,
    [owner],
  );
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    state: { ...emptyThreadState(), ...(row.state as ThreadState) },
    updatedAt: String(row.updated_at),
  }));
}

export async function getThread(owner: string, id: string): Promise<ChatThread | null> {
  const rows = await sql<Record<string, unknown>>(
    `select id, title, state, updated_at from chat_threads where owner_sub = $1 and id = $2`,
    [owner, id],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    title: String(row.title),
    state: { ...emptyThreadState(), ...(row.state as ThreadState) },
    updatedAt: String(row.updated_at),
  };
}

export async function createThread(owner: string, title = "New chat"): Promise<ChatThread> {
  const id = newId("chat");
  await sql(`insert into chat_threads (id, owner_sub, title, state) values ($1, $2, $3, $4::jsonb)`, [
    id,
    owner,
    title,
    JSON.stringify(emptyThreadState()),
  ]);
  return { id, title, state: emptyThreadState(), updatedAt: new Date().toISOString() };
}

export async function saveThreadState(owner: string, id: string, state: ThreadState, title?: string): Promise<void> {
  await sql(
    `update chat_threads set state = $3::jsonb, title = coalesce($4, title), updated_at = now()
     where owner_sub = $1 and id = $2`,
    [owner, id, JSON.stringify(state), title ?? null],
  );
}

export async function listMessages(owner: string, threadId: string): Promise<ChatMessage[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, role, content, created_at from chat_messages
     where owner_sub = $1 and thread_id = $2 order by created_at asc`,
    [owner, threadId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    createdAt: String(row.created_at),
  }));
}

export async function appendMessage(
  owner: string,
  threadId: string,
  role: "user" | "assistant",
  content: unknown,
): Promise<void> {
  await sql(
    `insert into chat_messages (id, thread_id, owner_sub, role, content) values ($1, $2, $3, $4, $5::jsonb)`,
    [newId("msg"), threadId, owner, role, JSON.stringify(content)],
  );
}
