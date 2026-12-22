import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { atomRegistry, lensCandidates } from "../contracts/atoms";
import { GRAMMAR_NEXT, GATE_NEXT } from "../contracts/orbits";
import { makeRecord } from "../contracts/record";
import { exampleReport } from "../src/data/exampleReport";

test("the web vocabulary and state transitions agree with the extracted registry", () => {
  const data = readFileSync("../../atoms/out/orbits_atoms.jsonl");
  expect(atomRegistry.sha256).toBe(
    createHash("sha256").update(data).digest("hex")
  );
  const rows = data
    .toString()
    .trim()
    .split("\n")
    .map(line => JSON.parse(line));
  for (const [prefix, graph, edge] of [
    ["STATE", GRAMMAR_NEXT, "may_be_followed_by"],
    ["GATE", GATE_NEXT, "leads_to"],
  ] as const) {
    for (const [name, targets] of Object.entries(graph)) {
      const atom = rows.find(row => row.nodeID === prefix + "." + name);
      const links = atom.edges
        .filter((e: { type: string }) => e.type === edge)
        .map((e: { target: string }) => e.target);
      expect(links.sort()).toEqual(
        targets.map(t => "tp:orbits/STATE." + t).sort()
      );
    }
  }
});

test("catalog matches preserve quotes and Unicode positions", () => {
  const hits = lensCandidates("🌍 Scripture speaks of the Cross.");
  expect(
    hits.find(h => h.atom_id === "tp:orbits/SENSE.R.revelation")
  ).toMatchObject({
    start: 2,
    end: 11,
    quote: "Scripture",
    catalog_ids: ["tp:orbits/CAT.R.V0105"],
    mode: "C",
    status: "REVIEW_REQUIRED",
  });
  expect(hits.some(h => h.quote === "Cross")).toBe(false);
  expect(lensCandidates("Field: [[WITNESSES/Example|Aquinas]]")).toEqual([]);
});

test("export keeps G links separate from lens suggestions and ignores invented quotes", async () => {
  const report = structuredClone(exampleReport);
  report.claims[0].source_support = [
    { quote: "invented revelation", locator: "unknown" },
  ];
  const record = await makeRecord([report]);
  expect(record.cases[0].support[0].atom_candidates).toEqual([]);
  expect(record.event_atoms[0].state).toBe(
    "tp:orbits/STATE." + report.events[0].state
  );
  expect(record.cases[0].lens_atoms[0]).toBe(
    "tp:orbits/LENS." + report.claims[0].lens_refs[0]
  );
  expect(record.rows.some(r => r.atom_candidates.length)).toBe(true);
});
