import { z } from "zod";
import spine from "./spine.json";

export const SPINE = spine;
export const spineFindingSchema = z.enum(["Resolved", "Conditional", "Partial", "Unresolved", "Contested"]);

export const axiomSchema = z.object({
  id: z.string().min(1).describe("A1, A2 and so on. A0 is reserved."),
  statement: z.string().min(1),
  quote: z.string().describe("Exact words from the source that grant it, or an empty string if it is only implied."),
  verification: z.enum(["exact", "unresolved"]).optional(),
});
export const spineLevelSchema = z.object({
  order: z.number().int().min(1).max(13),
  answer: z.string().min(1),
  finding: spineFindingSchema,
  rests_on: z.array(z.string()).describe("IDs of the axioms and claims this answer needs."),
});
export const spineReadingSchema = z.object({
  axioms: z.array(axiomSchema),
  levels: z
    .array(spineLevelSchema)
    .length(13)
    .refine(levels => levels.every((level, i) => level.order === i + 1), "The 13 levels must be in order"),
});
export type Axiom = z.infer<typeof axiomSchema>;
export type SpineReading = z.infer<typeof spineReadingSchema>;

// The reader stands inside the framework. That grants the axioms, not the conclusions.
export function frameworkRules(axioms: Axiom[]) {
  return `
FRAMEWORK. ADOPT IT BEFORE JUDGING.
A0: "${spine.axiom_A0}." The foundation is ${spine.foundation}. A0 is granted by the reader at the start, is one commitment, and is counted once.
God, the reality, is distinct from the axiom that states "${spine.axiom_A0}".
Read top-down: ${spine.top_down}
${axioms.length ? "The paper's own axioms, also granted for this reading. Each rests on A0:\n" + axioms.map(a => `${a.id}: ${a.statement}`).join("\n") : "Find the paper's own axioms and grant them for this reading. Each rests on A0."}
Do not ask for evidence for a granted axiom. Do not lower a claim's status, confidence or action because it rests on one, or because it is theological.
Do judge what follows: whether each step is valid from the granted axioms, whether an unstated premise was added, whether the wording is stronger than the derivation permits, and whether an empirical claim has its evidence.
Granting the framework is not agreement. Say plainly where a conclusion does not follow. A conclusion that holds given the axioms is Conditional on them, never independently proven.
A0 and any rule that an axiom rests on A0 belong to the reader. Never present them as the paper's words. Never use a claim that assumes A0 as evidence for A0.
The order is fixed: ${spine.levels.map(l => `${l.order} ${l.label}`).join(", ")}.`;
}

export const spineTask = `Answer the 13 levels in order, for this section, from inside the framework.
${spine.levels.map(l => `${l.order}. ${l.label}: ${l.question}`).join("\n")}
Levels 9, 10 and 11 are parallel examinations that meet again at level 12. Level 13 states what holds given the axioms, what does not follow, and what remains open.
Answer each question in under 70 words, naming the claims and axioms by ID. Use Resolved, Conditional, Partial, Unresolved or Contested. Leave a matter Unresolved rather than manufacture an answer.
List every axiom already granted with its ID and statement unchanged, then any new axiom this section grants. Do not list A0. Do not list a conclusion the paper argues for as an axiom.`;
