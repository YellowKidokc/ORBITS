import { SPINE, type SpineReading as Reading } from "@contracts/spine";

export function SpineReading({ reading }: { reading: Reading }) {
  return (
    <section className="report-section" id="spine">
      <div className="section-heading">
        <div><span className="section-code">FOUNDATION → ASSESSMENT</span><h2>The 13 levels</h2></div>
        <p>Read from inside the framework. Granting an axiom is not proving it.</p>
      </div>
      <div className="granted">
        <h3>Granted at the start</h3>
        <ul>
          <li><b>A0</b><div><strong>{SPINE.axiom_A0}</strong><small>Granted by the reader, once. Not the paper’s words.</small></div></li>
          {reading.axioms.map((axiom) => (
            <li key={axiom.id}><b>{axiom.id}</b><div><strong>{axiom.statement}</strong>
              <small>{axiom.verification === "exact" ? <>Paper: “{axiom.quote}”</> : "Implied by the paper, by the AI’s reading. No exact quote."} Rests on A0 by rule.</small></div></li>
          ))}
        </ul>
      </div>
      <ol className="spine-levels">
        {reading.levels.map((level, index) => (
          <li key={level.order}>
            <b>{String(level.order).padStart(2, "0")}</b>
            <div>
              <h3>{SPINE.levels[index].label} <span className={`spine-finding ${level.finding.toLowerCase()}`}>{level.finding}</span></h3>
              <small>{SPINE.levels[index].question}</small>
              <p>{level.answer}</p>
              {level.rests_on.length > 0 && <small>Rests on {level.rests_on.join(", ")}</small>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
