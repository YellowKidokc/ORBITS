import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { MAX_SOURCE_CHARS, reportSchema } from "@contracts/orbits";
import {
  createAnalysisRun,
  findAnalysisRun,
  listAnalysisRuns,
  saveAnalysisRunOptions,
  updateAnalysisRun,
} from "./queries/analysis";
import { createRouter, publicQuery } from "./middleware";
import { executeAnalysis } from "./ai/run-analysis";
import { listModels } from "./ai/ai-client";
import { log } from "./lib/logger";

const startInput = z.object({
  title: z.string().trim().min(2).max(240),
  kind: z.enum(["paper", "news", "essay", "web", "story", "report", "other"]),
  locator: z.string().trim().min(1).max(2000),
  author: z.string().trim().max(512).default("Not supplied"),
  publishedAt: z.string().trim().max(128).default("Not supplied"),
  text: z
    .string()
    .min(
      120,
      "Add at least 120 characters so the analysis has enough source to read."
    )
    .max(MAX_SOURCE_CHARS),
  originalCharCount: z.number().int().nonnegative().max(100_000_000),
  truncated: z.boolean().refine(v => !v, "Submit the complete source."),
  modelId: z.string().max(128).optional(),
});

export const analysisRouter = createRouter({
  list: publicQuery.query(() => listAnalysisRuns()),
  models: publicQuery.query(() => listModels()),

  byId: publicQuery
    .input(z.object({ id: z.string().min(1).max(64) }))
    .query(async ({ input }) => {
      const run = await findAnalysisRun(input.id);
      if (!run)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Analysis run not found.",
        });
      return {
        id: run.id,
        title: run.title,
        sourceKind: run.sourceKind,
        sourceLocator: run.sourceLocator,
        status: run.status,
        currentStage: run.currentStage,
        error: run.error,
        createdAt: run.createdAt,
        completedAt: run.completedAt,
        sections: (run.report?.reports ?? run.sections ?? []).map(section =>
          reportSchema.parse(section)
        ),
        report: run.report?.reports[0] ?? null,
      };
    }),

  start: publicQuery.input(startInput).mutation(async ({ input }) => {
    if (
      input.text.trim().length < 120 ||
      input.originalCharCount !== input.text.length
    ) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Submit the full source with at least 120 characters.",
      });
    }
    const id = randomUUID();
    const contentHash = createHash("sha256").update(input.text).digest("hex");
    await createAnalysisRun({
      id,
      title: input.title,
      sourceKind: input.kind,
      sourceLocator: input.locator,
      sourceAuthor: input.author || "Not supplied",
      sourcePublishedAt: input.publishedAt || "Not supplied",
      sourceContentHash: `sha256:${contentHash}`,
      sourceCharCount: input.text.length,
      sourceTruncated: input.truncated,
      sourceText: input.text,
      status: "QUEUED",
      currentStage: "Queued for analysis",
    });
    await saveAnalysisRunOptions({ runId: id, modelId: input.modelId });
    void executeAnalysis(id).catch(async error => {
      const message = error instanceof Error ? error.message : String(error);
      log.error("ORBITS background run escaped its error boundary", {
        runId: id,
        error: message,
      });
      await updateAnalysisRun(id, {
        status: "FAILED",
        currentStage: "Analysis stopped",
        error: "The run stopped unexpectedly. No automatic retry was made.",
        completedAt: new Date(),
      });
    });
    return { id };
  }),
});
