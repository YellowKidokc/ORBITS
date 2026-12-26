import type { OrbitsSource } from "@contracts/orbits";
import {
  argumentMapSchema,
  adversarySchema,
  closingSchema,
  DISCOVERY,
  discoverySchema,
  groundSchema,
  MAX_ARGUMENTS,
  togetherSchema,
  workSchema,
  type ArgumentReading,
  type PaperReading,
  type Statement,
} from "@contracts/paper";
import { verifyQuote } from "@contracts/record";
import { frameworkRules, SPINE } from "@contracts/spine";
import { findAnalysisRunOptions, updateAnalysisRun } from "../queries/analysis";
import { listModels } from "./ai-client";
import { callModel, sourcePacket } from "./call";
import { adversary } from "./provider";

const levelTask = (first: number, last: number) => `Answer levels ${first} to ${last} of the 13, in this fixed order, for this argument.
${SPINE.levels
  .slice(first - 1, last)
  .map(l => `${l.order}. ${l.label}: ${l.question}\n   Follow-ups to think with: ${l.pilot_probes.join(" ")}`)
  .join("\n")}
Several answers to a level are allowed. Mark each as the author's or the reviewer's, and quote the paper where it says so. Keep each answer under 60 words. Where nothing fits, leave answers empty and say in open why it is missing, disputed or inapplicable. Never invent a premise to complete a level.`;
const newIds = (id: string) => `Put a statement missing from the list in new_statements, with an unused ID starting "${id}.", such as ${id}.R1.`;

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
  const quoted = (levels: ArgumentReading["levels"]) => levels.map(l => ({ ...l, answers: l.answers.map(a => checked(text, a)) }));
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
      const id = argument.id;
      const part = (paper.partial = paper.partial?.argument === id ? paper.partial : { argument: id });
      const label = (what: string) => `Argument ${i + 1}/${map.arguments.length} · ${what} · ${argument.title}`;
      const task = (what: string) =>
        `${packet}\n\nWHAT WAS UNDERSTOOD\n${JSON.stringify(paper.discovery!.answers)}\n\nALL ARGUMENTS\n${JSON.stringify(map.arguments)}\n\nSTATEMENTS\n${JSON.stringify(map.statements)}\n\nTASK — EXAMINE ONLY ${id}\n${what}`;
      const rules = frameworkRules();

      if (!part.definitions) {
        const { new_statements, uses, levels, axiom_tests, definitions } = await callModel({
          ...base,
          id: `paper:${id}:ground`,
          stage: "ARGUMENT",
          label: label("levels 1–5"),
          schema: groundSchema,
          rules,
          prompt: task(`${levelTask(1, 5)}
FINDING THE AXIOM. For each statement that might be this argument's axiom, answer: ${SPINE.levels[1].pilot_probes.join(" ")} Then remove it and look for another route to the conclusion. It is required only if the conclusion fails without it. A definition, a repeated phrase or something the paper argues for elsewhere is not an axiom by itself. If you cannot tell, the result is open.
DEFINITIONS. List each term the argument turns on, one entry per term. Say whether it keeps one sense, shifts between senses, or is never defined. Do not decide which sense is right.
List in uses every statement this argument uses and the role it plays here, by ID. Use A0 only if this argument itself relies on it.
${newIds(id)}`),
          maxTokens: 16000,
        });
        record(new_statements, uses);
        Object.assign(part, { axiom_tests, definitions: definitions.map(d => checked(text, d)), levels: quoted(levels) });
        await save();
      }

      if (!part.kill_conditions) {
        const { new_statements, uses, levels, weakest_step, evidence, kill_conditions } = await callModel({
          ...base,
          id: `paper:${id}:work`,
          stage: "ARGUMENT",
          label: label("levels 6–11"),
          schema: workSchema,
          rules,
          prompt: task(`LEVELS 1 TO 5, ALREADY ANSWERED\n${JSON.stringify(part)}\n
${levelTask(6, 11)}
Levels 9, 10 and 11 are parallel examinations that meet again at level 12.
WEAKEST STEP. Name the one step most likely to fail, and what falls with it. If the paper gives no chain of steps, leave step empty.
EVIDENCE. One entry for each statement that needs support: what is offered, what it does support and what it does not. Use none_offered when the paper offers nothing.
KILL CONDITIONS. For ${argument.target}, for each statement it needs and for each axiom, write one concrete result that could actually happen and would show it wrong, and the boundary inside which it is claimed. An axiom may have no such result: leave that empty and give its boundary. Never invent one to fill the field.
List in uses only further uses not yet recorded. A challenge names in against the exact statement or step it attacks.
${newIds(id)}`),
          maxTokens: 20000,
        });
        record(new_statements, uses);
        Object.assign(part, { weakest_step, evidence, kill_conditions, levels: [...part.levels!, ...quoted(levels)] });
        await save();
      }

      if (!part.attacks) {
        const second = adversary();
        const { attacks } = await callModel({
          ...base,
          id: `paper:${id}:adversary`,
          stage: "ARGUMENT",
          label: label("the case against it"),
          schema: adversarySchema,
          rules: rules + "\nIn this pass you argue against the paper. Attack from inside the framework or by showing that a stated premise fails.",
          prompt: task(`RECORDED SO FAR\n${JSON.stringify(part)}\n
Make the strongest honest case against this argument: one to four objections, the strongest first. State each as its best defender would, and name the exact statement and step it hits. An objection its own defenders would not accept does not count.
Then say whether it landed, missed or is undecided, give the best reply the paper has, and say what falls if it lands. A failed attack is not a proof. Do not give an overall verdict.`),
          maxTokens: 10000,
          model: second,
        });
        Object.assign(part, { attacks, adversary: { model: second?.modelId ?? paper.model, same_reader: !second } });
        await save();
      }

      const { verdicts, levels } = await callModel({
        ...base,
        id: `paper:${id}:closing`,
        stage: "ARGUMENT",
        label: label("levels 12–13"),
        schema: closingSchema,
        rules,
        prompt: task(`RECORDED SO FAR\n${JSON.stringify(part)}\n
${levelTask(12, 13)}
VERDICTS. Judge ${argument.target} and each statement this argument needs, one by one: held, broke, overstated or undecided. Weigh every objection above, and do not count a failed objection as proof. For overstated, give the strongest wording the paper does support. Give no score and no average.`),
        maxTokens: 12000,
      });
      paper.readings.push({ ...(part as ArgumentReading), verdicts, levels: [...part.levels!, ...quoted(levels)] });
      delete paper.partial;
      await save();

      // A listed statement handed back is the same record, not a second one. Its first wording stays,
      // and a different wording is kept as a note for a person to check.
      function record(found: Statement[], uses: ArgumentReading["uses"]) {
        const known = new Map(map.statements.map(s => [s.id, s.text.trim()]));
        const receipt = paper.calls.at(-1)!;
        const added = found
          .filter(s => {
            const first = known.get(s.id);
            if (first === undefined) return Boolean(known.set(s.id, s.text.trim()));
            if (first !== s.text.trim())
              (receipt.adjusted ??= []).push(`${s.id}: the AI worded this again as “${s.text.trim().slice(0, 200)}”. The first wording is kept`);
            return false;
          })
          .map(s => checked(text, s));
        map.statements.push(...added);
        part.new_statements = [...(part.new_statements ?? []), ...added];
        const key = (u: ArgumentReading["uses"][number]) => [u.statement, u.role, u.against].join("|");
        part.uses = [...new Map([...(part.uses ?? []), ...uses].map(u => [key(u), u])).values()];
      }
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
