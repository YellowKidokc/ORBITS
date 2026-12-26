import { z } from "zod";
import {
  adversarialOutputSchema,
  executiveSchema,
  GATE_NEXT,
  GRAMMAR_NEXT,
  ORBITS_META,
  ORBITS_REPORT_SCHEMA,
  ORBITS_RULE_PACK_VERSION,
  orbitsOutputSchema,
  reportSchema,
  surveyOutputSchema,
  type OrbitsReceipts,
  type OrbitsReport,
  type OrbitsSource,
  type SurveyOutput,
} from "@contracts/orbits";
import { computeMetrics, runDeterministicChecks } from "@contracts/validation";
import {
  findAnalysisRun,
  findAnalysisRunOptions,
  updateAnalysisRun,
} from "../queries/analysis";
import { log } from "../lib/logger";
import { listModels } from "./ai-client";
import {
  splitSections,
  verifyQuote,
  hashSource,
  makeRecord,
} from "@contracts/record";
import { callModel, friendlyAiError, sourcePacket } from "./call";
import { readPaper } from "./read-paper";
import { executeSeries } from "./read-series";
import { frameworkRules } from "@contracts/spine";

function checkQuotes(text: string, claims: SurveyOutput["claims"]) {
  for (const claim of claims)
    for (const support of claim.source_support)
      support.verification = verifyQuote(text, support.quote);
}

export async function executeAnalysis(runId: string): Promise<void> {
  const run = await findAnalysisRun(runId);
  if (!run) return;
  if (run.sourceKind === "series") return executeSeries(runId);
  const fullSource: OrbitsSource = {
    title: run.title,
    kind: run.sourceKind as OrbitsSource["kind"],
    locator: run.sourceLocator,
    author: run.sourceAuthor,
    published_at: run.sourcePublishedAt,
    accessed_at: run.createdAt.toISOString(),
    text: run.sourceText,
    char_count: run.sourceCharCount,
    truncated: run.sourceTruncated,
    content_hash: run.sourceContentHash,
  };

  const sections = splitSections(fullSource.text);
  // A continued run keeps the finished sections that still match the paper.
  const reports: OrbitsReport[] = [];
  for (const done of run.sections ?? []) {
    if (done.source.text !== sections[reports.length]) break;
    reports.push(done);
  }
  let paper = run.report?.paper;
  try {
    // The whole paper is read for its arguments before it is read section by section.
    paper = await readPaper(runId, fullSource, paper);
    const required = new Set(
      paper.readings.flatMap(r => r.axiom_tests.filter(t => t.result === "required").map(t => t.statement))
    );
    const granted = (paper.map?.statements ?? [])
      .filter(s => required.has(s.id))
      .map(s => ({ id: s.id, statement: s.text }));
    for (const [index, text] of sections.entries()) {
      if (index < reports.length) continue;
      const source = {
        ...fullSource,
        text,
        char_count: text.length,
        content_hash: "sha256:" + (await hashSource(text)),
      };
      const receipts: OrbitsReceipts = {
        run_id: runId,
        model: "Discovering available model…",
        started_at: new Date().toISOString(),
        completed_at: null,
        calls: [],
        checks: [],
      };

      const { defaultModelId, models } = await listModels();
      const options = await findAnalysisRunOptions(runId);
      const selectedModelId =
        options?.modelId && models.some(model => model.id === options.modelId)
          ? options.modelId
          : defaultModelId;
      receipts.model = selectedModelId;

      const placeInPaper = `\nThis is section ${index + 1} of ${sections.length} of one paper. ${
        sections.length > 1
          ? "Something not in this section may be in another. Call it not in this section, never missing from the paper."
          : "This is the whole paper."
      }${
        reports.length
          ? "\nClaims from earlier sections, for context only: " +
            JSON.stringify(reports.flatMap((r, i) => r.claims.map(c => `section ${i + 1} ${c.id}: ${c.claim}`)))
          : ""
      }`;
      const callStage = <S extends z.ZodType>(
        stage: OrbitsReceipts["calls"][number]["stage"],
        label: string,
        schema: S,
        prompt: string,
        maxTokens: number,
        check?: (value: z.infer<S>) => string | undefined
      ) =>
        callModel({
          runId,
          id: `${index + 1}:${stage.toLowerCase()}`,
          stage,
          label: `Section ${index + 1}/${sections.length} · ${label}`,
          calls: receipts.calls,
          schema,
          rules: frameworkRules(granted) + placeInPaper,
          prompt,
          maxTokens,
          check,
        });

      const survey: SurveyOutput = await callStage(
        "SURVEY",
        "1 of 4 · Source survey and claim extraction",
        surveyOutputSchema,
        `${sourcePacket(source)}\n\nTASK 1 — SOURCE SURVEY\nRead the whole supplied source. Give it a precise title and fill the eight context fields concisely. Extract only the 3–5 most load-bearing claim seeds, not every sentence. Include the central thesis and its most vulnerable inference. Each seed needs an ID, claim text, exact source support, and ORBITS lens references. Do not build full dossiers in this stage; the adversarial pass will do that work.`,
        20000
      );
      checkQuotes(text, survey.claims);
      const claimPacket = JSON.stringify(survey.claims);
      const orbits = await callStage(
        "ORBITS",
        "2 of 4 · Six-lens ORBITS mapping",
        orbitsOutputSchema,
        `${sourcePacket(source)}\n\nCLAIM INDEX\n${claimPacket}\n\nORBITS LETTER QUESTIONS\n${ORBITS_META.map(lens => `${lens.key} — ${lens.name}: ${lens.question}`).join("\n")}\n\nTASK 2 — ORBITS PAPER TEMPLATE + STORY CHAIN\nFill every field of the O/R/B/I/T/S paper template. Return exactly six lens objects in O,R,B,I,T,S order. For each lens, attach evidence references and claim IDs, then name what is missing. Use UNKNOWN rather than manufacturing a verdict.\nThen cut the source into at most 8 events, where one event is one change of State. Use only the supplied grammar. Every event needs the full O/R/B/I/T/S envelope. Begin with an origin event whose from is []. In every later event, from must contain only IDs of earlier event objects, never state names: for example, E1 may have state viable and from [], then E2 may have state gate and from ["E1"]. Do not write from ["viable"] or from ["gate"]. Validate every parent state's allowed transition before assigning the child state. The agent is never the Operator: O states the operation, not the agent's name. At gates, B says can / may / must. After an actual act, I names history. Corruption names affected agents. Restoration keeps history. Mark anything inferred but unstated in unsure.\nALLOWED NEXT STATES\n${JSON.stringify(GRAMMAR_NEXT)}\nGATE BRANCHES\n${JSON.stringify(GATE_NEXT)}`,
        20000
      );

      const adversarial = await callStage(
        "ADVERSARIAL",
        "3 of 4 · Adversarial evidence and proof audit",
        adversarialOutputSchema,
        `${sourcePacket(source)}\n\nCURRENT CLAIMS\n${JSON.stringify(survey.claims)}\n\nORBITS LENSES\n${JSON.stringify(orbits.lenses)}\n\nTASK 3 — ADVERSARIAL AUDIT\nFor each claim fill bridge (the extra premise connecting observation to conclusion), rival (strongest alternative), and discriminator (what could tell them apart). Use null for genuine gaps. Distinguish an admitted foundation and its predictions from independently gathered findings. Separate a necessary ground, a personal mind and identification with Christ. Do not count compatibility as independent confirmation. For each quote propose its role relative to this exact claim. A citation can establish attribution while leaving the inference open. A limitation cannot serve as direct support for the conclusion it limits. Expand the claim seeds into complete dossiers, then try to break each claim beside the source, not beside a straw man. Preserve every claim ID. Keep each prose field under 45 words and each list to its schema limit; substantive beats exhaustive. Check exact quotations, evidence-to-proof reach, proof-to-claim overreach, hidden assumptions, counterevidence, kill conditions, and dependency chains. Strengthen the dossiers rather than flattening them into scores. KEEP only what the source actually carries; FIX repairable wording; DEMOTE overreach; CUT claims that should not remain. Use contradicted only when supplied evidence actually contradicts the claim. Do not silently harmonize tensions; put them in open_questions.`,
        24000,
        ({ claims }) => {
          const ids = new Set(claims.map(c => c.id));
          return ids.size !== claims.length || ids.size !== survey.claims.length || survey.claims.some(c => !ids.has(c.id))
            ? `it must return exactly these claim IDs, once each: ${survey.claims.map(c => c.id).join(", ")}`
            : undefined;
        }
      );

      checkQuotes(text, adversarial.claims);
      const placeholderExecutive = {
        verdict: "",
        summary: "",
        dominant_theme: "",
        strongest_point: "",
        weakest_point: "",
        bottleneck_claim_id: "",
        editorial_actions: [],
        boundary_notes: [],
      };
      const preReport: OrbitsReport = {
        provenance: {
          default: "G/proposed",
          generated: [
            "claims.*.status",
            "claims.*.confidence",
            "claims.*.dependencies",
            "executive",
            "answers",
            "lenses",
            "events",
            "context",
            "open_questions",
          ],
          extracted: [
            "source.text",
            "claims.*.source_support.*.quote (exact only)",
          ],
          computed: [
            "metrics",
            "receipts",
            "claims.*.source_support.*.verification",
          ],
          evaluation: "not_checked",
        },
        schema_version: ORBITS_REPORT_SCHEMA,
        rule_pack_version: ORBITS_RULE_PACK_VERSION,
        review_status: "PENDING",
        run_id: runId,
        interpretation_id: `tp:orbits/run/${runId}/section/${index + 1}`,
        source,
        context: survey.context,
        executive: placeholderExecutive,
        metrics: computeMetrics({ claims: adversarial.claims }),
        answers: orbits.answers,
        lenses: orbits.lenses,
        claims: adversarial.claims,
        events: orbits.events,
        open_questions: adversarial.open_questions,
        receipts,
      };
      // The synthesis call is still running here, so its own API receipt cannot be
      // complete yet. Keep that transient state out of the evidence shown to the
      // executive; the final report recomputes the full four-call receipt check.
      preReport.receipts.checks = runDeterministicChecks(preReport).filter(
        check => check.id !== "api-receipts"
      );

      const executive = await callStage(
        "SYNTHESIS",
        "4 of 4 · Executive verdict and editorial synthesis",
        z.object({ executive: executiveSchema }),
        `${sourcePacket(source)}\n\nCONTEXT\n${JSON.stringify(survey.context)}\n\nAUDITED CLAIMS\n${JSON.stringify(adversarial.claims)}\n\nORBITS LENSES\n${JSON.stringify(orbits.lenses)}\n\nDETERMINISTIC CHECKS\n${JSON.stringify(preReport.receipts.checks)}\n\nTASK 4 — EXECUTIVE VERDICT\nWrite the report, not a data-browser summary. Say first what follows from what is granted, then what does not follow even so, then what stays open. Lead with a specific verdict that follows from the claim audit and ORBITS readings. Name the dominant theme, strongest point, weakest point, and the single bottleneck claim ID. Give concrete editorial actions in priority order and boundary notes that prevent overclaiming. Explicitly account for any failed deterministic quote or grammar check. Do not repeat the whole source and do not introduce new evidence.`,
        16000
      );

      const finalReport: OrbitsReport = {
        ...preReport,
        executive: executive.executive,
        metrics: computeMetrics({ claims: adversarial.claims }),
        receipts: { ...receipts, completed_at: new Date().toISOString() },
      };
      finalReport.receipts.checks = runDeterministicChecks(finalReport);
      const validated = reportSchema.parse(finalReport);
      reports.push(validated);
      await updateAnalysisRun(runId, { sections: reports });
    }
    const record = await makeRecord(reports, paper);
    if ("sha256:" + record.reference_points.sha256 !== run.sourceContentHash)
      throw Error("Source lock mismatch");
    await updateAnalysisRun(runId, {
      status: "COMPLETE",
      currentStage: "Report ready",
      report: record,
      error: null,
      completedAt: new Date(),
    });
    log.info("ORBITS analysis completed", { runId, sections: reports.length });
  } catch (error) {
    const message = friendlyAiError(error);
    await updateAnalysisRun(runId, {
      sections: reports,
      status: "FAILED",
      currentStage: "Analysis stopped",
      error: message,
      completedAt: new Date(),
    });
    log.error("ORBITS analysis failed", { runId, error: message });
  }
}
