import { AlertTriangle, ChevronDown, Quote, ShieldCheck } from "lucide-react";
import type { LensKey, OrbitsClaim, OrbitsReport } from "@contracts/orbits";


interface ClaimDossierProps {
  claim: OrbitsClaim;
  sourceText: string;
  expanded: boolean;
  onToggle: () => void;
  onOpenLens: (key: LensKey) => void;
  onOpenClaim: (id: string) => void;
  report: OrbitsReport;
}

function List({ items, empty = "None supplied." }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return <ul>{items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>;
}

export function ClaimDossier({ claim, sourceText, expanded, onToggle, onOpenLens, onOpenClaim, report }: ClaimDossierProps) {

  return (
    <article className={`claim-dossier ${expanded ? "expanded" : ""}`} id={`claim-${claim.id}`} data-action={claim.action}>
      <button className="claim-row" type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={`${claim.id}-detail`}>
        <span className="claim-id">{claim.id}</span>
        <span className="claim-title">{claim.claim}</span>
        <span className={`status-chip status-${claim.status}`}>G · proposed · {claim.status.replace("_", " ")}</span>
        <span className="claim-confidence">
          <span>G · {Math.round(claim.confidence)}%</span>
          <i><b style={{ transform: `scaleX(${claim.confidence / 100})` }} /></i>
        </span>
        <span className={`action-chip action-${claim.action}`}>{claim.action}</span>
        <ChevronDown className="claim-chevron" size={18} aria-hidden="true" />
      </button>

      {(
        <div className="claim-detail" id={`${claim.id}-detail`} hidden={!expanded}>
          <div className="cep-chain" aria-label="Claim evidence proof chain">
            <section>
              <span className="detail-label">Claim</span>
              <p>{claim.claim}</p>
              <small>{claim.defense_class.replace("_", " ")}</small>
            </section>
            <section>
              <span className="detail-label">Evidence</span>
              <List items={claim.evidence_present} empty="No supporting evidence has been recorded." />
            </section>
            <section>
              <span className="detail-label">Proof reach</span>
              <p>{claim.proof || "No proof account supplied."}</p>
            </section>
          </div>

          <div className="cep-chain" aria-label="Proposed reasoning to review">
            <section><span className="detail-label">Premise needed · G</span><p>{claim.bridge || "Open"}</p></section>
            <section><span className="detail-label">Strongest rival · G</span><p>{claim.rival || "Open"}</p></section>
            <section><span className="detail-label">What could distinguish them · G</span><p>{claim.discriminator || "Open"}</p></section>
          </div>
          <section className="evidence-gap-block">
            <div className="gap-heading">
              <AlertTriangle size={18} />
              <div><span className="detail-label">The evidence-gap delta</span><p>{claim.evidence_gap || "Not supplied; review required."}</p></div>
            </div>
            <div className="gap-columns">
              <div><span className="detail-label">Evidence needed</span><List items={claim.evidence_needed} /></div>
              <div><span className="detail-label">Evidence present</span><List items={claim.evidence_present} /></div>
            </div>
          </section>

          <div className="claim-audit-grid">
            <section className="source-support">
              <span className="detail-label">Source support</span>
              {claim.source_support.length ? claim.source_support.map((support, index) => {
                const matched = support.quote.trim() && sourceText.includes(support.quote);
                return (
                  <blockquote key={`${support.locator}-${index}`} className={matched ? "" : "quote-mismatch"}>
                    <Quote size={15} aria-hidden="true" />
                    <p>“{support.quote}”</p>
                    <footer>{support.locator} · {matched ? "E · exact match" : "unresolved"} · G · {support.role ?? "Unknown"} · relevance pending</footer>
                  </blockquote>
                );
              }) : <p className="muted">No exact source quotation supplied.</p>}
            </section>
            <section>
              <span className="detail-label">Formal restatement</span>
              <p className="formal-restatement">{claim.formal_restatement || "Not supplied."}</p>
              <span className="detail-label spaced">Counterevidence</span>
              <List items={claim.counterevidence} />
            </section>
          </div>

          <div className="kill-grid">
            <section>
              <span className="detail-label">Kill condition</span>
              <p>{claim.kill_condition || "Not supplied."}</p>
            </section>
            <section>
              <span className="detail-label">Required concession</span>
              <p>{claim.required_concession || "Not supplied."}</p>
            </section>
          </div>

          <div className="claim-footer-row">
            <div className="claim-links">
              <span className="detail-label">ORBITS lenses</span>
              <div>{claim.lens_refs.map((key) => <button type="button" key={key} onClick={() => onOpenLens(key)}>{key}</button>)}</div>
            </div>
            {claim.dependencies.length > 0 && (
              <div className="claim-links">
                <span className="detail-label">Depends on</span>
                <div>{claim.dependencies.map((id) => {
                  const exists = report.claims.some((candidate) => candidate.id === id);
                  return <button type="button" key={id} disabled={!exists} onClick={() => onOpenClaim(id)}>{id}</button>;
                })}</div>
              </div>
            )}
          </div>
          <p className="review-note"><ShieldCheck size={16} /> <span><strong>Review note.</strong> {claim.review_note || "Human review pending."}</span></p>
        </div>
      )}
    </article>
  );
}
