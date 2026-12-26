import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import { atlasPaper } from "../contracts/atlas";
import type { PaperReading } from "../contracts/paper";
import { SPINE } from "../contracts/spine";
import { paperStructure } from "../contracts/structure";
import { paperStages } from "./paper-fixture";
import { passages } from "../contracts/own";
import { createAnalysisRun, updateAnalysisRun } from "./queries/analysis";
import { listOwn } from "./queries/own";
import { ownRouter } from "./ownRouter";

vi.stubEnv("ORBITS_DB", ":memory:");
const api = ownRouter.createCaller({} as never);
const text = "The judge suffered. The judge knows. The judge knows.";
const said = (id: string, quote: string) => ({ id, text: id, quote, speaker: "", standing: "author" as const, verification: "exact" as const });
const paper = {
  map: { statements: [said("R1", "The judge suffered."), said("R2", "The judge knows.")], arguments: [], not_examined: [] },
  readings: [],
  model: "test",
  calls: [],
} as unknown as PaperReading;

test("a repeated passage is counted, never placed by guessing", () => {
  const found = passages(text, paper);
  expect(found.placed.map(p => p.id)).toEqual(["R1"]);
  expect(found.repeated).toBe(1);
});

test("marks work during a scan, survive it, keep their history and reach the Atlas", async () => {
  await createAnalysisRun({
    id: "run", title: "Paper", sourceKind: "paper", sourceLocator: "x", sourceText: text, sourceCharCount: text.length,
    sourceContentHash: "sha256:" + createHash("sha256").update(text).digest("hex"), status: "RUNNING", currentStage: "Reading",
  });
  const mark = { start: 4, end: 9, quote: "judge", kind: "Definition" as const, note: "who?" };
  await expect(api.saveMark({ runId: "run", mark: { ...mark, start: 5 } })).rejects.toThrow("do not match");
  const { id } = await api.saveMark({ runId: "run", mark });
  await api.saveMark({ runId: "run", id, mark: { ...mark, note: "Christ" } });
  await updateAnalysisRun("run", { report: { paper } });
  const page = await api.page({ runId: "run", full: true });
  expect(page.finished).toBe(false);
  expect(page.record?.source?.text).toBe(text);
  expect(page.marks).toMatchObject([{ id, note: "Christ", edits: 1 }]);
  expect((await listOwn("mark", "run"))[0].history[0].body.note).toBe("who?");
  expect(atlasPaper("run", "Paper", paper, text, page.marks).marks).toMatchObject([{ kind: "Definition", on: ["R1"] }]);
  await api.removeMark({ id });
  expect((await api.page({ runId: "run", full: false })).marks).toEqual([]);
  expect(await listOwn("mark", "run")).toHaveLength(1);
});

test("your own axioms: A0 is refused, and a code is never reused", async () => {
  const axiom = { title: "Mine", statement: "Love is prior.", not_proved: "", source: "", hub: "", level: 2, origin: "you" as const, rule: null, on: true };
  await expect(api.saveAxiom({ axiom: { ...axiom, statement: "God Is." } })).rejects.toThrow("counted once");
  const first = await api.saveAxiom({ axiom });
  await api.removeAxiom({ id: first.id });
  await api.saveAxiom({ axiom });
  expect((await api.axioms()).map(a => a.code)).toEqual(["OWN-2"]);
});

test("the 13 levels download complete, and an upload adds, changes and never doubles", async () => {
  const blank = await api.structure({});
  for (const l of SPINE.levels) expect(blank).toContain(l.question);
  const [, map, one, two] = paperStages as never[];
  const file = paperStructure("=Paper", { map, readings: [one, two], model: "", calls: [] } as unknown as PaperReading);
  expect(file.trim().split("\r\n")).toHaveLength(1 + 26);
  expect(file).toContain(`"'=Paper`);
  const axiom = { title: "Hub entry", statement: "Granted.", not_proved: "", source: "", hub: "H", level: 2, origin: "scan" as const, rule: null, on: true };
  const many = Array.from({ length: 30 }, (_, i) => ({ code: "", axiom: { ...axiom, statement: `Granted ${i}.` } }));
  expect(await api.importStructure(many)).toEqual({ added: 30, changed: 0, repeated: 0 });
  expect(await api.importStructure(many)).toEqual({ added: 0, changed: 0, repeated: 30 });
  const last = (await api.axioms()).at(-1)!;
  expect(last.statement).toBe("Granted 29.");
  expect(await api.importStructure([{ code: last.code, axiom: { ...axiom, statement: "Reworded." } }])).toEqual({ added: 0, changed: 1, repeated: 0 });
  await expect(api.importStructure([{ code: "OWN-999", axiom }])).rejects.toThrow("not in your list");
});
