import { env } from "cloudflare:workers";
import { findAnalysisRun, updateAnalysisRun } from "../api/queries/analysis";

// A longer paper's report could pass D1's 2 MB row limit after the scan was paid for.
const MAX_CHARS = 300_000;

// A Worker stops when its reply is sent, so the analysis runs in a workflow.
export async function launch(runId: string, next: () => Promise<void>): Promise<void> {
  const { ANALYSIS } = env as unknown as { ANALYSIS: Workflow };
  const run = await findAnalysisRun(runId);
  let error = "";
  if ((run?.sourceCharCount ?? 0) > MAX_CHARS)
    error = `This paper is over ${MAX_CHARS.toLocaleString("en-US")} characters. Split it and scan each part. Nothing was sent to the AI.`;
  else
    try {
      await ANALYSIS.create({ id: crypto.randomUUID(), params: { runId } });
    } catch {
      error = "Cloudflare could not start this run. Nothing was sent to the AI.";
    }
  if (error) {
    await updateAnalysisRun(runId, {
      status: "FAILED",
      currentStage: "Analysis not started",
      error,
      completedAt: new Date(),
    });
    await next();
  }
}
