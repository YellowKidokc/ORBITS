import type { OrbitsSource } from "@contracts/orbits";
import {
  argumentMapSchema,
  argumentReadingSchema,
  DISCOVERY,
  discoverySchema,
  MAX_ARGUMENTS,
  togetherSchema,
  type PaperReading,
} from "@contracts/paper";
import { verifyQuote } from "@contracts/record";
import { frameworkRules, SPINE } from "@contracts/spine";
import { findAnalysisRunOptions, updateAnalysisRun } from "../queries/analysis";
import { listModels } from "./ai-client";
import { callModel, sourcePacket } from "./call";

const LEVELS = SPINE.levels
  .map(l => `${l.order}. ${l.label}: ${l.question}\n   Follow-ups to think with: ${l.pilot_probes.join(" ")}`)
  .join("\n");

const checked = <T extends { quote: string }>(text: string, item: T) => ({
  ...item,
  verification: item.quote.trim() ? verifyQuote(text, item.quote) || ("none" as const) : ("none" as const),
});

// Understand first, then find the arguments, then examine each one, then all of them together.
export async function readPaper(
  runId: string,
  source: OrbitsSource,
  saved?: PaperReading
): Promise<PaperReading> {
  const { defaultModelId, models } = await listModels();
  const chosen = (await findAnalysisRunOptions(runId))?.modelId;
  const paper: PaperReading = saved ?? {
    readings: [],
    model: models.some(m => m.id === chosen) ? chosen! : defaultModelId,
    calls: [],
  };
  const text = source.text;
  // Each finished answer is saved at once, so a stopped scan never pays for it again.
  const save = () => updateAnalysisRun(runId, { report: { paper } });
  const packet = sourcePacket(source);
  const base = { runId, calls: paper.calls };

  try {
    if (!paper.discovery) {
      paper.discovery = await callModel({
        ...base,
        id: "paper:discovery",
        stage: "DISCOVERY",
        label: "Whole paper · Understanding it before judging it",
        schema: discoverySchema,
        rules:
          "\nThis pass only seeks to understand. Do not classify anything as an axiom, claim or conclusion, and do not judge it. Say when the paper gives no answer.",
        prompt: `${packet}\n\nDISCOVERY\nAnswer each question once for the whole paper, in under 70 words, using its ID.\n${DISCOVERY.map(([id, q]) => `${id}: ${q}`).join("\n")}`,
        maxTokens: 16000,
      });
      await save();
    }

    if (!paper.map) {
      const map = await callModel({
        ...base,
        id: "paper:arguments",
        stage: "ARGUMENTS",
        label: "Whole paper · Finding its arguments",
        schema: argumentMapSchema,
        rules: frameworkRules(),
        prompt: `${packet}\n\nWHAT WAS UNDERSTOOD\n${JSON.stringify(paper.discovery.answers)}\n\nTASK — FIND THE ARGUMENTS
List the distinct arguments, at most ${MAX_ARGUMENTS}, the ones the paper depends on first. Name any others in not_examined. A paper may hold one argument, several, or only a question with no answer yet. Do not split one argument into its steps.
List every statement those arguments use, once each. The same meaning, scope and qualifiers get the same ID, even where one argument concludes it and another starts from it. Different scope is a different statement.
Keep the author's position apart from objections, quotations and temporary concessions. A question or accusation the author raises to answer is an objection, not the author's belief.
Mark a premise the paper needs but never states as reviewer_proposed, with an empty quote. Never list A0 as a statement.`,
        maxTokens: 20000,
        check: m =>
          new Set(m.statements.map(s => s.id)).size !== m.statements.length || new Set(m.arguments.map(a => a.id)).size !== m.arguments.length
            ? "two entries share one ID"
            : undefined,
      });
      map.statements = map.statements.map(s => checked(text, s));
      paper.map = map;
      await save();
    }

    const { map } = paper;
    for (const [i, argument] of map.arguments.entries()) {
      if (paper.readings.some(r => r.argument === argument.id)) continue;
      const reading = await callModel({
        ...base,
        id: `paper:${argument.id}`,
        stage: "ARGUMENT",
        label: `Argument ${i + 1}/${map.arguments.length} · 13 levels · ${argument.title}`,
        schema: argumentReadingSchema,
        rules: frameworkRules(),
        prompt: `${packet}\n\nWHAT WAS UNDERSTOOD\n${JSON.stringify(paper.discovery.answers)}\n\nSTATEMENTS\n${JSON.stringify(map.statements)}\n\nALL ARGUMENTS\n${JSON.stringify(map.arguments)}\n\nTASK — EXAMINE ONLY ${argument.id}
Answer the 13 levels in this fixed order for this argument.
${LEVELS}
Levels 9, 10 and 11 are parallel examinations that meet again at level 12.
Several answers to a level are allowed. Mark each as the author's or the reviewer's, and quote the paper where it says so. Keep each answer under 60 words. Where nothing fits, leave answers empty and say in open why it is missing, disputed or inapplicable. Never invent a premise to complete a level.
FINDING THE AXIOM. For each statement that might be this argument's axiom, answer: ${SPINE.levels[1].pilot_probes.join(" ")} Then remove it and look for another route to the conclusion. It is required only if the conclusion fails without it. A definition, a repeated phrase or something the paper argues for elsewhere is not an axiom by itself. If you cannot tell, the result is open.
List in uses every statement this argument uses and the role it plays here, by ID. A challenge names the exact statement or step it attacks. Use A0 only if this argument itself relies on it.
Put a statement missing from the list in new_statements, with an ID starting "${argument.id}.", such as ${argument.id}.R1.`,
        maxTokens: 24000,
      });
      // A listed statement handed back is the same record, not a second one. Its first wording stays,
      // and a different wording is kept as a note for a person to check.
      const known = new Map(map.statements.map(s => [s.id, s.text.trim()]));
      const receipt = paper.calls.at(-1)!;
      reading.new_statements = reading.new_statements
        .filter(s => {
          const first = known.get(s.id);
          if (first === undefined) return Boolean(known.set(s.id, s.text.trim()));
          if (first !== s.text.trim())
            (receipt.adjusted ??= []).push(`${s.id}: the AI worded this again as “${s.text.trim().slice(0, 200)}”. The first wording is kept`);
          return false;
        })
        .map(s => checked(text, s));
      map.statements.push(...reading.new_statements);
      paper.readings.push({
        ...reading,
        argument: argument.id,
        levels: reading.levels.map(l => ({ ...l, answers: l.answers.map(a => checked(text, a)) })),
      });
      await save();
    }

    if (!paper.together && paper.readings.length) {
      paper.together = await callModel({
        ...base,
        id: "paper:together",
        stage: "TOGETHER",
        label: "Whole paper · Its arguments examined together",
        schema: togetherSchema,
        rules: frameworkRules(),
        prompt: `${packet}\n\nSTATEMENTS\n${JSON.stringify(map.statements)}\n\nARGUMENTS\n${JSON.stringify(map.arguments)}\n\nEACH ARGUMENT EXAMINED\n${JSON.stringify(paper.readings)}\n\nTASK — EXAMINE THEM TOGETHER
Q14: ${SPINE.discovery.Q14}
Find definitions that change between arguments, statements that contradict each other, support that is truly independent, conclusions that survive the challenges, and what stays unresolved. Two readings of the same text are not independent support. Do not choose an overall axiom by how often it appears.
Then assess the paper in under 180 words: what holds, on what it is conditional, what was overstated, what stays open. An unresolved result is permitted.`,
        maxTokens: 16000,
      });
      await save();
    }
  } catch (error) {
    // Keep the failed receipt with the answers already paid for.
    await save();
    throw error;
  }
  return paper;
}
