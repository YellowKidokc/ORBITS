import { Check, LoaderCircle, Plus, X } from "lucide-react";

const stages = [
  ["SURVEY", "Source survey", "Context and load-bearing claims"],
  ["ORBITS", "Six-lens map", "Paper template and story chain"],
  ["ADVERSARIAL", "Adversarial audit", "Evidence, proof reach, and kill conditions"],
  ["SPINE", "The 13 levels", "A0 and the paper’s axioms granted, then Foundation to Assessment"],
  ["SYNTHESIS", "Executive synthesis", "Verdict informed by deterministic checks"],
] as const;

interface RunProgressProps {
  title: string;
  status: string;
  currentStage: string;
  error: string | null;
  onNew: () => void;
}

export function RunProgress({ title, status, currentStage, error, onNew }: RunProgressProps) {
  const match = currentStage.match(/(\d) of \d/);
  const currentIndex = match ? Number(match[1]) - 1 : -1;
  const failed = status === "FAILED";
  return (
    <main className="run-progress" id="main-content">
      <div className="run-progress-kicker">ORBITS · LIVE ANALYSIS</div>
      <h1>{title}</h1>
      <p className="run-current">{failed ? "The battery stopped without a finished report." : currentStage}</p>
      <div className="run-stage-list">
        {stages.map(([key, name, detail], index) => {
          const complete = !failed && currentIndex > index;
          const active = !failed && currentIndex === index;
          const stageFailed = failed && currentIndex === index;
          return (
            <section key={key} className={`${complete ? "complete" : ""} ${active ? "active" : ""} ${stageFailed ? "failed" : ""}`}>
              <span className="run-stage-icon">
                {complete ? <Check size={18} /> : stageFailed ? <X size={18} /> : active ? <LoaderCircle className="spin" size={18} /> : <span>{index + 1}</span>}
              </span>
              <div><strong>{name}</strong><p>{detail}</p></div>
              <small>{complete ? "Complete" : active ? "Running" : stageFailed ? "Stopped" : "Waiting"}</small>
            </section>
          );
        })}
      </div>
      {failed ? (
        <div className="run-error" role="alert">
          <strong>Analysis could not finish</strong>
          <p>{error || "The run stopped before a report was produced."}</p>
          <button className="primary-button" type="button" onClick={onNew}><Plus size={17} /> Continue the scan</button>
        </div>
      ) : (
        <p className="run-footnote">The page polls the saved run for real stage updates. No AI call is automatically retried.</p>
      )}
    </main>
  );
}
