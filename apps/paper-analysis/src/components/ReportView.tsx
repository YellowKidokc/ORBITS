import { lensSuggestions, concepts } from "@contracts/atoms";
import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, CircleAlert, FileText, Info, X } from "lucide-react";
import { ORBITS_META, type LensKey, type OrbitsReport } from "@contracts/orbits";
import { ClaimDossier } from "./ClaimDossier";
import { OrbitNavigator } from "./OrbitNavigator";
import { SpineReading } from "./SpineReading";
import { StoryChain } from "./StoryChain";

type ClaimFilter = "ALL" | "WORK" | "KEEP" | "CONTRADICTED";

function labelize(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function ReportView({ report }: { report: OrbitsReport }) {
  const suggestions = useMemo(() => lensSuggestions(report.source.text), [report.source.text]);
  const [activeLens, setActiveLens] = useState<LensKey | null>("O");
  const [openClaim, setOpenClaim] = useState<string | null>(report.executive.bottleneck_claim_id || report.claims[0]?.id || null);
  const [claimFilter, setClaimFilter] = useState<ClaimFilter>("ALL");
  const isExample = report.run_id.startsWith("EXAMPLE");
  const bottleneck = report.claims.find((claim) => claim.id === report.executive.bottleneck_claim_id);
  const filteredClaims = report.claims.filter((claim) => {
    if (claimFilter === "WORK") return claim.action !== "KEEP";
    if (claimFilter === "KEEP") return claim.action === "KEEP";
    if (claimFilter === "CONTRADICTED") return claim.status === "contradicted";
    return true;
  });

  function openLens(key: LensKey) {
    setActiveLens(key);
    window.setTimeout(() => scrollTo(`lens-${key}`), 0);
  }

  function openClaimById(id: string) {
    setClaimFilter("ALL");
    setOpenClaim(id);
    window.setTimeout(() => scrollTo(`claim-${id}`), 0);
  }

  return (
    <main className="report" id="main-content">
      {isExample && (
        <div className="example-banner"><Info size={16} /> Worked example from the uploaded ORBITS template. Live API receipts appear only on reports you run.</div>
      )}

      <section className="report-hero" id="verdict">
        <div className="verdict-copy">
          <div className="source-kicker">{report.source.kind} · ORBITS Telescope · rule pack {report.rule_pack_version}</div>
          <h1>{report.source.title}</h1>
          <p className="executive-verdict">{report.executive.verdict}</p>
          <p className="executive-summary">{report.executive.summary}</p>
          <div className="verdict-meta">
            <span className="review-chip">REVIEW PENDING</span>
            <span>{report.interpretation_id}</span>
          </div>
        </div>
        <OrbitNavigator report={report} activeLens={activeLens} onSelect={openLens} />
      </section>

      <section className="metric-strip" aria-label="Report metrics">
        <div><strong>{report.metrics.total_claims}</strong><span>claims examined</span></div>
        <div><strong>{report.metrics.source_supported}</strong><span>with exact quotes</span></div>
        <div><strong>{report.metrics.needs_work}</strong><span>need work</span></div>
        <div><strong>{report.metrics.average_confidence}%</strong><span>mean model confidence</span></div>
        <div><strong>{report.metrics.contradicted}</strong><span>proposed contradictions</span></div>
      </section>

      <section className="verdict-evidence">
        <div><span className="detail-label">Strongest point</span><p>{report.executive.strongest_point}</p></div>
        <div><span className="detail-label">Weakest point</span><p>{report.executive.weakest_point}</p></div>
        <div className="bottleneck-line">
          <span className="detail-label">Bottleneck</span>
          {bottleneck ? (
            <button type="button" onClick={() => openClaimById(bottleneck.id)}>{bottleneck.id} · {bottleneck.claim}<ArrowRight size={16} /></button>
          ) : <p>{report.executive.bottleneck_claim_id || "Not named"}</p>}
        </div>
        <div className="editorial-actions">
          <span className="detail-label">Editorial actions</span>
          <ol>{report.executive.editorial_actions.map((action, index) => <li key={`${index}-${action}`}>{action}</li>)}</ol>
        </div>
      </section>

      {report.spine && <SpineReading reading={report.spine} />}

      <section className="report-section" id="lenses">
        <div className="section-heading">
          <div><span className="section-code">O · R · B · I · T · S</span><h2>The six-lens reading</h2></div>
          <p>Every answer keeps the paper-template fields visible. Unknown stays unknown.</p>
        </div>
        <div className="lens-list">
          {ORBITS_META.map((meta) => {
            const lens = report.lenses.find((item) => item.key === meta.key);
            if (!lens) return null;
            const matches = suggestions.filter(([,s]) => s.lens === concepts[`LENS.${meta.key}`].id);
            const open = activeLens === meta.key;
            return (
              <article className={`lens-row ${open ? "open" : ""}`} id={`lens-${meta.key}`} key={meta.key}>
                <button className="lens-key" type="button" onClick={() => setActiveLens(open ? null : meta.key)} aria-expanded={open} aria-controls={`lens-${meta.key}-body`}>{meta.key}</button>
                <div className="lens-content">
                  <button className="lens-heading" type="button" onClick={() => setActiveLens(open ? null : meta.key)} aria-expanded={open}>
                    <span><strong>{meta.name}</strong><small>{meta.question}</small></span>
                    <span className={`verdict-chip verdict-${lens.verdict}`}>{lens.verdict.replaceAll("_", " ")}</span>
                    <ChevronDown size={18} />
                  </button>
                  <p className="lens-reason">{lens.reason}</p>
                  {(
                    <div className="lens-body" id={`lens-${meta.key}-body`} hidden={!open}>
                      {matches.length > 0 && <details className="atom-suggestions">
                        <summary>{matches.length} suggested {matches.length === 1 ? "sense" : "senses"} · review required</summary>
                        <p>These words may point to a lens. Check their meaning in the passage.</p>
                        {matches.map(([id, sense]) => <p key={id}>
                          <strong>{sense.name}</strong> · {Array.from(sense.words).map(w => `“${w}”`).join(", ")}
                          <br/>{sense.question}
                        </p>)}
                      </details>}
                      <dl className="answer-grid">
                        {Object.entries(report.answers[meta.key]).map(([field, value]) => (
                          <div key={field}><dt>{labelize(field)}</dt><dd>{value || "Not supplied."}</dd></div>
                        ))}
                      </dl>
                      <div className="lens-findings">
                        <section><span className="detail-label">Findings</span><ul>{lens.findings.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
                        <section className="missing"><span className="detail-label">Still missing</span><ul>{lens.missing.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
                      </div>
                      <div className="lens-reference-row">
                        <span>Evidence: {lens.evidence_refs.length ? lens.evidence_refs.join(" · ") : "none supplied"}</span>
                        <span>Claims: {lens.claim_ids.length ? lens.claim_ids.map((id) => <button type="button" key={id} onClick={() => openClaimById(id)}>{id}</button>) : "none linked"}</span>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="report-section" id="claims">
        <div className="section-heading claims-heading">
          <div><span className="section-code">CLAIM → EVIDENCE → PROOF</span><h2>Claim dossiers</h2></div>
          <p>The useful unit is the delta: what is needed, what is present, and what still fails to connect them.</p>
        </div>
        <div className="claim-filters" aria-label="Filter claims">
          {([
            ["ALL", `All ${report.claims.length}`],
            ["WORK", `Needs work ${report.metrics.needs_work}`],
            ["KEEP", `Keep ${report.claims.filter((claim) => claim.action === "KEEP").length}`],
            ["CONTRADICTED", `Contradicted ${report.metrics.contradicted}`],
          ] as const).map(([value, label]) => (
            <button type="button" key={value} className={claimFilter === value ? "active" : ""} aria-pressed={claimFilter === value} onClick={() => setClaimFilter(value)}>{label}</button>
          ))}
        </div>
        <div className="claim-table-head" aria-hidden="true"><span>ID</span><span>Claim</span><span>Status</span><span>Confidence</span><span>Action</span><span /></div>
        <div className="claim-list">
          {filteredClaims.map((claim) => (
            <ClaimDossier
              key={claim.id}
              claim={claim}
              sourceText={report.source.text}
              expanded={openClaim === claim.id}
              onToggle={() => setOpenClaim(openClaim === claim.id ? null : claim.id)}
              onOpenLens={openLens}
              onOpenClaim={openClaimById}
              report={report}
            />
          ))}
          {!filteredClaims.length && <p className="empty-state">No claims match this filter.</p>}
        </div>
      </section>

      <section className="report-section" id="story">
        <div className="section-heading">
          <div><span className="section-code">STATE → TRANSITION → STATE</span><h2>The story chain</h2></div>
          <p>What changed, which gate opened, and what history each state carries forward.</p>
        </div>
        <StoryChain events={report.events} />
      </section>

      <section className="report-section" id="ledger">
        <div className="section-heading">
          <div><span className="section-code">SOURCE · CONTEXT · RECEIPTS</span><h2>The run ledger</h2></div>
          <p>Every model call, deterministic check, source boundary, and open question stays attached to the report.</p>
        </div>

        <div className="ledger-grid">
          <section className="context-ledger">
            <h3>Source envelope</h3>
            <dl>
              {Object.entries(report.context).map(([key, value]) => <div key={key}><dt>{labelize(key)}</dt><dd>{value}</dd></div>)}
            </dl>
          </section>
          <section className="boundary-ledger">
            <h3>Boundary notes</h3>
            <ul>{report.executive.boundary_notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
            <h3>Open questions</h3>
            <ul>{report.open_questions.map((question, index) => <li key={index}>{question}</li>)}</ul>
          </section>
        </div>

        <section className="receipt-section">
          <div className="receipt-heading"><h3>API battery</h3><span>{report.receipts.model}</span></div>
          {report.receipts.calls.length ? (
            <div className="receipt-table-wrap">
              <table className="receipt-table">
                <thead><tr><th>Stage</th><th>Status</th><th>Duration</th><th>Input tokens</th><th>Output tokens</th></tr></thead>
                <tbody>{report.receipts.calls.map((call) => (
                  <tr key={call.id}>
                    <td>{call.stage}</td>
                    <td><span className={`call-status call-${call.status}`}>{call.status}</span></td>
                    <td>{(call.duration_ms / 1000).toFixed(1)} s</td>
                    <td>{call.input_tokens?.toLocaleString() ?? "—"}</td>
                    <td>{call.output_tokens?.toLocaleString() ?? "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="empty-receipt">No model calls · this is the worked example.</p>}
          <div className="receipt-meta">
            <span>Run <code>{report.run_id}</code></span>
            <span>Started {new Date(report.receipts.started_at).toLocaleString()}</span>
            <span>Completed {report.receipts.completed_at ? new Date(report.receipts.completed_at).toLocaleString() : "not completed"}</span>
          </div>
        </section>

        <section className="checks-section">
          <h3>Deterministic checks</h3>
          <div className="check-list">
            {report.receipts.checks.map((check) => (
              <article key={check.id} className={`check-row check-${check.status}`}>
                <span className="check-icon">{check.status === "PASS" ? <Check size={16} /> : check.status === "INFO" ? <Info size={16} /> : check.status === "FAIL" ? <X size={16} /> : <CircleAlert size={16} />}</span>
                <div><strong>{check.label}</strong><p>{check.detail}</p></div>
                <span>{check.status}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="source-record">
          <div><FileText size={19} /><div><h3>{report.source.title}</h3><p>{report.source.author} · {report.source.published_at}</p></div></div>
          <dl>
            <div><dt>Locator</dt><dd>{report.source.locator}</dd></div>
            <div><dt>Characters</dt><dd>{report.source.char_count.toLocaleString()}{report.source.truncated ? ` · first ${report.source.text.length.toLocaleString()} analyzed` : " · complete supplied text"}</dd></div>
            <div><dt>Content hash</dt><dd><code>{report.source.content_hash}</code></dd></div>
            <div><dt>Accessed</dt><dd>{new Date(report.source.accessed_at).toLocaleString()}</dd></div>
          </dl>
          <details className="source-text-details"><summary>Read the analyzed source text</summary><pre>{report.source.text}</pre></details>
        </section>
      </section>

      <footer className="report-footer">ORBITS Research Studio · candidate interpretation · human review required</footer>
    </main>
  );
}
