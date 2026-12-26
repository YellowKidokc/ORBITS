import type { PaperReading } from "../contracts/paper";
import { SPINE } from "../contracts/spine";

// Three papers. The first raises an accusation, the second argues R3, the third builds on it and disputes the accusation.
type Role = PaperReading["readings"][number]["uses"][number]["role"];
const paper = (statements: [string, string, string?][], target: string, uses: [string, Role][], axiom: string): PaperReading => ({
  discovery: { answers: [] },
  map: {
    statements: statements.map(([id, text, standing = "author"]) => ({ id, text, quote: "", speaker: standing === "objection" ? "The accuser" : "Author", standing: standing as "author" })),
    arguments: [{ id: "ARG1", title: `Argues ${target}`, question: "?", direction: "not_stated", target, standing: "author" }],
    not_examined: [],
  },
  readings: [{
    argument: "ARG1", new_statements: [], uses: uses.map(([statement, role]) => ({ statement, role, against: "" })),
    axiom_tests: [{ statement: axiom, granted_without_showing: "Yes.", reader_could_deny: "Yes.", removed_what_fails: "The conclusion.", other_route: "", result: "required" }],
    levels: SPINE.levels.map(l => ({ order: l.order, answers: [{ text: `${l.label}.`, quote: "", by: "author" as const }], finding: "Conditional" as const, open: "" })),
  }],
  together: { roles: "", definition_shifts: [], contradictions: [], independent_support: "None.", survives: [], unresolved: [], assessment: "Holds conditionally." },
  model: "m", calls: [],
});
export const seriesPapers = [
  paper([["R1", "God is unjust.", "objection"], ["R2", "The question can be softened."], ["R3", "Ask before you accuse."]], "R2", [["R3", "axiom"], ["R1", "premise"], ["R2", "conclusion"]], "R3"),
  paper([["R1", "The judge suffered in Christ."], ["R2", "The judge knows the cost of suffering."]], "R2", [["R1", "axiom"], ["R2", "conclusion"]], "R1"),
  paper([["R1", "The judge knows what suffering costs."], ["R2", "The judge can be trusted."], ["R3", "One who knows the cost judges fairly."], ["R4", "God is unjust.", "objection"]], "R2", [["R1", "premise"], ["R3", "axiom"], ["R4", "challenge"], ["R2", "conclusion"]], "R3"),
];
export const seriesAnswers = [
  {
    same: [{ statements: ["P2:R2", "P3:R1"], why: "Same judge, same knowledge." }, { statements: ["P1:R1", "P3:R4"], why: "The same accusation." }, { statements: ["P1:R2", "P9:R9"], why: "Bad ID." }],
    near: [{ statements: ["P2:R1", "P3:R3"], difference: "One is about identity, one about fairness." }],
    definition_shifts: [{ term: "judge", papers: ["P1", "P3"], change: "From accused to sufferer." }],
    contradictions: [],
  },
  {
    axiom_tests: [{ statement: "P2:R1", granted_without_showing: "Yes.", reader_could_deny: "Yes.", removed_what_fails: "P2:ARG1, then P3:ARG1.", other_route: "", result: "required" }],
    candidate: { statement: "", why: "No statement carries more than two papers." },
    levels: SPINE.levels.map(l => ({ order: l.order, answers: l.order === 7 ? [] : [{ text: `${l.label} of the series.`, papers: ["P1", "P3"] }], finding: l.order === 7 ? "Not applicable" : "Conditional", open: l.order === 7 ? "No outside record is offered." : "" })),
    independent_support: "None. One author wrote all three.", survives: ["S1, given P2:R1"], unresolved: ["Whether knowing the cost makes a judge fair."],
    assessment: "Firsthand knowledge holds conditionally. Trust needs one more premise.",
  },
];
