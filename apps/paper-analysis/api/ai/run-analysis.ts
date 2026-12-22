import { generateObject } from "ai";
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
import { findAnalysisRun, findAnalysisRunOptions, updateAnalysisRun } from "../queries/analysis";
import { log } from "../lib/logger";
import { classifyAiError, listModels } from "./ai-client";
import { kimiGw } from "./provider";

const COMMON_RULES = `You are producing a candidate ORBITS interpretation, never settled truth or canon. "I don't know" is better than a guess.
Use TRUE, FALSE, UNKNOWN, or NOT_APPLICABLE honestly. The source is one supplied source: never mark a claim established from it alone.
Every source_support.quote must be an exact, continuous, verbatim substring of the supplied source. Do not invent citations, sources, quotations, evidence, dates, or mechanisms.
Separate possibility, occurrence, authorization, consent, and obligation. Keep source, mechanism, and recipient distinct.
A missing observation does not establish nonoccurrence. Readout is evidence, never truth itself. A legal finding is a Readout, not automatic fact.
Keep the distinction between a change of standing and a change of history. A painful confession must never score below a comfortable lie merely because it is less calm.
Every claim needs bite: evidence needed, evidence present, the actual gap, counterevidence, a kill condition, and the concession required.
Use concise but substantive prose. Preserve claim IDs exactly when they are supplied.`;

function sourcePacket(source: OrbitsSource): string {
  return `SOURCE METADATA\nTitle: ${source.title}\nKind: ${source.kind}\nLocator: ${source.locator}\nAuthor: ${source.author}\nPublished: ${source.published_at}\nTruncated for analysis: ${source.truncated ? "yes" : "no"}\n\nSOURCE TEXT\n${source.text}`;
}

function friendlyAiError(error: unknown): string {
  const classified = classifyAiError(error);
  switch (classified.name) {
    case "AiUnavailable":
      return "AI quota or membership entitlement is unavailable. The site owner needs to restore AI access before another run.";
    case "AiMisconfigured":
      return "AI is not provisioned for this site. Publish or reopen the site once, then retry.";
    case "ContentRejected":
      return "The analysis request was rejected. Review the source and try a different excerpt.";
    case "AiTransient":
      return "The analysis service was interrupted. No automatic retry was made, so a completed call cannot be accidentally billed twice.";
    case "AiInvalidRequest":
      return `The analysis request was invalid: ${classified.message}`;
    default:
      return classified.message || "Analysis failed before the report could be completed.";
  }
}

export async function executeAnalysis(runId: string): Promise<void> {
  const run = await findAnalysisRun(runId);
  if (!run) return;
  const source: OrbitsSource = {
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

  const receipts: OrbitsReceipts = {
    run_id: runId,
    model: "Discovering available model…",
    started_at: new Date().toISOString(),
    completed_at: null,
    calls: [],
    checks: [],
  };

  try {
    await updateAnalysisRun(runId, { status: "RUNNING", currentStage: "Discovering available model", error: null });
    const { defaultModelId, models } = await listModels();
    const options = await findAnalysisRunOptions(runId);
    const selectedModelId = options?.modelId && models.some((model) => model.id === options.modelId)
      ? options.modelId
      : defaultModelId;
    receipts.model = selectedModelId;

    async function callStage<S extends z.ZodType>(
      stage: "SURVEY" | "ORBITS" | "ADVERSARIAL" | "SYNTHESIS",
      label: string,
      schema: S,
      prompt: string,
      maxTokens: number,
    ): Promise<z.infer<S>> {
      const started = Date.now();
      const call: OrbitsReceipts["calls"][number] = {
        id: `${runId}:${stage.toLowerCase()}`,
        stage,
        status: "RUNNING",
        started_at: new Date(started).toISOString(),
        duration_ms: 0,
      };
      receipts.calls.push(call);
      await updateAnalysisRun(runId, { status: "RUNNING", currentStage: label });
      try {
        const result = await generateObject({
          model: kimiGw(selectedModelId),
          schema,
          system: COMMON_RULES,
          prompt,
          abortSignal: AbortSignal.timeout(480_000),
          maxRetries: 0,
          providerOptions: {
            "kimi-gw": {
              max_completion_tokens: maxTokens,
              reasoning_effort: stage === "ADVERSARIAL" || stage === "SYNTHESIS" ? "medium" : "low",
            },
          },
        });
        call.status = "COMPLETE";
        call.duration_ms = Date.now() - started;
        call.input_tokens = result.usage.inputTokens;
        call.output_tokens = result.usage.outputTokens;
        return result.object as z.infer<S>;
      } catch (error) {
        call.status = "FAILED";
        call.duration_ms = Date.now() - started;
        call.error = friendlyAiError(error);
        const diagnostics = error && typeof error === "object" ? error as {
          text?: unknown;
          finishReason?: unknown;
          usage?: unknown;
          cause?: unknown;
        } : {};
        log.error("ORBITS analysis stage failed", {
          runId,
          stage,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          finishReason: diagnostics.finishReason,
          usage: diagnostics.usage ? JSON.stringify(diagnostics.usage).slice(0, 1200) : undefined,
          generatedText: typeof diagnostics.text === "string" ? diagnostics.text.slice(0, 500) : undefined,
          cause: diagnostics.cause instanceof Error ? diagnostics.cause.message : undefined,
        });
        throw error;
      }
    }

    const survey: SurveyOutput = await callStage(
      "SURVEY",
      "1 of 4 · Source survey and claim extraction",
      surveyOutputSchema,
      `${sourcePacket(source)}\n\nTASK 1 — SOURCE SURVEY\nRead the whole supplied source. Give it a precise title and fill the eight context fields concisely. Extract only the 3–5 most load-bearing claim seeds, not every sentence. Include the central thesis and its most vulnerable inference. Each seed needs an ID, claim text, exact source support, and ORBITS lens references. Do not build full dossiers in this stage; the adversarial pass will do that work.`,
      20000,
    );
    source.title = survey.suggested_title.slice(0, 240) || source.title;
    await updateAnalysisRun(runId, { title: source.title });

    const claimPacket = JSON.stringify(survey.claims);
    const orbits = await callStage(
      "ORBITS",
      "2 of 4 · Six-lens ORBITS mapping",
      orbitsOutputSchema,
      `${sourcePacket(source)}\n\nCLAIM INDEX\n${claimPacket}\n\nORBITS LETTER QUESTIONS\n${ORBITS_META.map((lens) => `${lens.key} — ${lens.name}: ${lens.question}`).join("\n")}\n\nTASK 2 — ORBITS PAPER TEMPLATE + STORY CHAIN\nFill every field of the O/R/B/I/T/S paper template. Return exactly six lens objects in O,R,B,I,T,S order. For each lens, attach evidence references and claim IDs, then name what is missing. Use UNKNOWN rather than manufacturing a verdict.\nThen cut the source into at most 8 events, where one event is one change of State. Use only the supplied grammar. Every event needs the full O/R/B/I/T/S envelope. Begin with an origin event whose from is []. In every later event, from must contain only IDs of earlier event objects, never state names: for example, E1 may have state viable and from [], then E2 may have state gate and from [\"E1\"]. Do not write from [\"viable\"] or from [\"gate\"]. Validate every parent state's allowed transition before assigning the child state. The agent is never the Operator: O states the operation, not the agent's name. At gates, B says can / may / must. After an actual act, I names history. Corruption names affected agents. Restoration keeps history. Mark anything inferred but unstated in unsure.\nALLOWED NEXT STATES\n${JSON.stringify(GRAMMAR_NEXT)}\nGATE BRANCHES\n${JSON.stringify(GATE_NEXT)}`,
      20000,
    );

    const adversarial = await callStage(
      "ADVERSARIAL",
      "3 of 4 · Adversarial evidence and proof audit",
      adversarialOutputSchema,
      `${sourcePacket(source)}\n\nCURRENT CLAIMS\n${JSON.stringify(survey.claims)}\n\nORBITS LENSES\n${JSON.stringify(orbits.lenses)}\n\nTASK 3 — ADVERSARIAL AUDIT\nExpand the claim seeds into complete dossiers, then try to break each claim beside the source, not beside a straw man. Preserve every claim ID. Keep each prose field under 45 words and each list to its schema limit; substantive beats exhaustive. Check exact quotations, evidence-to-proof reach, proof-to-claim overreach, hidden assumptions, counterevidence, kill conditions, and dependency chains. Strengthen the dossiers rather than flattening them into scores. KEEP only what the source actually carries; FIX repairable wording; DEMOTE overreach; CUT claims that should not remain. Use contradicted only when supplied evidence actually contradicts the claim. Do not silently harmonize tensions; put them in open_questions.`,
      24000,
    );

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
      schema_version: ORBITS_REPORT_SCHEMA,
      rule_pack_version: ORBITS_RULE_PACK_VERSION,
      review_status: "PENDING",
      run_id: runId,
      interpretation_id: `tp:orbits/run/${runId}`,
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
    preReport.receipts.checks = runDeterministicChecks(preReport).filter((check) => check.id !== "api-receipts");

    const executive = await callStage(
      "SYNTHESIS",
      "4 of 4 · Executive verdict and editorial synthesis",
      z.object({ executive: executiveSchema }),
      `${sourcePacket(source)}\n\nCONTEXT\n${JSON.stringify(survey.context)}\n\nAUDITED CLAIMS\n${JSON.stringify(adversarial.claims)}\n\nORBITS LENSES\n${JSON.stringify(orbits.lenses)}\n\nDETERMINISTIC CHECKS\n${JSON.stringify(preReport.receipts.checks)}\n\nTASK 4 — EXECUTIVE VERDICT\nWrite the report, not a data-browser summary. Lead with a specific verdict that follows from the claim audit and ORBITS readings. Name the dominant theme, strongest point, weakest point, and the single bottleneck claim ID. Give concrete editorial actions in priority order and boundary notes that prevent overclaiming. Explicitly account for any failed deterministic quote or grammar check. Do not repeat the whole source and do not introduce new evidence.`,
      8000,
    );

    const finalReport: OrbitsReport = {
      ...preReport,
      executive: executive.executive,
      metrics: computeMetrics({ claims: adversarial.claims }),
      receipts: { ...receipts, completed_at: new Date().toISOString() },
    };
    finalReport.receipts.checks = runDeterministicChecks(finalReport);
    const validated = reportSchema.parse(finalReport);
    await updateAnalysisRun(runId, {
      title: validated.source.title,
      status: "COMPLETE",
      currentStage: "Report ready",
      report: validated,
      error: null,
      completedAt: new Date(),
    });
    log.info("ORBITS analysis completed", { runId, calls: validated.receipts.calls.length });
  } catch (error) {
    const message = friendlyAiError(error);
    await updateAnalysisRun(runId, {
      status: "FAILED",
      currentStage: "Analysis stopped",
      error: message,
      completedAt: new Date(),
    });
    log.error("ORBITS analysis failed", { runId, error: message });
  }
}
