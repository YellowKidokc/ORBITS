import { DISCOVERY } from "../contracts/paper";
import { SPINE } from "../contracts/spine";

// Two arguments in one paper. The second starts from what the first concludes.
const statement = (id: string, text: string, quote = "", standing = "author") => ({ id, text, quote, speaker: "Author", standing });
type Part = Record<string, unknown>;
const reading = (id: string, axiom: string, premise: string, conclusion: string): Part => ({
  argument: id,
  new_statements: id === "ARG2" ? [{ ...statement("ARG2.R1", "A premise nobody stated."), standing: "reviewer_proposed" }] : [],
  uses: [
    { statement: axiom, role: "axiom", against: "" },
    { statement: premise, role: "premise", against: "" },
    { statement: "R9", role: "challenge", against: axiom },
    { statement: conclusion, role: "conclusion", against: "" },
  ],
  axiom_tests: [{ statement: axiom, granted_without_showing: "Yes.", reader_could_deny: "Yes.", removed_what_fails: `${conclusion} fails.`, other_route: "", result: "required" }],
  levels: SPINE.levels.map(l => ({
    order: l.order,
    answers: l.label === "Alternative" ? [] : [{ text: `${l.label} of ${id}.`, quote: l.order === 1 ? "Exact words" : l.order === 4 ? "not there" : "", by: "author" }],
    finding: l.label === "Alternative" ? "Not applicable" : "Conditional",
    open: l.label === "Alternative" ? "No rival is discussed." : "",
  })),
});
// The same reading as the four answers it arrives in.
const inParts = (whole: Part): Part[] => {
  const ground = { new_statements: whole.new_statements, uses: whole.uses, axiom_tests: whole.axiom_tests };
  const levels = whole.levels as unknown[];
  const [axiom, premise, , conclusion] = (whole.uses as { statement: string }[]).map(u => u.statement);
  return [
    { ...ground, definitions: [{ term: "judge", meaning: "One who decides.", quote: "Exact words", sense: "shifts", difference: "Accused, then sufferer." }], levels: levels.slice(0, 5) },
    {
      // The same use again, and a listed statement in new words: neither makes a second record.
      new_statements: [], uses: (whole.uses as unknown[]).slice(0, 1),
      weakest_step: { step: "From suffering to knowledge.", why: "Unstated rule.", falls: conclusion },
      evidence: [{ statement: premise, kind: "none_offered", source: "", supports: "", does_not_support: "" }],
      kill_conditions: [{ statement: conclusion, would_show_wrong: "A judge who suffered and learned nothing.", boundary: "Human suffering" }, { statement: axiom, would_show_wrong: "", boundary: "Christian premises" }],
      levels: levels.slice(5, 11),
    },
    { attacks: [{ statement: axiom, objection: "Suffering does not make a judge fair.", kind: "undercut", step: "The last step.", result: "undecided", why: "The paper does not answer.", falls: conclusion }] },
    { verdicts: [{ statement: conclusion, result: "overstated", why: "Too wide.", defensible: "It holds if the premise holds.", falls: "" }], levels: levels.slice(11) },
  ];
};
export const wholeReadings = [reading("ARG1", "R1", "R1", "R2"), reading("ARG2", "ARG2.R1", "R2", "R3")];
export const paperStages = [
  { answers: DISCOVERY.map(([id]) => ({ id, answer: `Answer to ${id}.` })) },
  {
    statements: [
      statement("R1", "The judge is the one who suffered.", "Exact words"),
      statement("R2", "The judge knows the cost of suffering."),
      statement("R3", "The judge can be trusted."),
      statement("R9", "God is unjust.", "", "objection"),
    ],
    arguments: [
      { id: "ARG1", title: "The judge knows", question: "What does the judge know?", direction: "top_down", target: "R2", standing: "author" },
      { id: "ARG2", title: "The judge is trusted", question: "Why trust the judge?", direction: "not_stated", target: "R3", standing: "author" },
    ],
    not_examined: [],
  },
  ...wholeReadings.flatMap(inParts),
  { roles: "R2 closes one argument and opens another.", definition_shifts: [], contradictions: [], independent_support: "None shown.", survives: ["R2, given R1"], unresolved: ["R3"], assessment: "Firsthand knowledge holds conditionally. Trust needs more." },
];
