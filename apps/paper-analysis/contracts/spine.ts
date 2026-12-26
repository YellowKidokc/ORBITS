import { z } from "zod";
import spine from "./spine.json";

export const SPINE = spine;
export const spineFindingSchema = z.enum(["Resolved", "Conditional", "Partial", "Unresolved", "Contested"]);

// Kept so reports from the first 13-level version stay readable.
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
export type SpineReading = z.infer<typeof spineReadingSchema>;

// The reader stands inside the framework. That grants the axioms, not the conclusions.
export function frameworkRules(granted: { id: string; statement: string }[] = []) {
  return `
FRAMEWORK. ADOPT IT BEFORE JUDGING.
${spine.foundation} is the reality. A0, "${spine.axiom_A0}", is the statement that admits it. It is one commitment, counted once, and it is the reader's context.
Count A0 as a premise only where an argument actually uses it. In a bottom-up argument toward God, leave out A0 and anything supported only by it.
${spine.top_down} ${spine.bottom_up}
${granted.length ? "The paper's own local axioms, granted for this reading:\n" + granted.map(a => `${a.id}: ${a.statement}`).join("\n") + "\n" : ""}Do not ask for outside evidence for a granted axiom. Do not lower a claim's status, confidence or action because it rests on one, or because it is theological.
Do judge what follows: whether each step is valid from what is granted, whether an unstated premise was added, whether the wording is stronger than the derivation permits, and whether an empirical claim has its evidence.
Granting the framework is not agreement. Say plainly where a conclusion does not follow. A conclusion that holds given the axioms is Conditional on them, never independently proven.
Never present A0 as the paper's words unless the paper says it. Never use a claim that assumes A0 as evidence for A0.`;
}
