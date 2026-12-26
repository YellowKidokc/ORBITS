import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import type { makeRecord } from "../contracts/record";
import type { OrbitsReport } from "@contracts/orbits";
import type { SeriesReading } from "@contracts/series";

export const analysisRuns = sqliteTable("analysis_runs", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  sourceKind: text("source_kind").notNull(),
  sourceLocator: text("source_locator").notNull(),
  sourceAuthor: text("source_author").notNull().default("Not supplied"),
  sourcePublishedAt: text("source_published_at")
    .notNull()
    .default("Not supplied"),
  sourceContentHash: text("source_content_hash").notNull(),
  sourceCharCount: integer("source_char_count").notNull(),
  sourceTruncated: integer("source_truncated", { mode: "boolean" })
    .notNull()
    .default(false),
  sourceText: text("source_text").notNull(),
  status: text("status").notNull(),
  currentStage: text("current_stage").notNull(),
  // Holds only the paper reading until the scan finishes, then the whole record.
  report: text("report", { mode: "json" }).$type<
    Partial<Awaited<ReturnType<typeof makeRecord>>> & { series?: SeriesReading }
  >(),
  sections: text("sections", { mode: "json" }).$type<OrbitsReport[]>(),
  error: text("error"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch()*1000)`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch()*1000)`)
    .notNull(),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});

export const analysisRunOptions = sqliteTable("analysis_run_options", {
  runId: text("run_id").primaryKey(),
  modelId: text("model_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch()*1000)`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch()*1000)`)
    .notNull(),
});

// Your own marks and axioms. Kept apart from the scan, so a scan can never overwrite them.
export const ownRecords = sqliteTable("own_records", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  runId: text("run_id").notNull(),
  body: text("body", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  history: text("history", { mode: "json" }).$type<{ body: Record<string, unknown>; until: string }[]>().notNull(),
  removed: integer("removed", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export type AnalysisRun = typeof analysisRuns.$inferSelect;
export type InsertAnalysisRun = typeof analysisRuns.$inferInsert;
export type AnalysisRunOptions = typeof analysisRunOptions.$inferSelect;
export type InsertAnalysisRunOptions = typeof analysisRunOptions.$inferInsert;
