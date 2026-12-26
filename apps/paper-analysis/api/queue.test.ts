import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import { looseEnds, argumentReadingSchema, type PaperReading } from "../contracts/paper";
import { repairAnswer } from "./ai/repair";
import { readPaper } from "./ai/read-paper";
import { paperStages, wholeReadings } from "./paper-fixture";
import { appRouter } from "./router";
import { claimNextRun, createAnalysisRun, findAnalysisRun, updateAnalysisRun } from "./queries/analysis";

vi.stubEnv("ORBITS_DB", ":memory:");
vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
type Loose = Record<string, Record<string, unknown>[]> & { levels: { order: unknown; finding?: string; answers: { text: string }[] }[] };
const api = appRouter.createCaller({} as never).analysis;
const add = (id: string, status = "QUEUED") =>
  createAnalysisRun({ id, title: id, sourceKind: "paper", sourceLocator: "Local", sourceContentHash: "sha256:" + createHash("sha256").update("Text.").digest("hex"), sourceCharCount: 5, sourceText: "Text.", status, currentStage: "Waiting" });
const status = async (id: string) => (await findAnalysisRun(id))?.status;

test("an unknown label is recorded as unclear with the AI's own word, and other faults still fail", () => {
  const reading = structuredClone(wholeReadings[0]) as { uses: { role: string }[]; levels: unknown[] };
  reading.uses[1].role = "assumption";
  reading.uses[2].role = "Challenge";
  const notes: string[] = [];
  const fixed = argumentReadingSchema.parse(JSON.parse(repairAnswer(argumentReadingSchema, "```json\n" + JSON.stringify(reading) + "\n```", notes)!));
  expect(fixed.uses.map(u => u.role)).toEqual(["axiom", "unclear", "challenge", "conclusion"]);
  expect(notes).toHaveLength(1);
  expect(notes[0]).toContain("“assumption”");
  expect(looseEnds({ readings: [], model: "", calls: [{ id: "r:paper:ARG1", adjusted: notes }] } as unknown as PaperReading)[0]).toContain("“assumption”");
  reading.levels.pop();
  expect(repairAnswer(argumentReadingSchema, JSON.stringify(reading), [])).toBeNull();
});

test("one paper at a time: stopping one cuts it off, keeps it, and starts the next", async () => {
  let asked = 0;
  vi.stubGlobal("fetch", (_: unknown, init: RequestInit) => {
    asked++;
    return new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)));
  });
  await add("a");
  await api.next();
  await vi.waitFor(async () => expect(await status("a")).toBe("RUNNING"));
  await add("b");
  await add("c");
  await Promise.all([api.next(), api.next()]);
  expect(await status("b")).toBe("QUEUED");
  await api.stop({ id: "c" });
  expect((await findAnalysisRun("c"))?.error).toContain("out of the queue");
  await api.stop({ id: "a" });
  expect(await status("a")).toBe("STOPPING");
  // It cannot be continued while the old request may still be open.
  await expect(api.resume({ id: "a" })).rejects.toThrow("Only a stopped run");
  await vi.waitFor(async () => expect(await status("b")).toBe("RUNNING"), 6000);
  expect(await findAnalysisRun("a")).toMatchObject({ status: "FAILED", error: "You stopped this scan. What it finished is kept." });
  await vi.waitFor(() => expect(asked).toBe(2));
  await api.resume({ id: "a" });
  expect(await status("a")).toBe("QUEUED");
  await api.stop({ id: "a" });
  await api.stop({ id: "b" });
  await vi.waitFor(async () => expect(await status("b")).toBe("FAILED"), 6000);
  await expect(api.stop({ id: "b" })).rejects.toThrow("not running");
}, 15000);

test("a scan nothing is working on does not hold up the queue", async () => {
  await add("dead");
  expect(await claimNextRun()).toBe("dead");
  await add("after");
  expect(await claimNextRun()).toBeUndefined();
  vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ["Date"] });
  expect(await claimNextRun()).toBe("after");
  expect(await status("dead")).toBe("FAILED");
  vi.useRealTimers();
  await updateAnalysisRun("after", { status: "COMPLETE" });
});

test("harmless slips are repaired and noted, never judged", () => {
  const reading = structuredClone(wholeReadings[0]) as unknown as Loose;
  delete reading.uses[0].against;
  reading.levels[4].order = "5";
  Object.assign(reading.levels[6], { answers: null, open: "" });
  reading.levels[0].answers[0].text = "FORMULA";
  const raw = "Here it is:\n" + JSON.stringify(reading).replace("FORMULA", "\\chi = 1\nnext \\\\Phi");
  const notes: string[] = [];
  const fixed = argumentReadingSchema.parse(JSON.parse(repairAnswer(argumentReadingSchema, raw, notes)!));
  expect(fixed.levels[0].answers[0].text).toBe("\\chi = 1\nnext \\Phi");
  expect(fixed.uses[0].against).toBe("");
  expect(fixed.levels[6].open).toContain("did not say why");
  expect(notes).toHaveLength(3);
  // A missing finding is a judgment, so it is never filled in.
  delete reading.levels[0].finding;
  expect(repairAnswer(argumentReadingSchema, JSON.stringify(reading), [])).toBeNull();
});

test("an unusable answer is asked for once more, and a reused statement number does not stop the scan", async () => {
  const again = structuredClone(paperStages[6]) as unknown as Loose;
  again.new_statements.push({ ...again.new_statements[0], id: "R1", text: "Another wording." });
  const replies = [...paperStages.slice(0, 6), { argument: "ARG2" }, again, ...paperStages.slice(7)];
  const prompts: string[] = [];
  vi.stubGlobal("fetch", async (_: unknown, init: RequestInit) => {
    prompts.push(String(init.body));
    return Response.json({ id: "r", model: "deepseek-chat", created: 1, object: "chat.completion", usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(replies[prompts.length - 1]) } }] });
  });
  await add("retry", "RUNNING");
  const paper = await readPaper("retry", { title: "T", kind: "paper", locator: "", author: "", published_at: "", accessed_at: "", text: "Text.", truncated: false } as never);
  expect(prompts).toHaveLength(12);
  expect(prompts[7]).toContain("AN EARLIER ANSWER COULD NOT BE USED");
  expect(paper.calls.map(c => c.status)).toEqual([...Array(6).fill("COMPLETE"), "FAILED", ...Array(5).fill("COMPLETE")]);
  expect(paper.map!.statements.filter(s => s.id === "R1")).toHaveLength(1);
  expect(looseEnds(paper).join()).toContain("Another wording.");
  await updateAnalysisRun("retry", { status: "COMPLETE" });
});

test("a refused request is not paid for twice", async () => {
  const refused = vi.fn(async () => new Response("no", { status: 402 }));
  vi.stubGlobal("fetch", refused);
  await add("refused", "RUNNING");
  await expect(readPaper("refused", { title: "T", text: "Text." } as never)).rejects.toThrow();
  expect(refused).toHaveBeenCalledTimes(1);
});
