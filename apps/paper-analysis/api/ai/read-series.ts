import type { PaperReading } from "@contracts/paper";
import { isA0, joinPapers, MAX_SERIES, seriesFacts, seriesLinksSchema, seriesPlanSchema, seriesReadingSchema, type SeriesReading } from "@contracts/series";
import { frameworkRules, SPINE } from "@contracts/spine";
import { findAnalysisRun, updateAnalysisRun } from "../queries/analysis";
import { listModels } from "./ai-client";
import { callModel, friendlyAiError } from "./call";

// About what the model can hold at once with room for its answer.
const MAX_PACKET = 320_000;
class PlanError extends Error {}

// Each paper was read on its own first. This compares those readings, not the raw text.
function packetOf(key: string, title: string, paper: PaperReading) {
  const id = (x: string) => (x === "A0" ? x : `${key}:${x}`);
  return {
    paper: key,
    title,
    assessment: paper.together?.assessment,
    statements: paper.map!.statements.map(s => ({ id: id(s.id), text: s.text, speaker: s.speaker, standing: s.standing })),
    arguments: paper.map!.arguments.map(a => {
      const r = paper.readings.find(x => x.argument === a.id);
      return {
        id: id(a.id), title: a.title, question: a.question, direction: a.direction, standing: a.standing, target: id(a.target),
        uses: r?.uses.map(u => `${id(u.statement)} as ${u.role}`),
        axiom_tests: r?.axiom_tests.map(t => ({ statement: id(t.statement), result: t.result, removed_what_fails: t.removed_what_fails, other_route: t.other_route })),
        levels: r?.levels.filter(l => ![2, 4, 5].includes(l.order)).map(l => ({ level: SPINE.levels[l.order - 1].label, answers: l.answers.map(x => `${x.by}: ${x.text}`), finding: l.finding, open: l.open })),
      };
    }),
  };
}

async function readSeries(runId: string): Promise<void> {
  const run = (await findAnalysisRun(runId))!;
  const plan = seriesPlanSchema.parse(JSON.parse(run.sourceText));
  const found = [];
  for (const [i, id] of plan.papers.slice(0, MAX_SERIES).entries()) {
    const r = await findAnalysisRun(id);
    if (!r?.report?.paper?.together) throw new PlanError(`Paper ${i + 1} has no finished 13-level reading. Finish its scan, then continue. Nothing was sent to the AI.`);
    found.push({ key: `P${i + 1}`, id, title: r.title, hash: r.sourceContentHash, paper: r.report.paper as PaperReading });
  }
  const series: SeriesReading = run.report?.series ?? {
    plan, papers: found.map(({ key, id, title, hash }) => ({ key, id, title, hash })), shared: [], notes: [], model: (await listModels()).defaultModelId, calls: [],
  };
  const packet = JSON.stringify(found.map(f => packetOf(f.key, f.title, f.paper)));
  if (packet.length > MAX_PACKET) throw new PlanError("These papers are too much for one reading. Make two shorter series. Nothing was sent to the AI.");
  const save = () => updateAnalysisRun(runId, { report: { series } });
  const head = `SERIES\nTitle: ${plan.title}\nShared question: ${plan.question || "Not stated"}\nDeclared foundation: ${plan.declared || "None declared"}\n\nPAPERS IN ORDER, EACH ALREADY READ ON ITS OWN\n${packet}`;
  const base = { runId, calls: series.calls, rules: frameworkRules() };
  try {
    if (!series.links) {
      series.links = await callModel({
        ...base,
        id: "series:links", stage: "SERIES", label: "Series · Matching statements across the papers", schema: seriesLinksSchema, maxTokens: 16000,
        prompt: `${head}\n\nTASK — COMPARE THE STATEMENTS
List in same only statements from different papers whose meaning, scope and qualifiers all match, so that one could stand in for the other without changing any argument. The speaker may differ: an accusation answered elsewhere can still be the same statement. Shared words or a shared theme are not enough. Where two look alike but one is wider, narrower, stronger or hedged, put them in near and say the difference. When unsure, use near.
List terms whose meaning changes between papers, and statements the author holds in one paper that contradict what the author holds in another. An objection the author answers is not a contradiction.
Copy IDs exactly. Never list A0. Empty lists are a true result.`,
      });
      Object.assign(series, joinPapers(found, series.links.same));
      await save();
    }
    if (!series.reading) {
      const whole = series.whole!;
      const facts = seriesFacts(whole, series.papers.map(p => p.key));
      series.reading = await callModel({
        ...base,
        id: "series:reading", stage: "SERIES", label: "Series · 13 levels for the whole series", schema: seriesReadingSchema, maxTokens: 20000,
        prompt: `${head}\n\nSTATEMENTS SHARED BETWEEN PAPERS, NOW ONE RECORD EACH\n${JSON.stringify(series.shared.map(s => ({ ...s, text: whole.map!.statements.find(x => x.id === s.id)?.text })))}\n\nWORKED OUT FROM THE LINKS\n${JSON.stringify(facts)}\n\nCOMPARED\n${JSON.stringify({ ...series.links, same: undefined })}\n\nTASK — READ THE SERIES AS ONE WORK
Use the shared ID, such as S1, wherever a statement has one.
Answer the 13 levels in this fixed order for the series as a whole, naming the papers each answer comes from. Keep each answer under 70 words. Where nothing fits, leave answers empty and say in open why it is missing, disputed or inapplicable. Never invent a premise to join the papers.
${SPINE.levels.map(l => `${l.order}. ${l.label}: ${l.question}`).join("\n")}
SERIES AXIOM. For each statement that might be an axiom of the whole series, answer: ${SPINE.levels[1].pilot_probes.join(" ")} Then look for another route. Name in removed_what_fails the arguments that fail and their papers. ${
          !plan.declared
            ? "The series declares no foundation. Propose one candidate only if removing it breaks arguments in more than one paper; otherwise leave candidate.statement empty and say why it stays open."
            : isA0(plan.declared)
              ? "The series declares A0 as its foundation. It is counted once. Leave candidate.statement empty and say in why which arguments actually use A0 and which stand without it."
              : "The author has declared the foundation. Do not replace it. Leave candidate.statement empty and say in why which arguments rely on it and which stand without it."
        } How often a statement appears is never a reason. Only what fails without it counts.
Two papers by one author, or two readings of one source, are not independent support.
Say which conclusions survive the challenges across the series, on what they are conditional, and what stays unresolved. Then assess the series in under 220 words. An unresolved result is permitted.`,
      });
      await save();
    }
  } catch (error) {
    await save();
    throw error;
  }
}

export async function executeSeries(runId: string): Promise<void> {
  try {
    await readSeries(runId);
    await updateAnalysisRun(runId, { status: "COMPLETE", currentStage: "Series ready", error: null, completedAt: new Date() });
  } catch (error) {
    await updateAnalysisRun(runId, {
      status: "FAILED", currentStage: "Analysis stopped", completedAt: new Date(),
      error: error instanceof PlanError ? error.message : friendlyAiError(error),
    });
  }
}
