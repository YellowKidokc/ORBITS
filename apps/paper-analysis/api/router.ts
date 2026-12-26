import { analysisRouter } from "./analysisRouter";
import { ownRouter } from "./ownRouter";
import { createRouter, publicQuery } from "./middleware";
import { sourceRouter } from "./sourceRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  analysis: analysisRouter,
  source: sourceRouter,
  own: ownRouter,
});

export type AppRouter = typeof appRouter;
