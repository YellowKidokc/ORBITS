import { z } from "zod";
import type { PaperReading } from "./paper";

// What a mark can be called. These are SPINE level names, plus a plain mark.
export const MARK_KINDS = ["Marked", "Foundation", "Axiom", "Definition", "Proposition", "Evidence", "Challenge", "Alternative", "Interpretation"] as const;

export const markSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  quote: z.string().min(1).max(5000),
  kind: z.enum(MARK_KINDS),
  note: z.string().trim().max(4000),
});

// A rule is data, never code. The Operator Lab turns it into a guard on one operator.
export const ruleSchema = z.object({
  field: z.string().min(1).max(120),
  operator: z.string().min(1).max(120),
  operator_label: z.string().max(200),
  dimension: z.string().min(1).max(120),
  dimension_label: z.string().max(200),
  test: z.enum(["is", "is not", "at least", "at most"]),
  value: z.union([z.number().finite(), z.string().max(200)]),
  // The AI's reason. While it is here the rule is only a suggestion and cannot be switched on.
  suggested: z.string().max(1000).optional(),
});
// What the AI is told about a simulation. It is description only, never code to run.
const short = z.string().max(200);
export const simulationSchema = z.object({
  field: z.string().min(1).max(120),
  name: short,
  note: z.string().max(2000),
  dimensions: z.array(z.object({ id: short, label: short, labels: z.record(short, short).nullable(), min: z.number(), max: z.number() })).min(1).max(40),
  operators: z.array(z.object({ id: short, label: short, does: z.string().max(1000), guards: z.array(z.string().max(500)).max(20) })).min(1).max(60),
});
export type Simulation = z.infer<typeof simulationSchema>;
export const axiomSchema = z.object({
  title: z.string().trim().min(2).max(160),
  statement: z
    .string()
    .trim()
    .min(3)
    .max(2000)
    .refine(s => !/^["“]?god (is|exists)["”.\s]*$/i.test(s), "“God Is” is already A0. It is counted once."),
  not_proved: z.string().trim().max(2000),
  source: z.string().max(500),
  hub: z.string().trim().max(240),
  level: z.number().int().min(1).max(13),
  // An AI proposal stays marked as one until you make it yours.
  origin: z.enum(["you", "scan"]),
  rule: ruleSchema.nullable(),
  on: z.boolean(),
}).refine(a => !(a.on && a.rule?.suggested), "Approve the suggested rule before switching it on.");

export const importSchema = z.array(z.object({ code: z.string().max(20), axiom: axiomSchema })).max(200);

export type Mark = z.infer<typeof markSchema> & { id: string };
export type OwnAxiom = z.infer<typeof axiomSchema> & { id: string; code: string };

// Where the scan's exact quotes sit. A passage that appears more than once is not placed by guessing.
export function passages(text: string, paper?: PaperReading | null) {
  const placed: { id: string; text: string; start: number; end: number; roles: string[] }[] = [];
  let repeated = 0;
  for (const s of paper?.map?.statements ?? []) {
    if (!s.quote || s.verification !== "exact") continue;
    const start = text.indexOf(s.quote);
    if (start < 0) continue;
    if (text.indexOf(s.quote, start + 1) >= 0) {
      repeated++;
      continue;
    }
    const roles = (paper?.readings ?? []).flatMap(r => r.uses.filter(u => u.statement === s.id).map(u => `${r.argument}: ${u.role}`));
    placed.push({ id: s.id, text: s.text, start, end: start + s.quote.length, roles: [...new Set(roles)] });
  }
  return { placed, repeated };
}
