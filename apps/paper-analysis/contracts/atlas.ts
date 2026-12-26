import { reopens, type PaperReading, type Statement } from "./paper";
import { passages, type Mark } from "./own";
import { SPINE } from "./spine";

type Role = PaperReading["readings"][number]["uses"][number]["role"];
export type AtlasPaper = {
  id: string;
  title: string;
  mapped: boolean;
  assessment: string;
  arguments: { id: string; label: string; question: string; standing: string; target: string; finding: string; levels: { label: string; finding: string }[] }[];
  statements: (Pick<Statement, "id" | "text" | "quote" | "speaker" | "standing"> & {
    exact: boolean;
    roles: { argument: string; role: Role }[];
    axiom_of: string[];
    reopens: string[];
  })[];
  links: { from: string; to: string; role: Role }[];
  marks: (Pick<Mark, "id" | "quote" | "kind" | "note"> & { on: string[] })[];
};

// What one scanned paper puts on the Atlas. It copies what was recorded and adds no judgment.
export function atlasPaper(id: string, title: string, paper?: PaperReading | null, text = "", own: Mark[] = []): AtlasPaper {
  const places = passages(text, paper).placed;
  // A mark joins every statement whose passage it overlaps.
  const marks = own.map(m => ({ id: m.id, quote: m.quote, kind: m.kind, note: m.note, on: places.filter(p => p.start < m.end && m.start < p.end).map(p => p.id) }));
  const map = paper?.map;
  if (!paper || !map) return { id, title, mapped: false, assessment: "", arguments: [], statements: [], links: [], marks };
  const links = new Map<string, AtlasPaper["links"][number]>();
  const known = new Set(["A0", ...map.statements.map(s => s.id)]);
  const link = (argument: string, statement: string, role: Role) => {
    if (!known.has(statement)) return;
    const out = role === "conclusion";
    const [from, to] = out ? [argument, statement] : [statement, argument];
    links.set([from, to, role].join("|"), { from, to, role });
  };
  for (const a of map.arguments) link(a.id, a.target, "conclusion");
  for (const r of paper.readings) for (const u of r.uses) link(r.argument, u.statement, u.role);
  const all = [...links.values()];
  return {
    id,
    title,
    mapped: true,
    assessment: paper.together?.assessment ?? "",
    arguments: map.arguments.map(a => {
      const levels = paper.readings.find(r => r.argument === a.id)?.levels ?? [];
      return {
        id: a.id,
        label: a.title,
        question: a.question,
        standing: a.standing,
        target: a.target,
        finding: levels[12]?.finding ?? "Not read yet",
        levels: levels.map((l, i) => ({ label: SPINE.levels[i].label, finding: l.finding })),
      };
    }),
    statements: map.statements.map(s => ({
      id: s.id,
      text: s.text,
      quote: s.quote,
      speaker: s.speaker,
      standing: s.standing,
      exact: s.verification === "exact",
      roles: all.flatMap(l => (l.from === s.id ? [{ argument: l.to, role: l.role }] : l.to === s.id ? [{ argument: l.from, role: l.role }] : [])),
      axiom_of: paper.readings.filter(r => r.axiom_tests.some(t => t.statement === s.id && t.result === "required")).map(r => r.argument),
      reopens: reopens(paper, s.id),
    })),
    links: all,
    marks,
  };
}
