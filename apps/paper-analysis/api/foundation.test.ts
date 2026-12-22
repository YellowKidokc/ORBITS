import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";

// Run the same standalone reader embedded in the offline HTML.
const html = readFileSync("../record-foundation/index.html", "utf8");
const reader = runInNewContext(
  html.split("<script>")[1].split("</script>")[0] +
    "\nconst clone=structuredClone;\n" +
    html.slice(
      html.indexOf("  function narrowCandidates"),
      html.indexOf("  function validateDocument")
    ) +
    "\n({data:ORBITS_DATA,runFixture,resolveAnchor,compareReading});",
  { structuredClone }
);

test("known corpus and independent mutations", () => {
  for (const doc of reader.data.documents) {
    expect(reader.runFixture(doc, doc.fixtureData.kind).status, doc.title).toBe(
      "pass"
    );
  }
  const doc = reader.data.documents.find(
    (d: { fixtureData: { kind: string } }) => d.fixtureData.kind === "d1"
  );
  const result = reader.runFixture(
    { ...doc, text: "He did forgive the debt." },
    "d1"
  );
  expect(result.misses).toBe(1);
  expect(result.falsePositives).toBe(1);
  expect(reader.runFixture(null, "unseen").status).toBe("pending");
});

test("coordinate probes resolve only unique contextual shifts within seven words", () => {
  const doc = {
    locked: true,
    identity: { id: "D", version: 1 },
    text: "a b c d e f before light after\nbefore light after before light after",
  };
  const probe = {
    version: 1,
    line: 1,
    w: 1,
    word: "light",
    prev: "before",
    next: "after",
  };
  expect(reader.resolveAnchor(doc, probe).shift).toBe(7);
  expect(
    reader.resolveAnchor({ ...doc, text: "z " + doc.text }, probe).status
  ).toBe("unresolved");
  expect(reader.resolveAnchor(doc, { ...probe, line: 2 }).reason).toBe(
    "ambiguous"
  );
  expect(
    reader.resolveAnchor(doc, { ...probe, w: 8, prev: "other" }).status
  ).toBe("unresolved");
  expect(reader.resolveAnchor(doc, { ...probe, version: 2 }).status).toBe(
    "unresolved"
  );
});
