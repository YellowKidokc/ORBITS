import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

// These pages are copies, so the studio can be deployed from its own folder.
test.each([
  ["../record-foundation/index.html", "public/words/index.html"],
  ["../guided/spine.json", "contracts/spine.json"],
  ["../guided/index.html", "public/guide/index.html"],
])("%s matches the studio's copy", (original, copy) => {
  if (existsSync(original))
    expect(readFileSync(copy, "utf8")).toBe(readFileSync(original, "utf8"));
});
