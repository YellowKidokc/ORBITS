import { analysisRouter } from "./analysisRouter";
import { createRouter, publicQuery } from "./middleware";
import { sourceRouter } from "./sourceRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  analysis: analysisRouter,
  source: sourceRouter,
});

export type AppRouter = typeof appRouter;
