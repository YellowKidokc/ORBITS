import { makeRecord } from "@contracts/record";
import { RecordImport } from "@/components/RecordImport";
import { useEffect, useState } from "react";
import { Download, FileSearch, FlaskConical, GitBranch, Layers3, Library, ListOrdered, Network, LoaderCircle, Orbit, Play, Plus, Printer, ReceiptText, Share2, Square, WholeWord } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { NewAnalysisDialog } from "@/components/NewAnalysisDialog";
import { PaperReadingView } from "@/components/PaperReadingView";
import { ReportView } from "@/components/ReportView";
import { SeriesForm } from "@/components/SeriesForm";
import { SeriesView } from "@/components/SeriesView";
import { Start } from "@/components/Start";
import { RunProgress } from "@/components/RunProgress";
import { exampleReport } from "@/data/exampleReport";
import { trpc } from "@/providers/client";

const PAGES = ["start", "example", "series"];

function idFromHash() {
  const match = window.location.hash.match(/^#run=(.+)$/);
  if (match) return decodeURIComponent(match[1]);
  const page = window.location.hash.slice(1);
  return PAGES.includes(page) ? page : "start";
}

const ACTIVE = ["QUEUED", "STARTING", "RUNNING", "STOPPING"];
const STATE: Record<string, string> = { STARTING: "starting", RUNNING: "scanning", STOPPING: "stopping", FAILED: "stopped", COMPLETE: "complete" };

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function Home() {
  const [selectedId, setSelectedId] = useState(idFromHash);
  const [dialogOpen, setDialogOpen] = useState(() => window.location.hash === "#new");
  const utils = trpc.useUtils();
  const history = trpc.analysis.list.useQuery(undefined, {
    refetchInterval: query => (query.state.data?.some(run => ACTIVE.includes(run.status)) ? 4000 : false),
  });
  const next = trpc.analysis.next.useMutation({ onSettled: () => void utils.analysis.list.invalidate() });
  const waiting = (history.data ?? []).filter(run => run.status === "QUEUED").sort((a, b) => +a.updatedAt - +b.updatedAt);
  const standing = waiting.length > 0 && !history.data?.some(run => ACTIVE.includes(run.status) && run.status !== "QUEUED");
  const { mutate: moveOn } = next;
  useEffect(() => {
    if (standing) moveOn();
  }, [standing, moveOn]);
  const selected = trpc.analysis.byId.useQuery(
    { id: selectedId },
    {
      enabled: !PAGES.includes(selectedId),
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        return status && ACTIVE.includes(status) ? 1500 : false;
      },
    },
  );

  const resume = trpc.analysis.resume.useMutation({
    onSuccess: () => {
      void selected.refetch();
      void utils.analysis.list.invalidate();
    },
    onError: (error) => toast.error("Could not continue", { description: error.message }),
  });
  const stop = trpc.analysis.stop.useMutation({
    onSettled: () => {
      void selected.refetch();
      void utils.analysis.list.invalidate();
    },
    onError: (error) => toast.error("Could not stop", { description: error.message }),
  });
  const running = ACTIVE.includes(selected.data?.status ?? "");
  const series = PAGES.includes(selectedId) ? undefined : selected.data?.series ?? undefined;
  const isSeries = selected.data?.sourceKind === "series" && !PAGES.includes(selectedId);
  const place = waiting.findIndex(run => run.id === selectedId) + 1;

  const [section,setSection] = useState(0);
  const sections = selectedId === "example" ? [exampleReport] : selected.data?.sections ?? [];
  const paper = selectedId === "example" ? undefined : selected.data?.paper ?? undefined;
  const report = sections[section] ?? sections[0] ?? null;
  const runTitle = selectedId === "start" ? "Start here" : selectedId === "series" ? "New series" : selectedId === "example" ? exampleReport.source.title : selected.data?.title || "Loading analysis";

  useEffect(() => {
    const onHashChange = () => {setSection(0);setSelectedId(idFromHash());};
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.title = `${runTitle} · ORBITS Research Studio`;
    if (selected.data?.status === "COMPLETE" || selected.data?.status === "FAILED") {
      void utils.analysis.list.invalidate();
    }
  }, [runTitle, selected.data?.status, utils]);

  function selectReport(id: string) {
    setSection(0);setSelectedId(id);
    window.location.hash = PAGES.includes(id) ? id : `run=${encodeURIComponent(id)}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleStarted(id: string) {
    selectReport(id);
    void utils.analysis.list.invalidate();
    void selected.refetch();
  }

  async function exportReport() {
    if (!report) return;
    saveJson(await makeRecord(sections.length ? sections : [report], paper), report.source.title, "orbits");
  }

  function saveJson(data: unknown, title: string, kind: string) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "orbits-report"}.${kind}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported", { description: "The JSON holds the whole analysis and its API receipts." });
  }

  // A saved paper opens by its ID, even while the scan runs. The example has no saved run, so it is handed over.
  function openWords() {
    if (selectedId !== "example") {
      window.open(`/words/index.html?run=${encodeURIComponent(selectedId)}`, "_blank");
      return;
    }
    if (!report) return;
    const record = makeRecord(sections.length ? sections : [report], paper);
    const words = window.open("/words/index.html#from-studio", "_blank");
    if (!words) {
      toast.error("Your browser blocked the new tab", { description: "Allow pop-ups for this site, then try again." });
      return;
    }
    const hand = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== words || event.data !== "orbits.words.ready") return;
      window.removeEventListener("message", hand);
      words.postMessage(await record, window.location.origin);
    };
    window.addEventListener("message", hand);
  }

  function printReport() {
    if (selectedId !== "example") {
      window.open(`/guide/index.html?report=${encodeURIComponent(selectedId)}`, "_blank");
      return;
    }
    document.querySelectorAll("details").forEach((detail) => detail.setAttribute("open", ""));
    window.print();
  }

  async function shareReport() {
    if (!report) return;
    const hash = report.run_id.startsWith("EXAMPLE") ? "example" : `run=${encodeURIComponent(report.run_id)}`;
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("textarea");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    toast.success("Report link copied");
  }

  const navItems = [
    ...(paper?.map ? [["arguments", ListOrdered, "Arguments"] as const] : []),
    ["verdict", FileSearch, "Verdict"],
    ...(report?.spine ? [["spine", ListOrdered, "13 levels"] as const] : []),
    ["lenses", Layers3, "Lenses"],
    ["claims", GitBranch, "Claims"],
    ["story", Orbit, "Story"],
    ["ledger", ReceiptText, "Ledger"],
  ] as const;

  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">Skip to report</a>
      <aside className="workspace-sidebar">
        <button className="brand" type="button" onClick={() => selectReport("start")} aria-label="ORBITS start page">
          <span className="brand-symbol"><Orbit size={25} /></span>
          <span><strong>ORBITS</strong><small>Research Studio</small></span>
        </button>
        <button className="primary-button new-analysis" type="button" onClick={() => setDialogOpen(true)}><Plus size={17} /> New analysis</button>
        <button className="secondary-button atlas-link" type="button" onClick={() => selectReport("series")}><Library size={16} /> New series</button>
        <a className="secondary-button atlas-link" href="/atlas/index.html"><Network size={16} /> Consilience Atlas</a>
        <a className="secondary-button atlas-link" href="/lab/index.html"><FlaskConical size={16} /> Operator Lab</a>
        <RecordImport/>
        {report && (
          <nav className="sidebar-nav" aria-label="Report sections">
            <span className="sidebar-label">Current report</span>
            {navItems.map(([id, Icon, label]) => <button key={id} type="button" onClick={() => scrollToSection(id)}><Icon size={16} />{label}</button>)}
          </nav>
        )}
        <div className="sidebar-history">
          <div className="sidebar-label">Run history <span>{history.data?.length || 0}</span></div>
          {history.data?.map((run) => (
            <button type="button" key={run.id} className={selectedId === run.id ? "history-item active" : "history-item"} onClick={() => selectReport(run.id)}>
              <span className={`history-dot ${run.status.toLowerCase()}`} />
              <span><strong>{run.title}</strong><small>{new Date(run.createdAt).toLocaleDateString()}{run.sourceKind === "series" ? " · series" : ""} · {run.status === "QUEUED" ? `waiting, #${waiting.indexOf(run) + 1}` : STATE[run.status] ?? run.status.toLowerCase()}</small></span>
            </button>
          ))}
          {history.isLoading && <div className="history-loading"><LoaderCircle className="spin" size={16} /> Loading saved runs</div>}
          {history.error && <p className="history-error">Saved runs are unavailable: {history.error.message}</p>}
          <div className="sidebar-label">Sample, not your paper</div>
          <button type="button" className={selectedId === "example" ? "history-item active" : "history-item"} onClick={() => selectReport("example")}>
            <span className="history-dot example" />
            <span><strong>AI agency</strong><small>Built-in example report</small></span>
          </button>
        </div>
        <div className="sidebar-foot">Persistent workspace<br />Reports remain review-pending</div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-title">
            <span className="mobile-brand"><Orbit size={21} /><strong>ORBITS</strong></span>
            <span className="desktop-breadcrumb">REPORTS <b>/</b> {runTitle}</span>
          </div>
          <div className="topbar-actions">
            {running && <button className="topbar-button" type="button" onClick={() => stop.mutate({ id: selectedId })} title="Stop this scan and keep what it finished" aria-label="Stop scan"><Square size={16} /><span>{selected.data?.status === "STOPPING" ? "Stopping…" : place ? "Leave queue" : "Stop"}</span></button>}
            {selected.data?.status === "FAILED" && <button className="topbar-button" type="button" disabled={resume.isPending} onClick={() => resume.mutate({ id: selectedId })} title="Continue from where it stopped" aria-label="Continue scan"><Play size={16} /><span>Continue</span></button>}
            {series?.reading && (
              <>
                <button className="topbar-button" type="button" onClick={() => saveJson({ schema: "orbits.series.v1", ...series }, series.plan.title, "series")} title="Export JSON" aria-label="Export JSON"><Download size={16} /><span>Export</span></button>
                <button className="topbar-button" type="button" onClick={() => window.print()} title="Print this series" aria-label="Print"><Printer size={16} /><span>Print</span></button>
              </>
            )}
            {report && (
              <>
                <button className="topbar-button" type="button" onClick={openWords} title="Read this paper word by word" aria-label="Word by word"><WholeWord size={16} /><span>Word by word</span></button>
                <button className="topbar-button" type="button" onClick={exportReport} disabled={selected.data?.status==="FAILED" || running} title="Export JSON" aria-label="Export JSON"><Download size={16} /><span>Export</span></button>
                <button className="topbar-button" type="button" onClick={printReport} disabled={running} title="Open the printable report" aria-label="Open the printable report"><Printer size={16} /><span>Report</span></button>
                <button className="topbar-button" type="button" onClick={shareReport} title="Copy report link" aria-label="Copy report link"><Share2 size={16} /><span>Share</span></button>
              </>
            )}
            <button className="primary-button topbar-new" type="button" onClick={() => setDialogOpen(true)} aria-label="New analysis"><Plus size={17} /><span>New analysis</span></button>
          </div>
        </header>

        {series?.whole && <SeriesView key={selectedId} series={series} />}
        {selectedId === "series" && <SeriesForm onStarted={handleStarted} onAnalyze={() => setDialogOpen(true)} />}
        {paper?.map && <PaperReadingView title={runTitle} paper={paper} />}
        {report && <div style={{padding:"1rem 5%"}}>
          {sections.length>1 && <label>Section <select style={{maxWidth:"100%"}} value={sections[section]?section:0} onChange={e=>setSection(Number(e.target.value))}>
            {sections.map((r,i)=><option key={i} value={i}>{i+1} / {sections.length} · {r.source.text.trim().slice(0,60)}</option>)}
          </select></label>}
          {selected.data?.status==="FAILED" && <p role="alert">Partial analysis · Only finished sections are shown. {selected.data.error}</p>}
          {selected.data?.status==="FAILED" && <button className="primary-button" type="button" disabled={resume.isPending} onClick={()=>resume.mutate({id:selectedId})}>Continue the scan</button>}
          {running && <p role="status"><LoaderCircle className="spin" size={14} /> Still scanning · {selected.data?.currentStage}. Finished sections are shown below. <button className="secondary-button" type="button" onClick={() => stop.mutate({ id: selectedId })}>{selected.data?.status === "STOPPING" ? "Stopping…" : "Stop this scan"}</button></p>}
          <p>G · Model judgments and links are proposals. E · Only exact source matches are quotations. Verification pending.</p>
        </div>}
        {selectedId === "start" && <Start onAnalyze={() => setDialogOpen(true)} onExample={() => selectReport("example")} onSeries={() => selectReport("series")} />}
        {selectedId === "example" && <ReportView key={exampleReport.run_id} report={exampleReport} />}
        {!PAGES.includes(selectedId) && selected.isLoading && (
          <main className="loading-report" id="main-content"><LoaderCircle className="spin" size={25} /><p>Opening saved analysis…</p></main>
        )}
        {!PAGES.includes(selectedId) && selected.error && (
          <main className="loading-report" id="main-content"><p>{selected.error.message}</p><button className="secondary-button" type="button" onClick={() => selectReport("example")}>Open worked example</button></main>
        )}
        {!PAGES.includes(selectedId) && selected.data && !report && !(isSeries && selected.data.status === "COMPLETE") && (
          <RunProgress series={isSeries} title={selected.data.title} status={selected.data.status} currentStage={selected.data.currentStage} error={selected.data.error} onNew={() => resume.mutate({ id: selectedId })} onWords={openWords} onStop={() => stop.mutate({ id: selectedId })} place={place} />
        )}
        {!PAGES.includes(selectedId) && report && <ReportView key={report.run_id+section} report={report} />}
        {report && selected.data?.status !== "FAILED" && !running && (
          <section className="next-step" aria-label="Next step">
            <div><small>NEXT STEP</small><strong>Go through it word by word</strong><p>Pick words and sentences in your own text, beside what the scan found.</p></div>
            <button className="primary-button" type="button" onClick={openWords}><WholeWord size={17} /> Word by word</button>
            {paper?.map && <a className="secondary-button" href={`/atlas/index.html?focus=${encodeURIComponent(selectedId)}`}><Network size={17} /> See it on the Atlas</a>}
            <button className="secondary-button" type="button" onClick={printReport}><Printer size={17} /> Printable report</button>
            <a className="secondary-button" href="/lab/index.html#view=make"><FlaskConical size={17} /> Simulate it</a>
          </section>
        )}
      </div>

      {report && (
        <nav className="mobile-bottom-nav" aria-label="Report sections">
          {navItems.filter(([id]) => id !== "story").map(([id, Icon, label]) => <button key={id} type="button" onClick={() => scrollToSection(id)}><Icon size={19} /><span>{label}</span></button>)}
        </nav>
      )}

      <NewAnalysisDialog open={dialogOpen} onOpenChange={setDialogOpen} onStarted={handleStarted} />
      <Toaster position="bottom-right" theme="dark" closeButton />
    </div>
  );
}
