import { z } from "zod";
import { argumentReadingSchema, axiomTestSchema, circles, NEEDED, reopens, type PaperReading, type Statement } from "./paper";
import { spineFindingSchema } from "./spine";
import type { apiCallSchema } from "./orbits";

export const MAX_SERIES = 12;
export const isA0 = (text: string) => /^["“]?god (is|exists)["”.\s]*$/i.test(text.trim());

// Set by the person: which papers, in which order, and the foundation if the series declares one.
export const seriesPlanSchema = z.object({
  title: z.string().trim().min(2).max(240),
  question: z.string().trim().max(500),
  declared: z.string().trim().max(1000),
  papers: z.array(z.string().min(1).max(64)).min(2).max(MAX_SERIES).refine(p => new Set(p).size === p.length, "Each paper can be in a series once"),
});

const papers = z.array(z.string()).describe("Paper keys such as P1.");
export const seriesLinksSchema = z.object({
  same: z.array(
    z.object({
      statements: z.array(z.string()).describe("Statement IDs from different papers, such as P1:R2 and P3:R1."),
      why: z.string().min(1).describe("Why meaning, scope and qualifiers match."),
    })
  ),
  near: z.array(z.object({ statements: z.array(z.string()), difference: z.string().min(1) })).describe("Look alike but differ in scope, qualifier or meaning, so they stay separate."),
  definition_shifts: z.array(z.object({ term: z.string(), papers, change: z.string() })),
  contradictions: z.array(z.object({ statements: z.array(z.string()), why: z.string() })),
});
export const seriesReadingSchema = z.object({
  axiom_tests: z.array(axiomTestSchema),
  candidate: z.object({
    statement: z.string().describe("ID of the one statement proposed as the series axiom, or an empty string to leave it open."),
    why: z.string().min(1),
  }),
  levels: z
    .array(
      z.object({
        order: z.number().int().min(1).max(13),
        answers: z.array(z.object({ text: z.string().min(1), papers })),
        finding: z.enum([...spineFindingSchema.options, "Not applicable"]),
        open: z.string().describe("What is missing, disputed or inapplicable, and why. Empty if nothing."),
      })
    )
    .length(13)
    .refine(levels => levels.every((level, i) => level.order === i + 1), "The 13 levels must be in order")
    .refine(levels => levels.every(level => level.answers.length || level.open.trim()), "A level with no answer must say why"),
  independent_support: z.string(),
  survives: z.array(z.string()),
  unresolved: z.array(z.string()),
  assessment: z.string().min(1),
});

export type SeriesPlan = z.infer<typeof seriesPlanSchema>;
export type SeriesPaper = { key: string; id: string; title: string; hash: string };
export type SharedRecord = { id: string; members: string[]; why: string };
export type SeriesReading = {
  plan: SeriesPlan;
  papers: SeriesPaper[];
  links?: z.infer<typeof seriesLinksSchema>;
  shared: SharedRecord[];
  // Every paper's arguments in one place. A shared statement has one ID and keeps each use.
  whole?: PaperReading;
  notes: string[];
  reading?: z.infer<typeof seriesReadingSchema>;
  model: string;
  calls: z.infer<typeof apiCallSchema>[];
};

const at = (key: string, id: string) => (id === "A0" ? id : `${key}:${id}`);
export const paperOf = (id: string) => id.split(":")[0];

// Joins the papers. A match that cannot be used is noted, never silently dropped.
export function joinPapers(list: { key: string; paper: PaperReading }[], same: { statements: string[]; why: string }[]) {
  const statements = new Map<string, Statement>();
  for (const { key, paper } of list) for (const s of paper.map?.statements ?? []) statements.set(at(key, s.id), { ...s, id: at(key, s.id) });
  const notes: string[] = [];
  const shared: SharedRecord[] = [];
  const now = new Map<string, string>();
  for (const group of same) {
    const members: string[] = [];
    for (const id of new Set(group.statements)) {
      if (!statements.has(id)) notes.push(`A match named unknown ${id}`);
      else if (now.has(id)) notes.push(`${id} was matched twice, so only its first match, ${now.get(id)}, is used`);
      else if (members.some(m => paperOf(m) === paperOf(id))) notes.push(`${id} and ${members.find(m => paperOf(m) === paperOf(id))} are separate statements in one paper, so they stay separate`);
      else members.push(id);
    }
    if (members.length < 2) continue;
    const id = `S${shared.length + 1}`;
    members.forEach(m => now.set(m, id));
    shared.push({ id, members, why: group.why });
  }
  const to = (key: string, id: string) => now.get(at(key, id)) ?? at(key, id);
  const first = new Set(shared.map(s => s.members[0]));
  const whole: PaperReading = {
    map: {
      statements: [...statements.values()].filter(s => !now.has(s.id) || first.has(s.id)).map(s => ({ ...s, id: now.get(s.id) ?? s.id })),
      arguments: list.flatMap(({ key, paper }) => (paper.map?.arguments ?? []).map(a => ({ ...a, id: at(key, a.id), target: to(key, a.target) }))),
      not_examined: [],
    },
    readings: list.flatMap(({ key, paper }) =>
      paper.readings.map((r): z.infer<typeof argumentReadingSchema> => ({
        argument: at(key, r.argument),
        new_statements: [],
        uses: r.uses.map(u => ({ ...u, statement: to(key, u.statement) })),
        axiom_tests: r.axiom_tests.map(t => ({ ...t, statement: to(key, t.statement) })),
        levels: r.levels.slice(12).map(l => ({ ...l, answers: [] })),
      }))
    ),
    model: "",
    calls: [],
  };
  return { whole, shared, notes };
}

// Worked out from the recorded links alone. The AI is not asked for any of this.
export function seriesFacts(whole: PaperReading, order: string[]) {
  const place = (id: string) => order.indexOf(paperOf(id));
  const required = new Map<string, string[]>();
  for (const r of whole.readings) for (const t of r.axiom_tests) if (t.result === "required") required.set(t.statement, [...new Set([...(required.get(t.statement) ?? []), r.argument])]);
  const spread = (list: string[]) => new Set(list.map(paperOf)).size;
  const axioms = [...required].map(([statement, needed_by]) => ({ statement, needed_by }));
  const carried = (whole.map?.statements ?? []).flatMap(s => {
    const from = (whole.map?.arguments ?? []).filter(a => a.target === s.id).map(a => a.id);
    const into = whole.readings.filter(r => r.uses.some(u => u.statement === s.id && NEEDED.has(u.role))).map(r => r.argument);
    return from.flatMap(f => {
      const later = into.filter(i => paperOf(i) !== paperOf(f));
      return later.length ? [{ statement: s.id, from: f, into: later, early: later.filter(i => place(i) < place(f)) }] : [];
    });
  });
  const disputed = (whole.map?.statements ?? []).flatMap(s => {
    const uses = whole.readings.flatMap(r => r.uses.filter(u => u.statement === s.id).map(u => ({ argument: r.argument, role: u.role })));
    const against = uses.filter(u => u.role === "challenge").map(u => u.argument);
    const held = uses.filter(u => NEEDED.has(u.role) || u.role === "conclusion").map(u => u.argument);
    return held.some(h => against.some(a => paperOf(a) !== paperOf(h))) ? [{ statement: s.id, held, against }] : [];
  });
  return {
    shared_axioms: axioms.filter(a => spread(a.needed_by) > 1),
    local_axioms: axioms.filter(a => spread(a.needed_by) === 1),
    carried,
    disputed,
    circles: circles(whole),
  };
}
export type SeriesFacts = ReturnType<typeof seriesFacts>;

export function seriesNotes(series: SeriesReading) {
  const known = new Set(series.whole?.map?.statements.map(s => s.id));
  const loose = (what: string, ids: string[]) => ids.filter(id => id && id !== "A0" && !known.has(id)).map(id => `${what} names unknown ${id}`);
  return [
    ...series.notes,
    ...series.calls.flatMap(c => c.adjusted ?? []),
    ...loose("An axiom test", series.reading?.axiom_tests.map(t => t.statement) ?? []),
    ...loose("The proposed axiom", series.reading ? [series.reading.candidate.statement] : []),
  ];
}

// The series as the Atlas draws it: IDs of saved papers, not copies of them.
export function atlasSeries(id: string, series: SeriesReading) {
  const run = new Map(series.papers.map(p => [p.key, p.id]));
  const node = (x: string) => `${run.get(paperOf(x))}/${x.slice(paperOf(x).length + 1)}`;
  const facts = seriesFacts(series.whole!, series.papers.map(p => p.key));
  const text = new Map(series.whole!.map!.statements.map(s => [s.id, s.text]));
  return {
    id,
    title: series.plan.title,
    question: series.plan.question,
    declared: series.plan.declared,
    assessment: series.reading?.assessment ?? "",
    papers: series.papers.map(p => p.id),
    shared: series.shared.map(s => ({
      id: s.id,
      text: text.get(s.id) ?? "",
      why: s.why,
      members: s.members.map(node),
      reopens: reopens(series.whole!, s.id).map(node),
      axiom: facts.shared_axioms.some(a => a.statement === s.id),
      carried: facts.carried.some(c => c.statement === s.id),
      disputed: facts.disputed.some(d => d.statement === s.id),
    })),
  };
}
