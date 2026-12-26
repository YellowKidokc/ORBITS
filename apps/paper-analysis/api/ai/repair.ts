import type { z } from "zod";

// Options that claim nothing, so an unknown label is never turned into a judgment.
const NEUTRAL = ["unclear", "open", "not_stated", "Unresolved", "UNKNOWN", "Unknown", "other", "reviewer"];
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

// One label outside a fixed list must not throw away a paid answer. The same label in another
// spelling is matched; any other becomes the neutral option, and the original word is kept in notes.
// Every other fault still fails.
export function repairLabels(schema: z.ZodType, text: string, notes: string[]): string | null {
  let value: unknown;
  try {
    value = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
  const issues = schema.safeParse(value).error?.issues ?? [];
  for (const issue of issues) {
    if (issue.code !== "invalid_value") return null;
    const key = issue.path.at(-1);
    let parent = value as Record<PropertyKey, unknown>;
    for (const step of issue.path.slice(0, -1)) parent = parent[step] as typeof parent;
    const said = key === undefined ? undefined : parent[key];
    if (typeof said !== "string") return null;
    const options = issue.values.filter(v => typeof v === "string");
    const same = options.find(o => plain(o) === plain(said));
    const next = same ?? NEUTRAL.find(n => options.includes(n));
    if (!next) return null;
    parent[key!] = next;
    if (!same) {
      const about = ["statement", "id", "argument"].map(k => parent[k]).find(v => typeof v === "string");
      notes.push(`${about ? about + ", " : ""}${issue.path.join(".")}: the AI wrote “${said.slice(0, 80)}”, which is not an option, so it is recorded as ${next}`);
    }
  }
  return JSON.stringify(value);
}
