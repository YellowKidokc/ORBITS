import { useState } from "react";
import { ArrowDown, ArrowUp, Library, LoaderCircle } from "lucide-react";
import { trpc } from "@/providers/client";
import { MAX_SERIES } from "@contracts/series";

export function SeriesForm({ onStarted, onAnalyze }: { onStarted: (id: string) => void; onAnalyze: () => void }) {
  const ready = trpc.analysis.readyPapers.useQuery();
  const start = trpc.analysis.startSeries.useMutation({ onSuccess: ({ id }) => onStarted(id) });
  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [declared, setDeclared] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const list = ready.data ?? [];
  const same = (hash: string) => list.filter(p => p.hash === hash).length > 1;
  const twice = chosen.length !== new Set(chosen.map(id => list.find(p => p.id === id)?.hash)).size;
  const move = (i: number, by: number) => {
    const next = [...chosen];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setChosen(next);
  };
  return (
    <main className="start series-form" id="main-content">
      <div className="run-progress-kicker">ORBITS · SERIES</div>
      <h1>Read several papers as one work.</h1>
      <p>Each paper is read on its own first. The series pass then finds what they share, what one hands to the next, and where they disagree.</p>
      <form onSubmit={e => { e.preventDefault(); start.mutate({ title, question, declared, papers: chosen }); }}>
        <label>Name of the series<input required minLength={2} maxLength={240} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label>The question they share (optional)<input maxLength={500} value={question} onChange={e => setQuestion(e.target.value)} /></label>
        <label>The foundation you declare (optional)<textarea rows={2} maxLength={1000} value={declared} onChange={e => setDeclared(e.target.value)} placeholder="God Is" /><small>Leave it blank and the AI may propose one, or leave it open. Nothing it proposes is settled until you say so.</small></label>
        <fieldset>
          <legend>Papers, in the order you click them</legend>
          {ready.isLoading && <p><LoaderCircle className="spin" size={14} /> Loading your papers</p>}
          {ready.error && <p role="alert">Your papers could not be loaded: {ready.error.message}</p>}
          {ready.data && list.length < 2 && <p>A series needs two papers whose 13 levels are finished. You have {list.length}. <button className="secondary-button" type="button" onClick={onAnalyze}>Scan a paper</button></p>}
          {list.map(p => (
            <label key={p.id} className="series-pick">
              <input type="checkbox" checked={chosen.includes(p.id)} disabled={!chosen.includes(p.id) && chosen.length >= MAX_SERIES} onChange={() => setChosen(chosen.includes(p.id) ? chosen.filter(x => x !== p.id) : [...chosen, p.id])} />
              <span>{p.title}<small>Scanned {new Date(p.createdAt).toLocaleString()}{same(p.hash) && " · the same text was scanned more than once"}</small></span>
            </label>
          ))}
        </fieldset>
        {chosen.length > 0 && (
          <ol className="series-order">
            {chosen.map((id, i) => (
              <li key={id}><b>P{i + 1}</b><span>{list.find(p => p.id === id)?.title}</span>
                <button type="button" className="topbar-button" disabled={!i} onClick={() => move(i, -1)} aria-label={`Move paper ${i + 1} up`}><ArrowUp size={16} /></button>
                <button type="button" className="topbar-button" disabled={i === chosen.length - 1} onClick={() => move(i, 1)} aria-label={`Move paper ${i + 1} down`}><ArrowDown size={16} /></button>
              </li>
            ))}
          </ol>
        )}
        {twice && <p className="still-open" role="alert">You picked the same text twice. It would look like two papers agreeing. Take one out.</p>}
        {start.error && <p className="still-open" role="alert">{start.error.message}</p>}
        <button className="primary-button" type="submit" disabled={chosen.length < 2 || twice || start.isPending}><Library size={17} /> Read the series</button>
        <small>Two DeepSeek requests, however many papers you pick. It waits its turn like any scan.</small>
      </form>
    </main>
  );
}
