import { and, asc, eq, sql } from "drizzle-orm";
import { ownRecords } from "../../db/schema";
import { getDb } from "./connection";

let ready: Promise<unknown> | undefined;
// Made on first use, so an existing database gains the table without a separate step.
function table() {
  ready ??= getDb()
    .run(sql`CREATE TABLE IF NOT EXISTS own_records (id text PRIMARY KEY NOT NULL, kind text NOT NULL, run_id text NOT NULL, body text NOT NULL, history text NOT NULL, removed integer NOT NULL DEFAULT 0, created_at integer NOT NULL, updated_at integer NOT NULL)`)
    .catch(error => {
      ready = undefined;
      throw error;
    });
  return ready;
}

export async function listOwn(kind: "mark" | "axiom", runId = "") {
  await table();
  return getDb()
    .select()
    .from(ownRecords)
    .where(and(eq(ownRecords.kind, kind), eq(ownRecords.runId, runId)))
    .orderBy(asc(ownRecords.createdAt));
}

// Every earlier wording stays in the history. Removing hides a record and deletes nothing.
export async function saveOwn(kind: "mark" | "axiom", runId: string, id: string | undefined, body: Record<string, unknown>) {
  const now = new Date();
  if (!id) {
    await table();
    const made = crypto.randomUUID();
    await getDb().insert(ownRecords).values({ id: made, kind, runId, body, history: [], removed: false, createdAt: now, updatedAt: now });
    return made;
  }
  const old = (await listOwn(kind, runId)).find(r => r.id === id && !r.removed);
  if (!old) return null;
  await getDb()
    .update(ownRecords)
    .set({ body, history: [...old.history, { body: old.body, until: now.toISOString() }], updatedAt: now })
    .where(eq(ownRecords.id, id));
  return id;
}

// Eight values a row, twelve rows a statement: D1 allows 100 values at once.
export async function addOwnAxioms(bodies: Record<string, unknown>[]) {
  await table();
  const now = Date.now();
  // One millisecond apart, so the order and the codes stay as uploaded.
  const rows = bodies.map((body, i) => ({ id: crypto.randomUUID(), kind: "axiom", runId: "", body, history: [], removed: false, createdAt: new Date(now + i), updatedAt: new Date(now) }));
  for (let i = 0; i < rows.length; i += 12) await getDb().insert(ownRecords).values(rows.slice(i, i + 12));
}

export async function removeOwn(kind: "mark" | "axiom", id: string) {
  await table();
  await getDb()
    .update(ownRecords)
    .set({ removed: true, updatedAt: new Date() })
    .where(and(eq(ownRecords.id, id), eq(ownRecords.kind, kind)));
}
