import { and, asc, desc, eq, inArray, lt, ne, notInArray, or, sql } from "drizzle-orm";
import {
  analysisRunOptions,
  analysisRuns,
  type AnalysisRun,
  type AnalysisRunOptions,
  type InsertAnalysisRun,
  type InsertAnalysisRunOptions,
} from "../../db/schema";
import { getDb } from "./connection";

export async function createAnalysisRun(
  data: InsertAnalysisRun
): Promise<void> {
  await getDb().insert(analysisRuns).values(data);
}

export async function findAnalysisRun(
  id: string
): Promise<AnalysisRun | undefined> {
  const rows = await getDb()
    .select()
    .from(analysisRuns)
    .where(eq(analysisRuns.id, id))
    .limit(1);
  return rows[0];
}

export async function saveAnalysisRunOptions(
  data: InsertAnalysisRunOptions
): Promise<void> {
  await getDb()
    .insert(analysisRunOptions)
    .values(data)
    .onConflictDoUpdate({
      target: analysisRunOptions.runId,
      set: { modelId: data.modelId, updatedAt: new Date() },
    });
}

export async function findAnalysisRunOptions(
  runId: string
): Promise<AnalysisRunOptions | undefined> {
  const rows = await getDb()
    .select()
    .from(analysisRunOptions)
    .where(eq(analysisRunOptions.runId, runId))
    .limit(1);
  return rows[0];
}

export async function listAnalysisRuns() {
  return getDb()
    .select({
      id: analysisRuns.id,
      title: analysisRuns.title,
      sourceKind: analysisRuns.sourceKind,
      sourceLocator: analysisRuns.sourceLocator,
      status: analysisRuns.status,
      currentStage: analysisRuns.currentStage,
      error: analysisRuns.error,
      createdAt: analysisRuns.createdAt,
      completedAt: analysisRuns.completedAt,
      updatedAt: analysisRuns.updatedAt,
    })
    .from(analysisRuns)
    .orderBy(desc(analysisRuns.createdAt))
    .limit(50);
}

export async function updateAnalysisRun(
  id: string,
  data: Partial<
    Pick<
      AnalysisRun,
      | "title"
      | "status"
      | "currentStage"
      | "report"
      | "sections"
      | "error"
      | "completedAt"
    >
  >
): Promise<void> {
  await getDb()
    .update(analysisRuns)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(analysisRuns.id, id));
}

// One statement, so two clicks cannot start the same run twice.
export async function requeueFailedRun(id: string): Promise<boolean> {
  const rows = await getDb()
    .update(analysisRuns)
    .set({
      status: "QUEUED",
      currentStage: "Waiting to continue",
      error: null,
      completedAt: null,
      updatedAt: new Date(),
    })
    .where(and(eq(analysisRuns.id, id), eq(analysisRuns.status, "FAILED")))
    .returning({ id: analysisRuns.id });
  return rows.length === 1;
}

export const STOPPED = "You stopped this scan. What it finished is kept.";
const BUSY = ["STARTING", "RUNNING", "STOPPING"];
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
// One model call lasts at most 8 minutes, and a stop is noticed within seconds. Past these times nothing is working on the run.
const abandoned = () =>
  or(
    and(inArray(analysisRuns.status, ["STARTING", "RUNNING"]), lt(analysisRuns.updatedAt, ago(10))),
    and(eq(analysisRuns.status, "STOPPING"), lt(analysisRuns.updatedAt, ago(1)))
  );
const ended = (error: string) => ({ status: "FAILED", currentStage: "Analysis stopped", error, completedAt: new Date(), updatedAt: new Date() });

// One statement claims the longest-waiting paper, and only if no other is being scanned.
export async function claimNextRun(): Promise<string | undefined> {
  await getDb().update(analysisRuns).set(ended("The scan stopped unexpectedly. What it finished is kept.")).where(abandoned());
  const next = getDb().select({ id: analysisRuns.id }).from(analysisRuns).where(eq(analysisRuns.status, "QUEUED")).orderBy(asc(analysisRuns.updatedAt), asc(analysisRuns.createdAt)).limit(1);
  const rows = await getDb()
    .update(analysisRuns)
    .set({ status: "STARTING", currentStage: "Starting", updatedAt: new Date() })
    .where(and(sql`${analysisRuns.id} = (${next})`, sql`not exists (select 1 from analysis_runs busy where busy.status in ('STARTING','RUNNING','STOPPING'))`))
    .returning({ id: analysisRuns.id });
  return rows[0]?.id;
}

// A waiting paper leaves the queue. A working scan is told to stop and closes itself, so it can never run twice.
export async function stopRun(id: string): Promise<boolean> {
  const mine = eq(analysisRuns.id, id);
  const waiting = await getDb().update(analysisRuns).set(ended("You took this paper out of the queue. Continue puts it back.")).where(and(mine, eq(analysisRuns.status, "QUEUED"))).returning({ id: analysisRuns.id });
  if (waiting.length) return true;
  const gone = await getDb().update(analysisRuns).set(ended(STOPPED)).where(and(mine, abandoned())).returning({ id: analysisRuns.id });
  if (gone.length) return true;
  await getDb().update(analysisRuns).set({ status: "STOPPING", currentStage: "Stopping", updatedAt: new Date() }).where(and(mine, inArray(analysisRuns.status, ["STARTING", "RUNNING"])));
  return BUSY.includes((await findAnalysisRun(id))?.status ?? "");
}

// False once the scan was stopped. Asked before every paid request.
export async function markStage(id: string, currentStage: string): Promise<boolean> {
  const rows = await getDb()
    .update(analysisRuns)
    .set({ status: "RUNNING", currentStage, updatedAt: new Date() })
    .where(and(eq(analysisRuns.id, id), notInArray(analysisRuns.status, ["STOPPING", "FAILED", "COMPLETE"])))
    .returning({ id: analysisRuns.id });
  return rows.length === 1;
}

export async function isStopped(id: string): Promise<boolean> {
  const rows = await getDb().select({ status: analysisRuns.status }).from(analysisRuns).where(eq(analysisRuns.id, id));
  return ["STOPPING", "FAILED"].includes(rows[0]?.status ?? "");
}

// Papers whose arguments were read and compared. Their sections may still be unfinished.
// Cloudflare stores a long report compressed, so SQL cannot look inside it. Those are opened one at a time.
export async function listReadyPapers() {
  const rows = await getDb()
    .select({
      id: analysisRuns.id,
      title: analysisRuns.title,
      createdAt: analysisRuns.createdAt,
      hash: analysisRuns.sourceContentHash,
      ready: sql<number | null>`case when json_valid(${analysisRuns.report}) then json_extract(${analysisRuns.report}, '$.paper.together') is not null end`,
    })
    .from(analysisRuns)
    .where(and(ne(analysisRuns.sourceKind, "series"), sql`${analysisRuns.report} is not null`))
    .orderBy(desc(analysisRuns.createdAt))
    .limit(100);
  const found = [];
  for (const { ready, ...row } of rows)
    if (ready ?? Boolean((await findAnalysisRun(row.id))?.report?.paper?.together)) found.push(row);
  return found;
}

export async function listSeries() {
  return getDb().select({ id: analysisRuns.id, report: analysisRuns.report }).from(analysisRuns).where(and(eq(analysisRuns.sourceKind, "series"), eq(analysisRuns.status, "COMPLETE"))).orderBy(desc(analysisRuns.createdAt)).limit(20);
}
