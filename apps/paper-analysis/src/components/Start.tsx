import { ArrowRight, BookOpen, FileSearch } from "lucide-react";

const steps = [
  ["Scan", "Paste, upload or link a paper. The AI finds each argument, takes it through your 13 levels, then examines them together."],
  ["Word by word", "Open the finished scan and go through your exact text, with every word kept in place."],
  ["Atlas", "See every paper, argument and statement on one map. Set a statement aside and watch what reopens."],
] as const;

export function Start({ onAnalyze, onExample }: { onAnalyze: () => void; onExample: () => void }) {
  return (
    <main className="start" id="main-content">
      <div className="run-progress-kicker">ORBITS · START HERE</div>
      <h1>Read first, or go straight to work.</h1>
      <div className="start-doors">
        <a className="start-door read" href="/guide/index.html">
          <BookOpen size={26} />
          <strong>Read what we’re doing</strong>
          <span>The guided pages: God, reality and witness, the human, and one choice through time.</span>
          <em>Open the guide <ArrowRight size={16} /></em>
        </a>
        <button className="start-door work" type="button" onClick={onAnalyze}>
          <FileSearch size={26} />
          <strong>Analyze a paper</strong>
          <span>Skip the reading and scan a paper now. Each scan uses DeepSeek credit.</span>
          <em>Start a scan <ArrowRight size={16} /></em>
        </button>
      </div>
      <ol className="start-steps">
        {steps.map(([name, detail], index) => (
          <li key={name}><b>{index + 1}</b><div><strong>{name}</strong><p>{detail}</p></div></li>
        ))}
      </ol>
      <button className="start-example" type="button" onClick={onExample}>See a finished example first</button>
    </main>
  );
}
