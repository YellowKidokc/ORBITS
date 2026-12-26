import { Fragment, useState, type ReactNode } from "react";
import { reopens } from "@contracts/paper";
import { isA0, paperOf, seriesFacts, seriesNotes, type SeriesReading } from "@contracts/series";
import { SPINE } from "@contracts/spine";

function List({ items, none }: { items: { id: string; body: ReactNode }[]; none: string }) {
  return items.length ? <ul>{items.map((x, i) => <li key={i}><b>{x.id}</b><div>{x.body}</div></li>)}</ul> : <p>{none}</p>;
}

export function SeriesView({ series }: { series: SeriesReading }) {
  const [removed, setRemoved] = useState("");
  const whole = series.whole!;
  const facts = seriesFacts(whole, series.papers.map(p => p.key));
  const statements = new Map(whole.map!.statements.map(s => [s.id, s]));
  const args = new Map(whole.map!.arguments.map(a => [a.id, a]));
  const say = (id: string) => (id === "A0" ? SPINE.axiom_A0 : statements.get(id)?.text ?? id);
  const argument = (id: string) => `${id} ${args.get(id)?.title ?? ""}`.trim();
  const voice = (id: string) => {
    const standing = statements.get(id)?.standing;
    return standing === "objection" ? "An objection, not the author’s belief." : standing === "quotation" ? "Quoted from someone else." : standing === "reviewer_proposed" ? "Proposed by the AI, not stated by the paper." : "";
  };
  const { reading, links, plan } = series;
  const notes = seriesNotes(series);
  const affected = removed ? reopens(whole, removed) : [];
  const choices = [...series.shared.map(s => s.id), ...facts.shared_axioms.map(a => a.statement), ...facts.local_axioms.map(a => a.statement)].filter((x, i, all) => all.indexOf(x) === i);
  const together = facts.circles.filter(id => new Set(whole.readings.filter(r => args.get(r.argument)?.target === id || r.uses.some(u => u.statement === id)).map(r => paperOf(r.argument))).size > 1);
  return (
    <main className="report-section paper-reading series-view" id="main-content">
      <div className="section-heading">
        <div><span className="section-code">SERIES → PAPERS → ARGUMENTS</span><h2>{plan.title}</h2></div>
        <p>AI proposals. Nothing here is settled until you confirm it.</p>
      </div>
      {plan.question && <p className="framework-line">{plan.question}</p>}
      {reading && <p className="paper-assessment">{reading.assessment}</p>}
      <div className="granted">
        <h3>The papers, in order</h3>
        <ul>{series.papers.map(p => <li key={p.key}><b>{p.key}</b><div><a href={`#run=${encodeURIComponent(p.id)}`}>{p.title}</a><small>{whole.map!.arguments.filter(a => paperOf(a.id) === p.key).length} argument(s)</small></div></li>)}</ul>
        <h3>What the series stands on</h3>
        {plan.declared
          ? <p><b>{isA0(plan.declared) ? "A0" : "Declared by you"}</b> {plan.declared}</p>
          : reading?.candidate.statement
            ? <p><b>Proposed by the AI, not confirmed: {reading.candidate.statement}</b> {say(reading.candidate.statement)}</p>
            : <p><b>Open.</b> No series axiom is declared.</p>}
        {reading && <p>{reading.candidate.why}</p>}
        {reading?.axiom_tests.map((t, i) => (
          <Fragment key={i}>
            <h4>{t.statement} · {t.result === "required" ? "Required" : t.result === "not_required" ? "Not required" : "Open"}</h4>
            <p>{say(t.statement)}</p>
            <p><b>Granted without showing it?</b> {t.granted_without_showing}</p>
            <p><b>Could a reader deny it?</b> {t.reader_could_deny}</p>
            <p><b>Remove it. What fails?</b> {t.removed_what_fails}</p>
            {t.other_route && <p><b>Another route:</b> {t.other_route}</p>}
          </Fragment>
        ))}
      </div>

      <div className="granted together">
        <h3>How the papers join</h3>
        <h4>One statement, used in more than one paper</h4>
        <List none="The AI found no exact match between papers. That can be a true result." items={series.shared.map(s => ({ id: s.id, body: <>{say(s.id)}<small>{s.why}</small>{voice(s.id) && <small>{voice(s.id)}</small>}{s.members.map(m => <small key={m}>{m} · {whole.readings.filter(r => paperOf(r.argument) === paperOf(m)).flatMap(r => r.uses.filter(u => u.statement === s.id).map(u => `${r.argument.split(":")[1]}: ${u.role}`)).join(", ") || "no recorded use"}</small>)}</> }))} />
        <h4>A conclusion that another paper builds on</h4>
        <List none="None in the recorded links." items={facts.carried.map(c => ({ id: c.statement, body: <>{say(c.statement)}<small>Argued in {argument(c.from)}. Used by {c.into.map(argument).join("; ")}.</small>{c.early.length > 0 && <small className="unmatched">Used before it is argued, in {c.early.join(", ")}.</small>}</> }))} />
        <h4>Axioms shared between papers</h4>
        <List none="None in the recorded links." items={facts.shared_axioms.map(a => ({ id: a.statement, body: <>{say(a.statement)}<small>Needed by {a.needed_by.join(", ")}</small></> }))} />
        <h4>Axioms belonging to one paper</h4>
        <List none="None in the recorded links." items={facts.local_axioms.map(a => ({ id: a.statement, body: <>{say(a.statement)}<small>Needed by {a.needed_by.join(", ")}</small></> }))} />
        <h4>Used in one paper, challenged in another</h4>
        <List none="None in the recorded links." items={facts.disputed.map(d => ({ id: d.statement, body: <>{say(d.statement)}{voice(d.statement) && <small>{voice(d.statement)}</small>}<small>Used by {d.held.join(", ")}. Challenged in {d.against.join(", ")}.</small></> }))} />
        <h4>Arguing in a circle</h4>
        <List none="No circle in the recorded links." items={facts.circles.map(id => ({ id, body: <>{say(id)}<small>{together.includes(id) ? "It ends up supporting itself through more than one paper." : "It ends up supporting itself inside one paper."}</small></> }))} />
        <h4>Alike, but kept separate</h4>
        <List none="None found." items={(links?.near ?? []).map(n => ({ id: "–", body: <>{n.difference}<small>{n.statements.join(", ")}</small></> }))} />
        <h4>Definitions that change between papers</h4>
        <List none="None found." items={(links?.definition_shifts ?? []).map(d => ({ id: "–", body: <>{d.term}: {d.change}<small>{d.papers.join(", ")}</small></> }))} />
        <h4>Contradictions between papers</h4>
        <List none="None found." items={(links?.contradictions ?? []).map(c => ({ id: "–", body: <>{c.why}<small>{c.statements.join(", ")}</small></> }))} />
      </div>

      <div className="granted series-remove">
        <h3>Take one out. What reopens?</h3>
        <select aria-label="Statement to take out" value={removed} onChange={e => setRemoved(e.target.value)}>
          <option value="">Choose a statement</option>
          {choices.map(id => <option key={id} value={id}>{id} · {say(id).slice(0, 110)}</option>)}
        </select>
        {removed && <p role="status">{affected.length ? `${affected.length} of ${args.size} arguments reopen: ${affected.map(argument).join("; ")}.` : "No recorded argument needs it."} Reopened means read again. It does not mean refuted.</p>}
      </div>

      {reading && (
        <>
          <h3>The 13 levels for the whole series</h3>
          <ol className="spine-levels">
            {reading.levels.map((level, i) => (
              <li key={level.order}><b>{String(level.order).padStart(2, "0")}</b><div>
                <h3>{SPINE.levels[i].label} <span className={`spine-finding ${level.finding.toLowerCase().replace(" ", "-")}`}>{level.finding}</span></h3>
                <small>{SPINE.levels[i].question}</small>
                {level.answers.map((a, j) => <p key={j}>{a.text} <small className="by">{a.papers.join(", ")}</small></p>)}
                {level.open.trim() && <p className="still-open"><b>Open:</b> {level.open}</p>}
              </div></li>
            ))}
          </ol>
          <div className="granted together">
            <h4>Independent support</h4><p>{reading.independent_support}</p>
            <h4>What survives across the series</h4><List none="Nothing was named." items={reading.survives.map(x => ({ id: "–", body: x }))} />
            <h4>Still unresolved</h4><List none="Nothing was named." items={reading.unresolved.map(x => ({ id: "–", body: x }))} />
          </div>
        </>
      )}
      {notes.length > 0 && <p className="still-open" role="note"><b>Links to check:</b> {notes.join(". ")}.</p>}
    </main>
  );
}
