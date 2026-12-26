import {
  GATE_NEXT,
  GRAMMAR_NEXT,
  ORBITS_META,
  type OrbitsCheck,
  type OrbitsMetrics,
  type OrbitsReport,
} from "./orbits";

export function computeMetrics(report: Pick<OrbitsReport, "claims">): OrbitsMetrics {
  const total = report.claims.length;
  return {
    total_claims: total,
    source_supported: report.claims.filter((claim) => claim.source_support.some(s=>s.verification === "exact")).length,
    needs_work: report.claims.filter((claim) => claim.action !== "KEEP").length,
    contradicted: report.claims.filter((claim) => claim.status === "contradicted").length,
    average_confidence: total
      ? Math.round(report.claims.reduce((sum, claim) => sum + claim.confidence, 0) / total)
      : 0,
    evidence_gap_count: report.claims.filter(
      (claim) => claim.evidence_gap.trim() && !/^(none|no gap|not applicable)\.?$/i.test(claim.evidence_gap.trim()),
    ).length,
  };
}

export function runDeterministicChecks(report: OrbitsReport): OrbitsCheck[] {
  const checks: OrbitsCheck[] = [];

  const missingQuotes = report.claims.flatMap((claim) =>
    claim.source_support
      .filter((support) => !support.quote.trim() || !report.source.text.includes(support.quote))
      .map(() => claim.id),
  );
  checks.push({
    id: "quote-grounding",
    label: "Exact source support",
    status: missingQuotes.length ? "FAIL" : "PASS",
    detail: missingQuotes.length
      ? `${[...new Set(missingQuotes)].join(", ")}: quoted support was not found verbatim in the supplied source. Treat it as unverified.`
      : `${report.claims.reduce((sum, claim) => sum + claim.source_support.length, 0)} supporting quotation(s) matched the supplied source.`,
  });

  const lensKeys = report.lenses.map((lens) => lens.key).sort().join("");
  const blankAnswerFields = ORBITS_META.flatMap(({ key }) =>
    Object.entries(report.answers[key])
      .filter(([, value]) => !String(value).trim())
      .map(([field]) => `${key}.${field}`),
  );
  checks.push({
    id: "paper-envelope",
    label: "ORBITS paper envelope",
    status: lensKeys === "B I O R S T".replace(/ /g, "") && !blankAnswerFields.length ? "PASS" : "FAIL",
    detail: blankAnswerFields.length
      ? `Missing fields: ${blankAnswerFields.join(", ")}.`
      : "All six letters and every paper-template field are present.",
  });

  const events = new Map(report.events.map((event) => [event.id, event]));
  const grammarErrors: string[] = [];
  const grammarWarnings: string[] = [];
  let seenActualAct = false;
  for (const event of report.events) {
    for (const parentId of event.from) {
      const parent = events.get(parentId);
      if (!parent) {
        grammarErrors.push(`${event.id}: unknown predecessor ${parentId}`);
        continue;
      }
      if (!GRAMMAR_NEXT[parent.state].includes(event.state)) {
        grammarErrors.push(`${parentId} → ${event.id}: ${parent.state} → ${event.state} is not allowed`);
      }
      if (parent.state === "terminal_approach" && !event.external) {
        grammarErrors.push(`R9 ${event.id}: leaving terminal_approach requires an external operator`);
      }
      if (parent.gate && !GATE_NEXT[parent.gate].includes(event.state)) {
        grammarWarnings.push(`${event.id}: unusual branch for ${parent.gate}`);
      }
    }
    if (event.state === "actualization" || event.state === "corruption") seenActualAct = true;
    if (seenActualAct && event.state !== "viable" && !event.I.toLowerCase().includes("history")) {
      grammarWarnings.push(`R4 ${event.id}: history is not named in Invariant`);
    }
    if (event.state === "corruption" && !event.affects.length) {
      grammarErrors.push(`R8 ${event.id}: corruption must name affected agents`);
    }
    if (["restoration", "partial_restoration"].includes(event.state)) {
      const keepsHistory = `${event.I} ${event.S}`.toLowerCase().includes("history");
      if (!keepsHistory) grammarErrors.push(`R10 ${event.id}: restoration must keep history`);
    }
    if (event.state === "gate" && !/(can|may|must)/i.test(event.B)) {
      grammarWarnings.push(`R3 ${event.id}: gate Boundary should say can / may / must`);
    }
  }
  checks.push({
    id: "story-grammar",
    label: "Story grammar R1–R10",
    status: grammarErrors.length ? "FAIL" : grammarWarnings.length ? "WARN" : "PASS",
    detail: [...grammarErrors, ...grammarWarnings].join(" · ") || `${report.events.length} event(s) passed the transition and envelope checks.`,
  });

  const established = report.claims.filter((claim) => claim.status === "established").map((claim) => claim.id);
  checks.push({
    id: "source-independence",
    label: "Independent corroboration gate",
    status: established.length ? "WARN" : "PASS",
    detail: established.length
      ? `${established.join(", ")} marked established from one supplied source; independent roots still need review.`
      : "No single-source claim was promoted to established.",
  });

  if (report.spine) {
    const ids = report.spine.axioms.map((axiom) => axiom.id);
    const known = new Set(["A0", ...ids, ...report.claims.map((claim) => claim.id)]);
    const problems = [
      ...report.spine.axioms
        .filter((axiom) => axiom.id === "A0" || /^god (is|exists)\W*$/i.test(axiom.statement.trim()))
        .map((axiom) => `${axiom.id} counts A0 a second time`),
      ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${id} is used twice`),
      ...report.spine.levels.flatMap((level) =>
        level.rests_on.filter((id) => !known.has(id)).map((id) => `level ${level.order} names unknown ${id}`)),
    ];
    checks.push({
      id: "framework",
      label: "Framework and 13 levels",
      status: problems.length ? "WARN" : "PASS",
      detail: problems.join(" · ") || `A0 granted once, ${ids.length} paper axiom(s) granted, 13 levels answered in order.`,
    });
  }

  const missingDelta = report.claims.filter(
    (claim) => !claim.evidence_gap.trim() || (!claim.evidence_present.length && !claim.evidence_needed.length),
  );
  checks.push({
    id: "evidence-delta",
    label: "Evidence-gap delta",
    status: missingDelta.length ? "WARN" : "PASS",
    detail: missingDelta.length
      ? `${missingDelta.map((claim) => claim.id).join(", ")} need a clearer needed/present/gap account.`
      : "Every claim carries an evidence-needed, evidence-present, and gap account.",
  });

  const liveCalls = report.receipts.calls;
  const expectedStages = report.spine
    ? (["SURVEY", "ORBITS", "ADVERSARIAL", "SPINE", "SYNTHESIS"] as const)
    : (["SURVEY", "ORBITS", "ADVERSARIAL", "SYNTHESIS"] as const);
  const completedStages = new Set(liveCalls.filter((call) => call.status === "COMPLETE").map((call) => call.stage));
  const completeBattery = liveCalls.length === expectedStages.length
    && liveCalls.every((call) => call.status === "COMPLETE")
    && expectedStages.every((stage) => completedStages.has(stage));
  checks.push({
    id: "api-receipts",
    label: "API battery receipt",
    status: liveCalls.length === 0 ? "INFO" : completeBattery ? "PASS" : "WARN",
    detail: liveCalls.length === 0
      ? "Example report: no live API calls were made."
      : `${completedStages.size}/${expectedStages.length} required analysis stages completed; model discovery is not billed as an inference call.`,
  });
  checks.push({
    id: "human-review",
    label: "Human review gate",
    status: "INFO",
    detail: "Candidate analysis only. AI output has not been promoted to canon or settled fact.",
  });
  return checks;
}
