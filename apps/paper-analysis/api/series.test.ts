import { expect, test, vi } from "vitest";
import { reopens } from "../contracts/paper";
import { atlasSeries, joinPapers, seriesFacts, seriesNotes } from "../contracts/series";
import { appRouter } from "./router";
import { createAnalysisRun, findAnalysisRun } from "./queries/analysis";
import { seriesAnswers, seriesPapers } from "./series-fixture";

vi.stubEnv("ORBITS_DB", ":memory:");
vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
const api = appRouter.createCaller({} as never).analysis;
const keyed = seriesPapers.map((paper, i) => ({ key: `P${i + 1}`, paper }));
const same = (seriesAnswers[0] as { same: { statements: string[]; why: string }[] }).same;
const order = ["P1", "P2", "P3"];

test("a conclusion reused elsewhere keeps one ID with scoped uses, and removal crosses papers", () => {
  const { whole, shared, notes } = joinPapers(keyed, same);
  expect(shared.map(s => s.members)).toEqual([["P2:R2", "P3:R1"], ["P1:R1", "P3:R4"]]);
  expect(notes).toEqual(["A match named unknown P9:R9"]);
  expect(whole.readings.flatMap(r => r.uses.filter(u => u.statement === "S1").map(u => [r.argument, u.role]))).toEqual([["P2:ARG1", "conclusion"], ["P3:ARG1", "premise"]]);
  expect(whole.map!.statements.filter(s => s.id === "S1").map(s => s.text)).toEqual(["The judge knows the cost of suffering."]);
  // The accusation keeps its speaker and is not the author's belief.
  expect(whole.map!.statements.find(s => s.id === "S2")).toMatchObject({ standing: "objection", speaker: "The accuser" });
  expect(reopens(whole, "P2:R1")).toEqual(["P2:ARG1", "P3:ARG1"]);
  expect(reopens(joinPapers(keyed, []).whole, "P2:R1")).toEqual(["P2:ARG1"]);
  const facts = seriesFacts(whole, order);
  expect(facts.carried).toEqual([{ statement: "S1", from: "P2:ARG1", into: ["P3:ARG1"], early: [] }]);
  expect(facts.disputed.map(d => d.statement)).toEqual(["S2"]);
  expect(facts.shared_axioms).toEqual([]);
  expect(facts.local_axioms).toHaveLength(3);
  expect(facts.circles).toEqual([]);
  expect(seriesFacts(whole, ["P3", "P2", "P1"]).carried[0].early).toEqual(["P3:ARG1"]);
});

test("a circle through two papers is found, and one paper's own statements are never merged", () => {
  const looped = joinPapers(keyed, [...same, { statements: ["P3:R2", "P2:R1"], why: "x" }]);
  expect(seriesFacts(looped.whole, order).circles.sort()).toEqual(["S1", "S3"]);
  const one = joinPapers(keyed, [{ statements: ["P3:R1", "P3:R3", "P2:R2"], why: "x" }]);
  expect(one.shared[0].members).toEqual(["P3:R1", "P2:R2"]);
  expect(one.notes[0]).toContain("stay separate");
});

test("a series runs through the queue, stays open without a declared axiom, and continues without paying twice", async () => {
  for (const [i, paper] of seriesPapers.entries())
    await createAnalysisRun({ id: `r${i + 1}`, title: `Paper ${i + 1}`, sourceKind: "paper", sourceLocator: "x", sourceContentHash: `sha256:${i}`, sourceCharCount: 5, sourceText: "Text.", status: "COMPLETE", currentStage: "Ready", report: { paper } });
  const plan = { title: "The Character of God", question: "Can the judge be trusted?", declared: "", papers: ["r1", "r2", "r3"] };
  await expect(api.startSeries({ ...plan, papers: ["r1", "nope"] })).rejects.toThrow("finished 13-level");
  let calls = 0;
  let cut = true;
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (_: unknown, init: RequestInit) => {
    asked.push(String(init.body));
    const stop = calls === 1 && cut;
    if (stop) cut = false;
    const content = stop ? '{"levels":' : JSON.stringify(seriesAnswers[calls++]);
    return Response.json({ id: "x", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: stop ? "length" : "stop", message: { role: "assistant", content } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
  });
  const { id } = await api.startSeries(plan);
  await vi.waitFor(async () => expect((await findAnalysisRun(id))?.status).toBe("FAILED"));
  expect((await api.byId({ id })).series?.shared).toHaveLength(2);
  await api.resume({ id });
  await vi.waitFor(async () => expect((await findAnalysisRun(id))?.status).toBe("COMPLETE"));
  expect(asked).toHaveLength(3);
  expect(asked[2]).toContain("declares no foundation");
  const series = (await api.byId({ id })).series!;
  expect(series.reading?.candidate.statement).toBe("");
  expect(series.reading?.levels[6]).toMatchObject({ answers: [], open: "No outside record is offered." });
  expect(seriesNotes(series)).toEqual(["A match named unknown P9:R9"]);
  const [atlas] = await api.atlasSeries();
  expect(atlas).toEqual(atlasSeries(id, series));
  expect(atlas.shared[0]).toMatchObject({ members: ["r2/R2", "r3/R1"], reopens: ["r3/ARG1"], carried: true });
  vi.unstubAllGlobals();
});
