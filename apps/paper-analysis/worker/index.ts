import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import * as pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { timingSafeEqual, createHash } from "node:crypto";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "../api/router";
import { createContext } from "../api/context";
import { executeAnalysis } from "../api/ai/run-analysis";
import { startNext } from "../api/queue";
import { findAnalysisRun, updateAnalysisRun } from "../api/queries/analysis";

type Env = {
  ASSETS: Fetcher;
  ORBITS_PASSWORD?: string;
};

// The PDF reader looks here first. It cannot load a separate file on Cloudflare.
(globalThis as Record<string, unknown>).pdfjsWorker = pdfWorker;

// Every page and every call needs the password. Without one set, nothing is served.
function refusal(request: Request, env: Env): Response | null {
  const password = env.ORBITS_PASSWORD ?? "";
  if (password.length < 12)
    return new Response(
      "ORBITS is locked. Set ORBITS_PASSWORD to at least 12 characters in the Cloudflare settings for this Worker.",
      { status: 503 }
    );
  const [kind, value = ""] = (request.headers.get("authorization") ?? "").split(" ");
  let given = "";
  try {
    const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
    const pair = new TextDecoder().decode(bytes);
    given = pair.slice(pair.indexOf(":") + 1);
  } catch {
    // Not a valid sign-in. The comparison below refuses it.
  }
  const digest = (text: string) => createHash("sha256").update(text).digest();
  if (kind.toLowerCase() === "basic" && timingSafeEqual(digest(given), digest(password)))
    return null;
  return new Response("Sign in to open ORBITS.", {
    status: 401,
    headers: { "www-authenticate": 'Basic realm="ORBITS", charset="UTF-8"' },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const refused = refusal(request, env);
    if (refused) return refused;
    const url = new URL(request.url);
    // A page on another site must not be able to start a paid run.
    const origin = request.headers.get("origin");
    if (request.method !== "GET" && request.method !== "HEAD" && origin !== url.origin)
      return new Response("Not allowed", { status: 403 });
    if (url.pathname.startsWith("/api/trpc/"))
      return fetchRequestHandler({
        endpoint: "/api/trpc",
        req: request,
        router: appRouter,
        createContext,
      });
    if (url.pathname === "/api/log") return new Response(null, { status: 204 });
    if (url.pathname.startsWith("/api/"))
      return Response.json({ error: "Not Found" }, { status: 404 });
    const page = await env.ASSETS.fetch(request);
    const headers = new Headers(page.headers);
    headers.set("x-robots-tag", "noindex");
    headers.set("cache-control", "private, no-cache");
    return new Response(page.body, { status: page.status, headers });
  },
};

// One paper per workflow. It never retries by itself, because each attempt costs money.
export class AnalysisWorkflow extends WorkflowEntrypoint<Env, { runId: string }> {
  async run(event: WorkflowEvent<{ runId: string }>, step: WorkflowStep) {
    const { runId } = event.payload;
    try {
      await step.do(
        "analyze",
        { retries: { limit: 0, delay: 0 }, timeout: "3 hours" },
        async () => {
          // Cloudflare may restart a step. A run that already began is not paid for twice.
          if ((await findAnalysisRun(runId))?.status !== "STARTING")
            throw new Error("This run already started.");
          await executeAnalysis(runId);
        }
      );
    } catch {
      await step.do("mark stopped", async () => {
        const run = await findAnalysisRun(runId);
        if (run && !["COMPLETE", "FAILED"].includes(run.status))
          await updateAnalysisRun(runId, {
            status: "FAILED",
            currentStage: "Analysis stopped",
            error: "The run stopped unexpectedly. No automatic retry was made.",
            completedAt: new Date(),
          });
      });
    }
    await step.do("start the next paper", () => startNext());
  }
}
