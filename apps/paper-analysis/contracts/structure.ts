import type { PaperReading } from "./paper";
import { SPINE } from "./spine";
import type { OwnAxiom } from "./own";

// The 13 levels as a spreadsheet. The Operator Lab reads the same columns back.
export const COLUMNS = ["ID", "Hub", "Level", "Level name", "Question", "Name", "Statement", "Does not prove", "Whose", "Source", "Simulation", "Allow this action", "Only when", "Test", "Value", "Rule status"] as const;
type Row = Partial<Record<(typeof COLUMNS)[number], string | number>>;

// A cell that starts like a formula gets a leading apostrophe, so a spreadsheet never runs text from a paper.
const cell = (value: string | number = "") => {
  const text = String(value);
  return `"${(/^[=+\-@\t]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`;
};
const csv = (rows: Row[]) =>
  "\uFEFF" + [COLUMNS.map(c => cell(c)), ...rows.map(r => COLUMNS.map(c => cell(r[c])))].map(r => r.join(",")).join("\r\n") + "\r\n";
const level = (order: number): Row => {
  const l = SPINE.levels[order - 1];
  return { Level: order, "Level name": l.label, Question: l.question };
};

export const blankStructure = () => csv(SPINE.levels.map(l => level(l.order)));

// One hub per argument. Every level appears, and an empty level stays visibly empty.
export function paperStructure(title: string, paper: PaperReading) {
  const name = new Map(paper.map?.statements.map(s => [s.id, s.text]));
  return csv(
    paper.readings.flatMap(r => {
      const argument = paper.map?.arguments.find(a => a.id === r.argument);
      const Hub = `${title.slice(0, 90)} · ${r.argument}${argument ? " " + argument.title.slice(0, 80) : ""}`;
      return r.levels.flatMap(l => {
        const tested = l.order === 2 ? r.axiom_tests.filter(t => t.result === "required" && name.has(t.statement)) : [];
        const found: Row[] = tested.length
          ? tested.map(t => ({ Statement: name.get(t.statement), Source: `${t.statement}. Remove it: ${t.removed_what_fails}`.slice(0, 500) }))
          : l.answers.map(a => ({ Statement: a.text, Source: a.quote && a.verification === "exact" ? `Paper: ${a.quote}`.slice(0, 500) : a.by === "reviewer" ? "Not stated by the paper" : "" }));
        return (found.length ? found : [{}]).map(f => ({ Hub, ...level(l.order), ...f, ...(f.Statement ? { Whose: "AI proposal" } : {}) }));
      });
    })
  );
}

export function ownStructure(list: OwnAxiom[], simulations: Record<string, string> = {}) {
  return csv(
    [...list]
      .sort((a, b) => a.hub.localeCompare(b.hub) || a.level - b.level)
      .map(a => ({
        ID: a.code, Hub: a.hub, ...level(a.level), Name: a.title, Statement: a.statement, "Does not prove": a.not_proved, Whose: a.origin === "scan" ? "AI proposal" : "Yours", Source: a.source,
        ...(a.rule ? { Simulation: simulations[a.rule.field] ?? a.rule.field, "Allow this action": a.rule.operator, "Only when": a.rule.dimension, Test: a.rule.test, Value: a.rule.value, "Rule status": a.rule.suggested ? `AI suggestion: ${a.rule.suggested}` : "Approved" } : {}),
      }))
  );
}
