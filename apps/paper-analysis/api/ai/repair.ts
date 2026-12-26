import type { z } from "zod";
import { NO_REASON } from "@contracts/paper";

// Options that claim nothing, so an unknown label is never turned into a judgment.
const NEUTRAL = ["unclear", "open", "undecided", "not_stated", "Unresolved", "UNKNOWN", "Unknown", "other", "reviewer"];
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
type Fields = Record<PropertyKey, unknown>;

// A formula such as \chi is not legal JSON until its backslash is doubled, and a line break inside
// a string must be written as \n. Words around the object are dropped.
function parse(text: string): unknown {
  const body = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  const legal = body.replace(/"(?:[^"\\]|\\[\s\S])*"/g, s =>
    s
      .replace(/\\(?:(["\\/bfnrt]|u[0-9a-fA-F]{4})|)/g, (all, ok) => (ok ? all : "\\\\"))
      .replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")
  );
  for (const attempt of [body, legal])
    try {
      return JSON.parse(attempt);
    } catch {
      // Try the next form.
    }
  return undefined;
}

// One slip must not throw away a paid answer. A label in another spelling is matched; any other
// becomes the neutral option. A field left out stays blank. Each change is kept in notes.
// Nothing here writes a judgment, and every other fault still fails.
export function repairAnswer(schema: z.ZodType, text: string, notes: string[]): string | null {
  const value = parse(text);
  if (value === undefined) return null;
  // Some rules are only checked once every field has the right type, so look again after each pass.
  for (let pass = 0; pass < 4; pass++) {
    const issues = schema.safeParse(value).error?.issues ?? [];
    if (!issues.length) return JSON.stringify(value);
    for (const issue of issues) {
      const key = issue.path.at(-1);
      if (key === undefined) return null;
      let parent = value as Fields;
      for (const step of issue.path.slice(0, -1)) parent = parent[step] as Fields;
      const said = parent[key];
      const about = ["statement", "id", "argument", "order"].map(k => parent[k]).find(v => typeof v === "string" || typeof v === "number");
      const where = `${about ? about + ", " : ""}${issue.path.join(".")}`;
      if (issue.code === "invalid_value" && typeof said === "string") {
        const options = issue.values.filter(v => typeof v === "string");
        const same = options.find(o => plain(o) === plain(said));
        const next = same ?? NEUTRAL.find(n => options.includes(n));
        if (!next) return null;
        parent[key] = next;
        if (!same) notes.push(`${where}: the AI wrote “${said.slice(0, 80)}”, which is not an option, so it is recorded as ${next}`);
      } else if (issue.code === "invalid_type" && said == null && (issue.expected === "string" || issue.expected === "array")) {
        parent[key] = issue.expected === "string" ? "" : [];
        notes.push(`${where}: the AI left this out, so it is blank`);
      } else if (issue.code === "invalid_type" && issue.expected === "number" && typeof said === "string" && said.trim() && Number.isFinite(Number(said))) {
        parent[key] = Number(said);
      } else if (issue.code === "custom" && issue.message === NO_REASON && Array.isArray(said)) {
        for (const level of said as { order: number; answers: unknown[]; open: string }[])
          if (!level.answers.length && !level.open.trim()) {
            level.open = "The AI gave no answer here and did not say why.";
            notes.push(`Level ${level.order}: the AI gave no answer and no reason`);
          }
      } else return null;
    }
  }
  return null;
}
