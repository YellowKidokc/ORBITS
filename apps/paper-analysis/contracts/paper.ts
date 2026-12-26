import { z } from "zod";
import { SPINE, spineFindingSchema } from "./spine";
import type { apiCallSchema } from "./orbits";

export const MAX_ARGUMENTS = 8;
export const NO_REASON = "A level with no answer must say why";

// Q14 asks what role an expression played, so it is asked last, once the arguments are read.
export const DISCOVERY = Object.entries(SPINE.discovery).filter(([id]) => id !== "Q14");

export const discoverySchema = z.object({
  answers: z
    .array(z.object({ id: z.string(), answer: z.string().min(1) }))
    .refine(
      list => DISCOVERY.every(([id]) => list.filter(a => a.id === id).length === 1),
      "Every discovery question needs one answer"
    ),
});

const verification = z.enum(["exact", "unresolved", "none"]).optional();
const quote = z.string().describe("Exact words copied from the paper, or an empty string.");

// One statement keeps one ID wherever it is used. Its role belongs to each argument, not to the statement.
export const statementSchema = z.object({
  id: z.string().min(1).describe("R1, R2 and so on."),
  text: z.string().min(1),
  quote,
  speaker: z.string().describe("Who says it."),
  standing: z.enum(["author", "objection", "quotation", "concession", "reviewer_proposed", "unclear"]),
  verification,
});
export const argumentSchema = z.object({
  id: z.string().min(1).describe("ARG1, ARG2 and so on."),
  title: z.string().min(1),
  question: z.string().describe("The question this argument answers."),
  direction: z.enum(["top_down", "bottom_up", "not_stated"]),
  target: z.string().describe("ID of the statement it argues for."),
  standing: z.enum(["author", "objection", "quotation", "concession", "unclear"]).describe("Whose argument it is."),
});
export const argumentMapSchema = z.object({
  statements: z.array(statementSchema),
  arguments: z.array(argumentSchema).max(MAX_ARGUMENTS),
  not_examined: z.array(z.string()).describe("Any further arguments left out of the list, one line each."),
});

export const useSchema = z.object({
  statement: z.string().describe("Statement ID."),
  role: z.enum(["foundation", "axiom", "definition", "premise", "evidence", "conclusion", "challenge", "alternative", "interpretation", "unclear"]).describe("Use unclear if none of the others fits."),
  against: z.string().describe("For a challenge, the statement ID or step it attacks. Otherwise empty."),
});
export const axiomTestSchema = z.object({
  statement: z.string().describe("Statement ID of the candidate."),
  granted_without_showing: z.string(),
  reader_could_deny: z.string(),
  removed_what_fails: z.string(),
  other_route: z.string().describe("Another justification that survives its removal, or an empty string."),
  result: z.enum(["required", "not_required", "open"]),
});
const statement = z.string().describe("Statement ID.");
const falls = z.string().describe("What else in the paper falls if this does. Empty if nothing.");
export const definitionSchema = z.object({
  term: z.string().min(1),
  meaning: z.string().describe("What the term means in this argument."),
  quote,
  sense: z.enum(["one_sense", "shifts", "undefined", "unclear"]).describe("shifts: used in two senses. undefined: needed but never defined."),
  difference: z.string().describe("For shifts, both senses and where each is used. Otherwise empty."),
  verification,
});
export const evidenceSchema = z.object({
  statement,
  kind: z.enum(["witness", "data", "scripture", "formal_check", "earlier_work", "none_offered", "unclear"]),
  source: z.string().describe("The source the paper names and its place, or empty. Never supply one the paper does not name."),
  supports: z.string().describe("What it does support."),
  does_not_support: z.string().describe("What it does not support."),
});
export const weakestSchema = z.object({ step: z.string().describe("The single weakest step, or empty if no chain is given."), why: z.string(), falls });
export const killSchema = z.object({
  statement,
  would_show_wrong: z.string().describe("One concrete result that could actually happen. Empty if none can be written."),
  boundary: z.string().describe("The scope inside which it is claimed. Empty if the paper gives none."),
});
export const attackSchema = z.object({
  statement,
  objection: z.string().min(1),
  kind: z.enum(["undermine", "undercut", "rebut", "unclear"]).describe("undermine a premise, undercut a step, or rebut the conclusion."),
  step: z.string().describe("The exact step it hits."),
  result: z.enum(["landed", "missed", "undecided"]),
  why: z.string().describe("Why it landed or missed: the best reply the paper has."),
  falls,
});
export const verdictSchema = z.object({
  statement,
  result: z.enum(["held", "broke", "overstated", "undecided"]),
  why: z.string(),
  defensible: z.string().describe("For overstated, the strongest wording the paper does support. Otherwise empty."),
  falls,
});

const levelsFrom = (first: number, last: number) =>
  z
    .array(
      z.object({
        order: z.number().int().min(1).max(13),
        answers: z.array(z.object({ text: z.string().min(1), quote, by: z.enum(["author", "reviewer"]), verification })),
        finding: z.enum([...spineFindingSchema.options, "Not applicable"]),
        open: z.string().describe("What is missing, disputed or inapplicable, and why. Empty if nothing."),
      })
    )
    .length(last - first + 1)
    .refine(levels => levels.every((level, i) => level.order === first + i), `Levels ${first} to ${last} must be in order`)
    .refine(levels => levels.every(level => level.answers.length || level.open.trim()), NO_REASON);
const recorded = {
  new_statements: z.array(statementSchema).describe("Only statements missing from the list."),
  uses: z.array(useSchema),
};

// One argument is read in four smaller calls. Each asks for less, and a failed one costs only itself.
export const groundSchema = z.object({
  ...recorded,
  axiom_tests: z.array(axiomTestSchema),
  definitions: z.array(definitionSchema),
  levels: levelsFrom(1, 5),
});
export const workSchema = z.object({
  ...recorded,
  weakest_step: weakestSchema,
  evidence: z.array(evidenceSchema),
  kill_conditions: z.array(killSchema),
  levels: levelsFrom(6, 11),
});
export const adversarySchema = z.object({ attacks: z.array(attackSchema).min(1).max(4) });
export const closingSchema = z.object({ verdicts: z.array(verdictSchema).min(1), levels: levelsFrom(12, 13) });

// A scan made before the calls were split has none of the optional records.
export const argumentReadingSchema = z.object({
  argument: z.string(),
  ...recorded,
  axiom_tests: z.array(axiomTestSchema),
  levels: levelsFrom(1, 13),
  definitions: z.array(definitionSchema).optional(),
  weakest_step: weakestSchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
  kill_conditions: z.array(killSchema).optional(),
  attacks: z.array(attackSchema).optional(),
  adversary: z.object({ model: z.string(), same_reader: z.boolean() }).optional(),
  verdicts: z.array(verdictSchema).optional(),
});
export const togetherSchema = z.object({
  roles: z.string().describe("Q14: what role did the main statements actually play?"),
  definition_shifts: z.array(z.object({ term: z.string(), arguments: z.array(z.string()), change: z.string() })),
  contradictions: z.array(z.object({ statements: z.array(z.string()), why: z.string() })),
  independent_support: z.string(),
  survives: z.array(z.string()),
  unresolved: z.array(z.string()),
  assessment: z.string().min(1),
});

export type Statement = z.infer<typeof statementSchema>;
export type ArgumentReading = z.infer<typeof argumentReadingSchema>;
export type PaperReading = {
  discovery?: z.infer<typeof discoverySchema>;
  map?: z.infer<typeof argumentMapSchema>;
  readings: ArgumentReading[];
  together?: z.infer<typeof togetherSchema>;
  // The argument being read now, with the parts already paid for.
  partial?: Partial<ArgumentReading> & { argument: string };
  model: string;
  calls: z.infer<typeof apiCallSchema>[];
};

// The locked routing table: a changed level means these are read again. It never means they are refuted.
export const RECHECK: Record<number, number[]> = {
  1: [1, 12, 13], 2: [2, 5, 6, 8, 12, 13], 3: [3, 5, 6, 8, 11, 12, 13],
  4: [4, 5, 6, 8, 9, 10, 11, 12, 13], 5: [5, 6, 8, 12, 13], 6: [6, 8, 12, 13],
  7: [7, 8, 10, 11, 12, 13], 8: [8, 12, 13], 9: [9, 12, 13], 10: [10, 12, 13],
  11: [11, 12, 13], 12: [12, 13], 13: [13],
};

export const NEEDED = new Set<string>(["foundation", "axiom", "definition", "premise", "evidence"]);

function needs(paper: PaperReading) {
  const targets = new Map(paper.map?.arguments.map(a => [a.id, a.target]));
  return paper.readings.map(r => ({
    id: r.argument,
    target: targets.get(r.argument) ?? "",
    needs: new Set(r.uses.filter(u => NEEDED.has(u.role)).map(u => u.statement)),
    spare: new Set(r.axiom_tests.filter(t => t.result === "not_required").map(t => t.statement)),
  }));
}

// Setting a statement aside reopens each argument that needs it, then each argument built on those conclusions.
export function reopens(paper: PaperReading, statement: string) {
  const all = needs(paper);
  const open = new Set<string>();
  const queue = [statement];
  const seen = new Set(queue);
  while (queue.length) {
    const gone = queue.pop()!;
    for (const a of all) {
      if (!a.needs.has(gone) || a.spare.has(gone) || open.has(a.id)) continue;
      open.add(a.id);
      if (a.target && !seen.has(a.target)) {
        seen.add(a.target);
        queue.push(a.target);
      }
    }
  }
  return all.filter(a => open.has(a.id)).map(a => a.id);
}

// Conclusions that end up, through any number of arguments, supporting themselves.
export function circles(paper: PaperReading) {
  const all = needs(paper);
  return [...new Set(all.map(a => a.target))].filter(target => {
    const queue = all.filter(a => a.target === target).flatMap(a => [...a.needs]);
    const seen = new Set<string>();
    while (queue.length) {
      const next = queue.pop()!;
      if (next === target) return true;
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(...all.filter(a => a.target === next).flatMap(a => [...a.needs]));
    }
    return false;
  });
}

export function sharedStatements(paper: PaperReading) {
  return (paper.map?.statements ?? [])
    .map(s => ({
      statement: s,
      uses: paper.readings.flatMap(r =>
        [...new Set(r.uses.filter(u => u.statement === s.id).map(u => u.role))].map(role => ({ argument: r.argument, role }))
      ),
    }))
    .filter(row => new Set(row.uses.map(u => u.argument)).size > 1);
}

// Warnings worked out from the records. The AI is not asked to grade itself.
export function warnings(paper: PaperReading, reading: ArgumentReading) {
  const { definitions, evidence, kill_conditions: kills, adversary, verdicts, weakest_step } = reading;
  if (!kills) return [];
  const target = paper.map?.arguments.find(a => a.id === reading.argument)?.target ?? "";
  const roots = new Set(reading.uses.filter(u => u.role === "axiom" || u.role === "foundation").map(u => u.statement));
  const kill = kills.find(k => k.statement === target);
  return [
    ...(definitions ?? []).filter(d => d.sense === "shifts").map(d => `“${d.term}” is used in more than one sense`),
    ...(definitions ?? []).filter(d => d.sense === "undefined").map(d => `“${d.term}” is needed but never defined`),
    ...(weakest_step && !weakest_step.step.trim() ? ["No chain of steps to the conclusion was found"] : []),
    ...(evidence ?? []).filter(e => e.kind === "none_offered").map(e => `${e.statement} has no evidence offered`),
    ...(kill?.would_show_wrong.trim() ? [] : [`Nothing is recorded that would prove ${target || "the conclusion"} wrong`]),
    ...kills.filter(k => k.statement !== target && !k.would_show_wrong.trim() && !roots.has(k.statement)).map(k => `Nothing is recorded that would prove ${k.statement} wrong`),
    ...kills.filter(k => !k.boundary.trim()).map(k => `${k.statement} is claimed without saying where it stops`),
    ...(verdicts && !verdicts.some(v => v.statement === target) ? [`No verdict was given on ${target || "the conclusion"}`] : []),
    ...(adversary?.same_reader ? ["The attack was argued by the same AI that did the reading, so it is not independent"] : []),
  ];
}

// Names in the reading that point at nothing. They are shown, never silently dropped.
export function looseEnds(paper: PaperReading) {
  const known = new Set(paper.map?.statements.map(s => s.id));
  const text = (s: string) => s.trim();
  return [
    ...paper.calls.flatMap(c => (c.adjusted ?? []).map(a => `${c.id.split("paper:").at(-1)}: ${a}`)),
    ...(paper.map?.arguments ?? []).filter(a => !known.has(a.target)).map(a => `${a.id} argues for unknown ${a.target}`),
    ...paper.readings.flatMap(r => [
      ...r.uses.filter(u => !known.has(u.statement) && u.statement !== "A0").map(u => `${r.argument} uses unknown ${u.statement}`),
      ...r.axiom_tests.filter(t => !known.has(t.statement)).map(t => `${r.argument} tests unknown ${t.statement}`),
      ...[...(r.evidence ?? []), ...(r.kill_conditions ?? []), ...(r.attacks ?? []), ...(r.verdicts ?? [])]
        .filter(x => !known.has(x.statement) && x.statement !== "A0")
        .map(x => `${r.argument} judges unknown ${x.statement}`),
    ]),
    ...(paper.map?.statements ?? [])
      .filter(s => s.id === "A0" || /^["“]?god (is|exists)["”.\s]*$/i.test(text(s.text)))
      .map(s => `${s.id} repeats A0, which is counted once`),
  ];
}
