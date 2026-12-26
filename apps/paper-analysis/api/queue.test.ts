import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import { looseEnds, argumentReadingSchema, type PaperReading } from "../contracts/paper";
import { repairLabels } from "./ai/repair";
import { paperStages } from "./paper-fixture";
import { appRouter } from "./router";
import { claimNextRun, createAnalysisRun, findAnalysisRun, updateAnalysisRun } from "./queries/analysis";

vi.stubEnv("ORBITS_DB", ":memory:");
vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
const api = appRouter.createCaller({} as never).analysis;
const add = (id: string, status = "QUEUED") =>
  createAnalysisRun({ id, title: id, sourceKind: "paper", sourceLocator: "Local", sourceContentHash: "sha256:" + createHash("sha256").update("Text.").digest("hex"), sourceCharCount: 5, sourceText: "Text.", status, currentStage: "Waiting" });
const status = async (id: string) => (await findAnalysisRun(id))?.status;

test("an unknown label is recorded as unclear with the AI's own word, and other faults still fail", () => {
  const reading = structuredClone(paperStages[2]) as { uses: { role: string }[]; levels: unknown[] };
  reading.uses[1].role = "assumption";
  reading.uses[2].role = "Challenge";
  const notes: string[] = [];
  const fixed = argumentReadingSchema.parse(JSON.parse(repairLabels(argumentReadingSchema, "```json\n" + JSON.stringify(reading) + "\n```", notes)!));
  expect(fixed.uses.map(u => u.role)).toEqual(["axiom", "unclear", "challenge", "conclusion"]);
  expect(notes).toHaveLength(1);
  expect(notes[0]).toContain("“assumption”");
  expect(looseEnds({ readings: [], model: "", calls: [{ id: "r:paper:ARG1", adjusted: notes }] } as unknown as PaperReading)[0]).toContain("“assumption”");
  reading.levels.pop();
  expect(repairLabels(argumentReadingSchema, JSON.stringify(reading), [])).toBeNull();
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
