import { Check, LoaderCircle, Plus, WholeWord, X } from "lucide-react";

const stages = [
  ["DISCOVERY", "Understand the paper", "The discovery questions, before anything is judged"],
  ["ARGUMENTS", "Find its arguments", "Every statement keeps one ID and its speaker"],
  ["ARGUMENT", "13 levels for each argument", "Foundation to Assessment, with each axiom tested by removing it"],
  ["TOGETHER", "All arguments together", "Shared statements, contradictions and circles"],
  ["SECTIONS", "Section by section", "Claims, six lenses, challenge and verdict"],
] as const;
const starts = ["Whole paper · Understanding", "Whole paper · Finding", "Argument ", "Whole paper · Its arguments", "Section "];

interface RunProgressProps {
  title: string;
  status: string;
  currentStage: string;
  error: string | null;
  onNew: () => void;
  onWords: () => void;
}

export function RunProgress({ title, status, currentStage, error, onNew, onWords }: RunProgressProps) {
  const currentIndex = starts.findIndex(start => currentStage.startsWith(start));
  const failed = status === "FAILED";
  return (
    <main className="run-progress" id="main-content">
      <div className="run-progress-kicker">ORBITS · LIVE ANALYSIS</div>
      <h1>{title}</h1>
      <p className="run-current">{failed ? "The battery stopped without a finished report." : currentStage}</p>
      <button className="secondary-button" type="button" onClick={onWords}><WholeWord size={17} /> Read it word by word meanwhile</button>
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
