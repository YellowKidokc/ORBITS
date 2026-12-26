import { z } from "zod";
import { axiomSchema, spineReadingSchema } from "./spine";

export const ORBITS_RULE_PACK_VERSION = "2026-12-26.1";
export const ORBITS_REPORT_SCHEMA = "orbits-report/1.0";
export const MAX_SOURCE_CHARS = 2_000_000;

export const lensKeySchema = z.enum(["O", "R", "B", "I", "T", "S"]);
export type LensKey = z.infer<typeof lensKeySchema>;

export const verdictSchema = z.enum(["TRUE", "FALSE", "UNKNOWN", "NOT_APPLICABLE"]);
export const claimStatusSchema = z.enum([
  "unverified",
  "corroborated",
  "contradicted",
  "disputed",
  "established",
  "legal_finding",
]);
export const claimActionSchema = z.enum(["KEEP", "FIX", "DEMOTE", "CUT"]);
export const defenseClassSchema = z.enum([
  "AXIOM",
  "ROOT",
  "DERIVATION",
  "CLOSURE",
  "RHETORIC",
  "EMPIRICAL",
  "UNCLASSIFIED",
]);

export const ORBITS_META: Array<{
  key: LensKey;
  name: string;
  question: string;
  short: string;
}> = [
  { key: "O", name: "Operator", question: "Who or what applies which operation to what?", short: "What acts, by what rule" },
  { key: "R", name: "Readout", question: "What evidence supports this claim?", short: "What is seen, and its limits" },
  { key: "B", name: "Boundary", question: "What can, may or must happen?", short: "Capacity, permission, obligation" },
  { key: "I", name: "Invariant", question: "What must stay fixed under this change?", short: "The reference that does not move" },
  { key: "T", name: "Transition", question: "What changed, including future possibilities?", short: "Trigger, delta, and options" },
  { key: "S", name: "State", question: "What holds before and after?", short: "What is carried forward" },
];

export const sourceSchema = z.object({
  title: z.string().min(1),
  kind: z.enum(["paper", "news", "essay", "web", "story", "report", "other"]),
  locator: z.string().default("Pasted text"),
  author: z.string().default("Not supplied"),
  published_at: z.string().default("Not supplied"),
  accessed_at: z.string(),
  text: z.string().min(1),
  char_count: z.number().int().nonnegative(),
  truncated: z.boolean(),
  content_hash: z.string(),
});

export const contextSchema = z.object({
  participants: z.string(),
  time_and_order: z.string(),
  domain: z.string(),
  cause_and_purpose: z.string(),
  mechanism_and_origin: z.string(),
  authority_scope: z.string(),
  subject_and_target: z.string(),
  evidence: z.string(),
});

export const sourceSupportSchema = z.object({
  quote: z.string().min(1).max(1400),
  locator: z.string().min(1),
  role: z.enum(["Direct", "Attribution", "Premise", "Limit", "Analogy", "Unknown"]).optional(),
  verification: z.enum(["exact","unresolved"]).optional(),
});

export const claimSchema = z.object({
  id: z.string().min(1),
  claim: z.string().min(1),
  status: claimStatusSchema,
  action: claimActionSchema,
  confidence: z.number().min(0).max(100),
  defense_class: defenseClassSchema,
  formal_restatement: z.string(),
  source_support: z.array(sourceSupportSchema).max(4),
  evidence_needed: z.array(z.string()).max(6),
  evidence_present: z.array(z.string()).max(6),
  evidence_gap: z.string(),
  proof: z.string(),
  counterevidence: z.array(z.string()).max(5),
  bridge: z.string().nullable().optional(),
  rival: z.string().nullable().optional(),
  discriminator: z.string().nullable().optional(),
  kill_condition: z.string(),
  required_concession: z.string(),
  lens_refs: z.array(lensKeySchema).min(1).max(6),
  dependencies: z.array(z.string()).max(8),
  review_note: z.string(),
});

export const answersSchema = z.object({
  O: z.object({ bearer: z.string(), operation: z.string(), operand: z.string(), mechanism: z.string() }),
  R: z.object({ observer: z.string(), evidence_id: z.string(), method: z.string(), time: z.string(), supports: z.string(), limits: z.string() }),
  B: z.object({ capacity: z.string(), access: z.string(), authority_scope: z.string(), consent: z.string(), duty: z.string(), deadline: z.string(), exceptions: z.string() }),
  I: z.object({ property: z.string(), reference: z.string(), scope: z.string(), allowed_transformation: z.string(), counterexample: z.string() }),
  T: z.object({ trigger: z.string(), before: z.string(), after: z.string(), delta: z.string(), future_options: z.string() }),
  S: z.object({ subject: z.string(), time: z.string(), domain: z.string(), property: z.string(), value: z.string(), unit: z.string() }),
});

export const lensSchema = z.object({
  key: lensKeySchema,
  verdict: verdictSchema,
  reason: z.string(),
  evidence_refs: z.array(z.string()).max(6),
  findings: z.array(z.string()).max(6),
  missing: z.array(z.string()).max(6),
  claim_ids: z.array(z.string()).max(10),
});

export const storyStateSchema = z.enum([
  "viable",
  "gate",
  "degradation",
  "actualization",
  "corruption",
  "confession",
  "exposure",
  "hardening",
  "terminal_approach",
  "repair",
  "restoration",
  "partial_restoration",
]);
export const gateKindSchema = z.enum(["care_or_neglect", "truth_or_lie", "repent_or_defend", "receive_or_refuse"]);

export const storyEventSchema = z.object({
  id: z.string(),
  state: storyStateSchema,
  gate: gateKindSchema.optional(),
  text: z.string().max(160),
  from: z.array(z.string()).max(6).describe("IDs of predecessor events from this events array, never state names. Use [] for an origin event."),
  O: z.string(),
  R: z.string(),
  B: z.string(),
  I: z.string(),
  T: z.string(),
  S: z.string(),
  affects: z.array(z.string()).max(8),
  external: z.boolean(),
  unsure: z.string(),
});

export const executiveSchema = z.object({
  verdict: z.string(),
  summary: z.string(),
  dominant_theme: z.string(),
  strongest_point: z.string(),
  weakest_point: z.string(),
  bottleneck_claim_id: z.string(),
  editorial_actions: z.array(z.string()).max(8),
  boundary_notes: z.array(z.string()).max(8),
});

export const metricsSchema = z.object({
  total_claims: z.number().int().nonnegative(),
  source_supported: z.number().int().nonnegative(),
  needs_work: z.number().int().nonnegative(),
  contradicted: z.number().int().nonnegative(),
  average_confidence: z.number().min(0).max(100),
  evidence_gap_count: z.number().int().nonnegative(),
});

export const apiCallSchema = z.object({
  mode: z.literal("Generate").optional(),
  id: z.string(),
  stage: z.enum(["SURVEY", "ORBITS", "ADVERSARIAL", "SPINE", "SYNTHESIS"]),
  status: z.enum(["RUNNING", "COMPLETE", "FAILED"]),
  started_at: z.string(),
  duration_ms: z.number().int().nonnegative(),
  input_tokens: z.number().int().nonnegative().optional(),
  output_tokens: z.number().int().nonnegative().optional(),
  error: z.string().optional(),
});

export const deterministicCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["PASS", "WARN", "FAIL", "INFO"]),
  detail: z.string(),
});

export const receiptsSchema = z.object({
  run_id: z.string(),
  model: z.string(),
  started_at: z.string(),
  completed_at: z.string().nullable(),
  calls: z.array(apiCallSchema),
  checks: z.array(deterministicCheckSchema),
});

export const reportSchema = z.object({
  provenance: z.object({
    default: z.literal("G/proposed"),
    extracted: z.array(z.string()),
    generated: z.array(z.string()),
    computed: z.array(z.string()),
    evaluation: z.literal("not_checked"),
  }).optional(),
  schema_version: z.literal(ORBITS_REPORT_SCHEMA),
  // Reports made before the framework was added stay readable.
  rule_pack_version: z.enum(["2026-12-16.1", ORBITS_RULE_PACK_VERSION]),
  spine: spineReadingSchema.optional(),
  review_status: z.literal("PENDING"),
  run_id: z.string(),
  interpretation_id: z.string(),
  source: sourceSchema,
  context: contextSchema,
  executive: executiveSchema,
  metrics: metricsSchema,
  answers: answersSchema,
  lenses: z.array(lensSchema).length(6),
  claims: z.array(claimSchema).max(10),
  events: z.array(storyEventSchema).max(10),
  open_questions: z.array(z.string()).max(10),
  receipts: receiptsSchema,
});

export const claimSeedSchema = z.object({
  id: z.string().min(1),
  claim: z.string().min(1),
  source_support: z.array(sourceSupportSchema).max(2),
  lens_refs: z.array(lensKeySchema).min(1).max(6),
});

export const surveyOutputSchema = z.object({
  suggested_title: z.string(),
  context: contextSchema,
  axioms: z.array(axiomSchema).describe("What the paper grants at the start. Never list A0 or a conclusion it argues for."),
  claims: z.array(claimSeedSchema).min(1).max(5),
});

export const orbitsOutputSchema = z.object({
  answers: answersSchema,
  lenses: z.array(lensSchema).length(6),
  events: z.array(storyEventSchema).max(8),
});

export const adversarialOutputSchema = z.object({
  claims: z.array(claimSchema).min(1).max(5),
  open_questions: z.array(z.string()).max(8),
});

export type OrbitsSource = z.infer<typeof sourceSchema>;
export type OrbitsClaim = z.infer<typeof claimSchema>;
export type OrbitsReport = z.infer<typeof reportSchema>;
export type OrbitsExecutive = z.infer<typeof executiveSchema>;
export type OrbitsContext = z.infer<typeof contextSchema>;
export type OrbitsAnswers = z.infer<typeof answersSchema>;
export type OrbitsLens = z.infer<typeof lensSchema>;
export type OrbitsEvent = z.infer<typeof storyEventSchema>;
export type OrbitsMetrics = z.infer<typeof metricsSchema>;
export type OrbitsReceipts = z.infer<typeof receiptsSchema>;
export type OrbitsCheck = z.infer<typeof deterministicCheckSchema>;
export type SurveyOutput = z.infer<typeof surveyOutputSchema>;
export type OrbitsOutput = z.infer<typeof orbitsOutputSchema>;
export type AdversarialOutput = z.infer<typeof adversarialOutputSchema>;

export const GRAMMAR_NEXT: Record<z.infer<typeof storyStateSchema>, Array<z.infer<typeof storyStateSchema>>> = {
  viable: ["gate", "viable"],
  gate: ["viable", "degradation", "actualization", "confession", "corruption", "repair", "hardening", "restoration", "partial_restoration"],
  degradation: ["gate", "degradation", "actualization", "corruption"],
  actualization: ["gate", "corruption", "degradation"],
  corruption: ["corruption", "exposure", "gate"],
  confession: ["gate", "repair"],
  exposure: ["gate"],
  hardening: ["hardening", "terminal_approach", "gate"],
  terminal_approach: ["repair"],
  repair: ["restoration", "partial_restoration"],
  restoration: ["viable", "gate"],
  partial_restoration: ["gate", "viable"],
};

export const GATE_NEXT: Record<z.infer<typeof gateKindSchema>, Array<z.infer<typeof storyStateSchema>>> = {
  care_or_neglect: ["viable", "degradation"],
  truth_or_lie: ["confession", "corruption"],
  repent_or_defend: ["repair", "hardening"],
  receive_or_refuse: ["restoration", "partial_restoration", "hardening"],
};

export const STORY_HEIGHT: Record<z.infer<typeof storyStateSchema>, number | null> = {
  viable: 1,
  gate: null,
  degradation: 2,
  actualization: 2.3,
  corruption: 3,
  confession: 2.05,
  exposure: 3.35,
  hardening: 3.95,
  terminal_approach: 4.2,
  repair: 2.55,
  restoration: 1.15,
  partial_restoration: 2.15,
};
