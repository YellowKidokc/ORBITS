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
export const argumentReadingSchema = z.object({
  argument: z.string(),
  new_statements: z.array(statementSchema).describe("Only statements missing from the list, numbered on from the last ID."),
  uses: z.array(useSchema),
  axiom_tests: z.array(axiomTestSchema),
  levels: z
    .array(
      z.object({
        order: z.number().int().min(1).max(13),
        answers: z.array(z.object({ text: z.string().min(1), quote, by: z.enum(["author", "reviewer"]), verification })),
        finding: z.enum([...spineFindingSchema.options, "Not applicable"]),
        open: z.string().describe("What is missing, disputed or inapplicable, and why. Empty if nothing."),
      })
    )
    .length(13)
    .refine(levels => levels.every((level, i) => level.order === i + 1), "The 13 levels must be in order")
    .refine(levels => levels.every(level => level.answers.length || level.open.trim()), NO_REASON),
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

// Names in the reading that point at nothing. They are shown, never silently dropped.
export function looseEnds(paper: PaperReading) {
  const known = new Set(paper.map?.statements.map(s => s.id));
  const text = (s: string) => s.trim();
  return [
    ...paper.calls.flatMap(c => (c.adjusted ?? []).map(a => `${c.id.split(":").at(-1)}: ${a}`)),
    ...(paper.map?.arguments ?? []).filter(a => !known.has(a.target)).map(a => `${a.id} argues for unknown ${a.target}`),
    ...paper.readings.flatMap(r => [
      ...r.uses.filter(u => !known.has(u.statement) && u.statement !== "A0").map(u => `${r.argument} uses unknown ${u.statement}`),
      ...r.axiom_tests.filter(t => !known.has(t.statement)).map(t => `${r.argument} tests unknown ${t.statement}`),
    ]),
    ...(paper.map?.statements ?? [])
      .filter(s => s.id === "A0" || /^["“]?god (is|exists)["”.\s]*$/i.test(text(s.text)))
      .map(s => `${s.id} repeats A0, which is counted once`),
  ];
}
