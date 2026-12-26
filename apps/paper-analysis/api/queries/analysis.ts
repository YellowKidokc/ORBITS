import { and, desc, eq } from "drizzle-orm";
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
      currentStage: "Queued to continue",
      error: null,
      completedAt: null,
      updatedAt: new Date(),
    })
    .where(and(eq(analysisRuns.id, id), eq(analysisRuns.status, "FAILED")))
    .returning({ id: analysisRuns.id });
  return rows.length === 1;
}
