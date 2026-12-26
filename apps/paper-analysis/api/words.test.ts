import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const original = "../record-foundation/index.html";
test.skipIf(!existsSync(original))("the word-by-word page matches Record Foundation", () => {
  expect(readFileSync("public/words/index.html", "utf8")).toBe(readFileSync(original, "utf8"));
});
