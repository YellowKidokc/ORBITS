import { executeAnalysis } from "./ai/run-analysis";
import { updateAnalysisRun } from "./queries/analysis";
import { log } from "./lib/logger";

// On a computer the analysis runs inside the server. worker/start-run.ts replaces this on Cloudflare.
export async function launch(id: string, next: () => Promise<void>): Promise<void> {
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
  }).finally(() => next().catch(error => log.error("The next paper could not start", { error: String(error) })));
}
