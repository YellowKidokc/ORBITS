import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

// These pages are copies, so the studio can be deployed from its own folder.
test.each([
  ["../record-foundation/index.html", "public/words/index.html"],
  ["../guided/index.html", "public/guide/index.html"],
])("%s matches the studio's copy", (original, copy) => {
  if (existsSync(original))
    expect(readFileSync(copy, "utf8")).toBe(readFileSync(original, "utf8"));
});

test("the studio asks the locked 13 questions in the locked order", () => {
  const locked = JSON.parse(readFileSync("contracts/spine.json", "utf8"));
  expect(locked.levels.map((l: { label: string }) => l.label)).toEqual([
    "Foundation", "Axiom", "Definition", "Proposition", "Dependency", "Derivation", "Evidence",
    "Support", "Challenge", "Alternative", "Interpretation", "ORBITS check", "Assessment",
  ]);
  if (!existsSync("../guided/spine.json")) return;
  const guided = JSON.parse(readFileSync("../guided/spine.json", "utf8"));
  const bare = (l: { order: number; label: string; question: string }) => [l.order, l.label, l.question];
  expect(locked.levels.map(bare)).toEqual(guided.levels.map(bare));
});
