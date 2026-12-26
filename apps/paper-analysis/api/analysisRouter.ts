import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { atlasPaper } from "@contracts/atlas";
import { atlasSeries, seriesPlanSchema } from "@contracts/series";
import { MAX_SOURCE_CHARS, reportSchema } from "@contracts/orbits";
import {
  createAnalysisRun,
  findAnalysisRun,
  listAnalysisRuns,
  listReadyPapers,
  listSeries,
  requeueFailedRun,
  stopRun,
  saveAnalysisRunOptions,
} from "./queries/analysis";
import { createRouter, publicQuery } from "./middleware";
import { marksOf } from "./ownRouter";
import { startNext } from "./queue";
import { listModels } from "./ai/ai-client";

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
        report: run.report?.reports?.[0] ?? null,
        paper: run.report?.paper ?? null,
        series: run.report?.series ?? null,
      };
    }),

  readyPapers: publicQuery.query(() => listReadyPapers()),
  atlasSeries: publicQuery.query(async () => (await listSeries()).flatMap(s => (s.report?.series?.whole ? [atlasSeries(s.id, s.report.series)] : []))),

  // A series waits in the same queue as a paper. Its papers are already read, so only their readings are compared.
  startSeries: publicQuery.input(seriesPlanSchema).mutation(async ({ input }) => {
    const ready = new Set((await listReadyPapers()).map(p => p.id));
    if (!input.papers.every(p => ready.has(p)))
      throw new TRPCError({ code: "BAD_REQUEST", message: "Each paper needs a finished 13-level reading first." });
    const id = randomUUID();
    const text = JSON.stringify(input);
    await createAnalysisRun({
      id, title: input.title, sourceKind: "series", sourceLocator: `${input.papers.length} saved papers`,
      sourceContentHash: "sha256:" + createHash("sha256").update(text).digest("hex"), sourceCharCount: text.length, sourceText: text,
      status: "QUEUED", currentStage: "Waiting its turn",
    });
    await startNext();
    return { id };
  }),

  // One paper at a time, so many long papers never have to fit in memory together.
  atlasPaper: publicQuery
    .input(z.object({ id: z.string().min(1).max(64) }))
    .query(async ({ input }) => {
      const run = await findAnalysisRun(input.id);
      if (!run) throw new TRPCError({ code: "NOT_FOUND", message: "Analysis run not found." });
      return atlasPaper(run.id, run.title, run.report?.paper, run.sourceText, await marksOf(run.id));
    }),

  stop: publicQuery.input(z.object({ id: z.string().min(1).max(64) })).mutation(async ({ input }) => {
    if (!(await stopRun(input.id))) throw new TRPCError({ code: "BAD_REQUEST", message: "This scan is not running or waiting." });
    await startNext();
  }),

  // Moves the queue on if something left it standing.
  next: publicQuery.mutation(() => startNext()),

  // Picks up a stopped run. Finished sections are kept and not paid for again.
  resume: publicQuery
    .input(z.object({ id: z.string().min(1).max(64) }))
    .mutation(async ({ input }) => {
      if (!(await requeueFailedRun(input.id)))
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only a stopped run can be continued.",
        });
      await startNext();
      return { id: input.id };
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
      currentStage: "Waiting its turn",
    });
    await saveAnalysisRunOptions({ runId: id, modelId: input.modelId });
    await startNext();
    return { id };
  }),
});
