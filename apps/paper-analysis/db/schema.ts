import { boolean, int, json, longtext, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { OrbitsReport } from "@contracts/orbits";

export const analysisRuns = mysqlTable("analysis_runs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  title: varchar("title", { length: 512 }).notNull(),
  sourceKind: varchar("source_kind", { length: 24 }).notNull(),
  sourceLocator: text("source_locator").notNull(),
  sourceAuthor: varchar("source_author", { length: 512 }).notNull().default("Not supplied"),
  sourcePublishedAt: varchar("source_published_at", { length: 128 }).notNull().default("Not supplied"),
  sourceContentHash: varchar("source_content_hash", { length: 80 }).notNull(),
  sourceCharCount: int("source_char_count", { unsigned: true }).notNull(),
  sourceTruncated: boolean("source_truncated").notNull().default(false),
  sourceText: longtext("source_text").notNull(),
  status: varchar("status", { length: 24 }).notNull(),
  currentStage: varchar("current_stage", { length: 64 }).notNull(),
  report: json("report").$type<OrbitsReport>(),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const analysisRunOptions = mysqlTable("analysis_run_options", {
  runId: varchar("run_id", { length: 36 }).primaryKey(),
  modelId: varchar("model_id", { length: 128 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type AnalysisRun = typeof analysisRuns.$inferSelect;
export type InsertAnalysisRun = typeof analysisRuns.$inferInsert;
export type AnalysisRunOptions = typeof analysisRunOptions.$inferSelect;
export type InsertAnalysisRunOptions = typeof analysisRunOptions.$inferInsert;
