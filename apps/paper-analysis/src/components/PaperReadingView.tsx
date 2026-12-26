import { useState } from "react";
import { circles, looseEnds, RECHECK, reopens, sharedStatements, warnings, type ArgumentReading, type PaperReading, type Statement } from "@contracts/paper";
import { SPINE } from "@contracts/spine";

const label = (value: string) => value.replaceAll("_", " ").replace(/^\w/, letter => letter.toUpperCase());
const voice: Record<Statement["standing"], string> = {
  author: "The author’s own position",
  objection: "An objection, not the author’s belief",
  quotation: "Quoted from someone else",
  concession: "Granted only for the moment",
  reviewer_proposed: "Not stated by the paper. Proposed by the AI",
  unclear: "The scan could not tell whose view this is",
};

function Quote({ quote, verification }: { quote: string; verification?: string }) {
  if (!quote.trim()) return null;
  return verification === "exact" ? (
    <small>Paper: “{quote}”</small>
  ) : (
    <small className="unmatched">The AI offered a quote that is not in the paper word for word.</small>
  );
}

const evidenceKind = { witness: "Witness", data: "Data", scripture: "Scripture", formal_check: "Formal check", earlier_work: "Earlier work", none_offered: "None offered", unclear: "Unclear" };
const mark = { held: "resolved", broke: "contested", overstated: "contested", undecided: "", landed: "contested", missed: "resolved" };

// The records each call must fill in. An older scan has none of them.
function Stations({ paper, reading, say }: { paper: PaperReading; reading: ArgumentReading; say: (id: string) => string }) {
  const { definitions, evidence, weakest_step: weak, kill_conditions: kills, attacks, adversary, verdicts } = reading;
  if (!kills) return <p className="still-open"><b>Older scan:</b> verdicts, kill conditions and attacks were not asked for when this was read.</p>;
  const flags = warnings(paper, reading);
  return (
    <div className="granted stations">
      {flags.length > 0 && <><h3>Warnings</h3><ul>{flags.map(f => <li key={f}><b>!</b><div>{f}.</div></li>)}</ul></>}
      <h3>Verdict on each statement</h3>
      <ul>{verdicts?.map((v, i) => (
        <li key={i}><b>{v.statement}</b><div>{say(v.statement)}<span className={`spine-finding ${mark[v.result]}`}>{label(v.result)}</span><p>{v.why}</p>
          {v.defensible.trim() && <p><b>What the paper does support:</b> {v.defensible}</p>}
          {v.falls.trim() && <p><b>What falls with it:</b> {v.falls}</p>}</div></li>
      ))}</ul>
      <h3>What would prove it wrong</h3>
      <ul>{kills.map((k, i) => (
        <li key={i}><b>{k.statement}</b><div>{say(k.statement)}<p>{k.would_show_wrong.trim() || "Nothing recorded."}</p><small>Claimed within: {k.boundary.trim() || "not stated"}</small></div></li>
      ))}</ul>
      <h3>The strongest case against it</h3>
      <small>Argued by {adversary?.model}{adversary?.same_reader ? ", which also did the reading" : ", a different AI from the reader"}.</small>
      <ul>{attacks?.map((a, i) => (
        <li key={i}><b>{a.statement}</b><div>{a.objection}<span className={`spine-finding ${mark[a.result]}`}>{label(a.result)}</span>
          <p><b>{a.kind === "unclear" ? "Step it hits" : `${label(a.kind)}s`}:</b> {a.step}</p><p><b>Reply:</b> {a.why}</p>
          {a.falls.trim() && <p><b>If it lands:</b> {a.falls}</p>}</div></li>
      ))}</ul>
      {weak?.step.trim() && <><h3>Weakest step</h3><p>{weak.step}</p><p>{weak.why}</p>{weak.falls.trim() && <p><b>What falls with it:</b> {weak.falls}</p>}</>}
      <h3>Evidence</h3>
      {!evidence?.length && <p>None recorded.</p>}
      <ul>{evidence?.map((e, i) => (
        <li key={i}><b>{e.statement}</b><div>{evidenceKind[e.kind]}{e.source.trim() && `: ${e.source}`}
          {e.supports.trim() && <p><b>Supports:</b> {e.supports}</p>}{e.does_not_support.trim() && <p><b>Does not support:</b> {e.does_not_support}</p>}</div></li>
      ))}</ul>
      <h3>Definitions</h3>
      {!definitions?.length && <p>None recorded.</p>}
      <ul>{definitions?.map((d, i) => (
        <li key={i}><b>–</b><div><strong>{d.term}</strong>: {d.meaning || "not defined"}{d.difference.trim() && <p><b>Two senses:</b> {d.difference}</p>}<Quote {...d} /></div></li>
      ))}</ul>
    </div>
  );
}

export function PaperReadingView({ title, paper }: { title: string; paper: PaperReading }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const map = paper.map!;
  const statements = new Map(map.statements.map(s => [s.id, s]));
  const say = (id: string) => (id === "A0" ? SPINE.axiom_A0 : statements.get(id)?.text ?? id);
  const shared = sharedStatements(paper);
  const loops = circles(paper);
  const loose = looseEnds(paper);
  const current = openId ?? map.arguments[0]?.id;

  return (
    <section className="report-section paper-reading" id="arguments" aria-label="Arguments in this paper">
      <div className="section-heading">
        <div><span className="section-code">PAPER → ARGUMENTS → 13 LEVELS</span><h2>{title}</h2></div>
        <p>AI proposals. Nothing here is settled until you confirm it.</p>
      </div>
      <p className="framework-line"><b>A0</b> {SPINE.axiom_A0}. The framework’s one commitment, shown for context. It counts as a premise only where an argument uses it.</p>
      {paper.together && <p className="paper-assessment">{paper.together.assessment}</p>}
      {!map.arguments.length && <p>No argument was found in this paper. That can be a true result.</p>}

      {map.arguments.map(argument => {
        const reading = paper.readings.find(r => r.argument === argument.id);
        const axioms = reading?.axiom_tests ?? [];
        return (
          <details key={argument.id} className="argument" open={argument.id === current}>
            <summary onClick={event => { event.preventDefault(); setOpenId(argument.id === current ? "" : argument.id); }}>
              <b>{argument.id}</b>
              <span><strong>{argument.title}</strong><small>{say(argument.target)}</small></span>
              <em>{reading ? reading.levels[12].finding : "Not read yet"}</em>
            </summary>
            <p className="argument-facts">{argument.question} · {voice[argument.standing]} · Direction: {label(argument.direction).toLowerCase()}</p>
            {reading && (
              <>
                <div className="granted">
                  <h3>What this argument stands on</h3>
                  {!axioms.length && <p>No candidate axiom was found. Left open.</p>}
                  <ul>
                    {axioms.map(test => {
                      const s = statements.get(test.statement);
                      const others = reopens(paper, test.statement).filter(id => id !== argument.id);
                      return (
                        <li key={test.statement}><b>{test.statement}</b><div>
                          <strong>{say(test.statement)}</strong>
                          <span className={`spine-finding ${test.result === "required" ? "resolved" : "unresolved"}`}>
                            {test.result === "required" ? "Axiom of this argument" : test.result === "not_required" ? "Not required" : "Open"}
                          </span>
                          {s && <small>{voice[s.standing]}.</small>}
                          {s && <Quote {...s} />}
                          <p><b>Granted without showing it?</b> {test.granted_without_showing}</p>
                          <p><b>Could a reader deny it?</b> {test.reader_could_deny}</p>
                          <p><b>Remove it. What fails?</b> {test.removed_what_fails}</p>
                          {test.other_route && <p><b>Another route:</b> {test.other_route}</p>}
                          <small>If it changes, read levels {RECHECK[2].join(", ")} again{others.length > 0 && ` and reopen ${others.join(", ")}`}. Reopened does not mean refuted.</small>
                        </div></li>
                      );
                    })}
                  </ul>
                </div>
                <ol className="spine-levels">
                  {reading.levels.map((level, index) => (
                    <li key={level.order}>
                      <b>{String(level.order).padStart(2, "0")}</b>
                      <div>
                        <h3>{SPINE.levels[index].label} <span className={`spine-finding ${level.finding.toLowerCase().replace(" ", "-")}`}>{level.finding}</span></h3>
                        <small>{SPINE.levels[index].question}</small>
                        {level.answers.map((answer, i) => (
                          <div key={i}><p>{answer.text} <small className="by">{answer.by === "author" ? "Author" : "AI reviewer"}</small></p><Quote {...answer} /></div>
                        ))}
                        {level.open.trim() && <p className="still-open"><b>Open:</b> {level.open}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
                <Stations paper={paper} reading={reading} say={say} />
                <details className="uses">
                  <summary>Statements used here ({reading.uses.length})</summary>
                  <ul>
                    {reading.uses.map((use, i) => (
                      <li key={i}><b>{use.statement}</b> {label(use.role)}: {say(use.statement)}{use.against && ` (against ${use.against})`}</li>
                    ))}
                  </ul>
                </details>
              </>
            )}
          </details>
        );
      })}

      {map.not_examined.length > 0 && (
        <div className="granted"><h3>Arguments found but not examined</h3><ul>{map.not_examined.map((line, i) => <li key={i}><b>–</b><div>{line}</div></li>)}</ul></div>
      )}

      {paper.together && (
        <div className="granted together">
          <h3>All arguments together</h3>
          <p>{paper.together.roles}</p>
          <h4>Statements shared between arguments</h4>
          {shared.length ? <ul>{shared.map(({ statement, uses }) => (
            <li key={statement.id}><b>{statement.id}</b><div>{statement.text}<small>{uses.map(u => `${u.argument}: ${label(u.role).toLowerCase()}`).join(" · ")}</small></div></li>
          ))}</ul> : <p>None recorded.</p>}
          <h4>Arguing in a circle</h4>
          <p>{loops.length ? loops.map(id => `${id} ends up supporting itself: ${say(id)}`).join(" ") : "No circle in the recorded links."}</p>
          <h4>Definitions that change</h4>
          {paper.together.definition_shifts.length ? <ul>{paper.together.definition_shifts.map((d, i) => <li key={i}><b>–</b><div>{d.term}: {d.change}<small>{d.arguments.join(", ")}</small></div></li>)}</ul> : <p>None found.</p>}
          <h4>Contradictions</h4>
          {paper.together.contradictions.length ? <ul>{paper.together.contradictions.map((c, i) => <li key={i}><b>–</b><div>{c.why}<small>{c.statements.join(", ")}</small></div></li>)}</ul> : <p>None found.</p>}
          <h4>Independent support</h4>
          <p>{paper.together.independent_support}</p>
          <h4>What survives</h4>
          <ul>{paper.together.survives.map((x, i) => <li key={i}><b>–</b><div>{x}</div></li>)}</ul>
          <h4>Still unresolved</h4>
          <ul>{paper.together.unresolved.map((x, i) => <li key={i}><b>–</b><div>{x}</div></li>)}</ul>
        </div>
      )}
      {loose.length > 0 && <p className="still-open" role="note"><b>Links to check:</b> {loose.join(". ")}.</p>}
      {paper.discovery && (
        <details className="uses">
          <summary>What the AI understood first ({paper.discovery.answers.length} discovery questions)</summary>
          <ul>{paper.discovery.answers.map(a => <li key={a.id}><b>{a.id}</b> <em>{(SPINE.discovery as Record<string, string>)[a.id]}</em><br />{a.answer}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
