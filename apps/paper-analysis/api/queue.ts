import { claimNextRun, updateAnalysisRun } from "./queries/analysis";
import { launch } from "./start-run";

// One paper at a time. Called whenever a paper is added, stopped or finished.
export async function startNext(): Promise<void> {
  const id = await claimNextRun();
  if (!id) return;
  try {
    await launch(id, startNext);
  } catch (error) {
    await updateAnalysisRun(id, { status: "FAILED", currentStage: "Analysis stopped", error: "The scan could not be started. Nothing was sent to the AI.", completedAt: new Date() });
    throw error;
  }
}
