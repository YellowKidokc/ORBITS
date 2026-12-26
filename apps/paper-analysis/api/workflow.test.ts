import { expect, test, vi } from "vitest";
import { exampleReport } from "../src/data/exampleReport";
import { makeRecord, splitSections, verifyQuote } from "../contracts/record";
import { executeAnalysis } from "./ai/run-analysis";
import { createAnalysisRun, findAnalysisRun, requeueFailedRun } from "./queries/analysis";
import { atlasPaper } from "../contracts/atlas";
import { circles, looseEnds, reopens, sharedStatements, warnings } from "../contracts/paper";
import { adversary } from "./ai/provider";
import { paperStages } from "./paper-fixture";
import { createHash } from "node:crypto";

test("sectioning is lossless past the old limit", () => {
  const text = "## A\r\n" + "word ".repeat(30000) + "\n## B\nEnd.";
  expect(splitSections("## A\nShort.\n## B\nShort.")).toHaveLength(1);
  // A paper with many headings is read in full sections, not one heading at a time.
  const headed = Array.from({ length: 34 }, (_, i) => `## ${i}\n${"word ".repeat(200)}\n`).join("");
  expect(splitSections(headed)).toHaveLength(3);
  expect(splitSections(headed).join("")).toBe(headed);
  const parts = splitSections(text);
  expect(parts.join("")).toBe(text);
  expect(parts.every(p => p.length <= 16000)).toBe(true);
  expect(verifyQuote("One  two", "One two")).toBe("unresolved");
  expect(verifyQuote("One  two", " ")).toBe("unresolved");
});

test("DeepSeek wire format through SQLite and full export", async () => {
  vi.stubEnv("ORBITS_DB", ":memory:");
  vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
  const {
    context,
    claims,
    answers,
    lenses,
    events,
    open_questions,
    executive,
  } = structuredClone(exampleReport);
  claims[0].bridge = "The finding needs a further premise.";
  claims[0].rival = "A different explanation fits.";
  claims[0].discriminator = "Look for a different prediction.";
  claims[0].source_support = [
    { quote: "Exact words", locator: "here", role: "Limit" },
    { quote: "invented", locator: "there" },
  ];
  const stages = [
    { suggested_title: "Test", context, claims },
    { answers, lenses, events },
    { claims, open_questions },
    { executive },
  ];
  let calls = 0;
  // Cut off twice, so the second try fails too and the scan stops.
  const broken = [7, 7, 16, 16];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init) => {
      expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
      const body = JSON.parse(init.body);
      expect(body.model).toBe("deepseek-chat");
      expect(
        body.messages.some((m: { content: string }) =>
          m.content.includes("properties")
        )
      ).toBe(true);
      const system = body.messages[0].content;
      // Discovery comes first and is never told to look for an axiom.
      expect(system.includes("FRAMEWORK. ADOPT IT")).toBe(calls > 0);
      if (calls >= 11) expect(system).toContain("R1: The judge is the one who suffered.");
      const cutOff = broken.includes(calls);
      if (cutOff) broken.splice(broken.indexOf(calls), 1);
      return Response.json({
        id: "response",
        model: body.model,
        created: 1,
        object: "chat.completion",
        choices: [
          {
            index: 0,
            finish_reason: cutOff ? "length" : "stop",
            message: {
              role: "assistant",
              content: cutOff ? '{"answers":' : JSON.stringify(calls < 11 ? paperStages[calls++] : stages[(calls++ - 11) % 4]),
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      });
    })
  );
  const text =
    "## A\n" + "Exact words. ".repeat(1220) + "\n## B\nAnother section. " + "More. ".repeat(100);
  const hash = createHash("sha256").update(text).digest("hex");
  await createAnalysisRun({
    id: "demo",
    title: "Paper",
    sourceKind: "paper",
    sourceLocator: "Local",
    sourceContentHash: "sha256:" + hash,
    sourceCharCount: text.length,
    sourceText: text,
    status: "QUEUED",
    currentStage: "Ready",
  });
  await executeAnalysis("demo");
  let stopped = await findAnalysisRun("demo");
  expect(stopped?.status).toBe("FAILED");
  expect(stopped?.error).toContain("cut off");
  // The first argument and the first part of the second are kept. Only the failed part is asked for again.
  expect(stopped?.report?.paper?.partial).toMatchObject({ argument: "ARG2", levels: { length: 5 } });
  expect(stopped?.report?.paper?.readings.map(r => r.argument)).toEqual(["ARG1"]);
  expect(await requeueFailedRun("demo")).toBe(true);
  expect(await requeueFailedRun("demo")).toBe(false);
  await executeAnalysis("demo");
  stopped = await findAnalysisRun("demo");
  expect(stopped?.status).toBe("FAILED");
  expect(stopped?.sections).toHaveLength(1);
  // Continuing keeps the paper reading and section 1, and repeats only section 2.
  expect(await requeueFailedRun("demo")).toBe(true);
  calls = 15;
  await executeAnalysis("demo");
  const run = await findAnalysisRun("demo");
  expect(run?.status, run?.error ?? "").toBe("COMPLETE");
  expect(calls).toBe(19);
  const record = run!.report as Awaited<ReturnType<typeof makeRecord>>;
  const paper = record.paper!;
  expect(paper.calls.map(c => c.status)).toEqual([...Array(7).fill("COMPLETE"), "FAILED", "FAILED", ...Array(4).fill("COMPLETE")]);
  expect(paper.map!.statements.map(s => s.verification)).toEqual(["exact", "none", "none", "none", "none"]);
  expect(paper.readings[0].levels[0].answers[0].verification).toBe("exact");
  expect(paper.readings[0].levels[3].answers[0].verification).toBe("unresolved");
  expect(paper.partial).toBeUndefined();
  expect(paper.readings.map(r => r.levels.map(l => l.order))).toEqual(Array(2).fill(Array.from({ length: 13 }, (_, i) => i + 1)));
  expect(paper.readings[0].uses).toHaveLength(4);
  expect(paper.readings[0].definitions?.[0].verification).toBe("exact");
  // An axiom with a stated boundary needs no kill condition. The rest are named.
  const flags = warnings(paper, paper.readings[0]);
  expect(flags).toEqual(["“judge” is used in more than one sense", "R1 has no evidence offered", expect.stringContaining("same AI")]);
  const bare = structuredClone(paper.readings[0]);
  bare.kill_conditions = [];
  expect(warnings(paper, bare)).toContain("Nothing is recorded that would prove R2 wrong");
  // One statement, one ID, two roles.
  expect(sharedStatements(paper).find(s => s.statement.id === "R2")?.uses).toEqual([
    { argument: "ARG1", role: "conclusion" },
    { argument: "ARG2", role: "premise" },
  ]);
  // Removing the first axiom reopens both arguments. Removing the second reopens only its own.
  expect(reopens(paper, "R1")).toEqual(["ARG1", "ARG2"]);
  expect(reopens(paper, "ARG2.R1")).toEqual(["ARG2"]);
  expect(reopens(paper, "R9")).toEqual([]);
  expect(circles(paper)).toEqual([]);
  expect(looseEnds(paper)).toEqual([]);
  // The Atlas gets the same links, and nothing that was not recorded.
  const atlas = atlasPaper("demo", "Paper", paper);
  expect(atlas.links).toContainEqual({ from: "ARG1", to: "R2", role: "conclusion" });
  expect(atlas.links).toContainEqual({ from: "R2", to: "ARG2", role: "premise" });
  expect(atlas.links.some(l => l.from === "A0")).toBe(false);
  expect(atlas.statements.find(s => s.id === "R1")).toMatchObject({ axiom_of: ["ARG1"], reopens: ["ARG1", "ARG2"], exact: true });
  expect(atlasPaper("old", "Old scan", undefined).mapped).toBe(false);
  const looped = structuredClone(paper);
  looped.readings[0].uses.push({ statement: "R3", role: "premise", against: "" });
  expect(circles(looped).sort()).toEqual(["R2", "R3"]);
  expect(record).toEqual(await makeRecord(record.reports, paper));
  expect(record.cases[0]).toMatchObject({
    bridge: claims[0].bridge,
    rival: claims[0].rival,
    discriminator: claims[0].discriminator,
    standing: "Asserted",
  });
  expect(record.cases[0].support[0].role).toBe("Limit");
  expect(record.reference_points.sha256).toBe(hash);
  expect(record.cases[0].support.map(s => s.verification)).toEqual([
    "exact",
    "unresolved",
  ]);
  expect(record.cases.at(-claims.length)?.support[0].verification).toBe(
    "unresolved"
  );
  expect(
    record.cases.every(
      c => c.status === "proposed" && c.evaluation === "not_checked"
    )
  ).toBe(true);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("a second AI argues the case against only when all its settings are present", async () => {
  vi.stubEnv("ADVERSARY_KEY", "k");
  vi.stubEnv("ADVERSARY_MODEL", "other-model");
  expect(adversary()).toBeUndefined();
  vi.stubEnv("ADVERSARY_URL", "https://second.example/v1");
  vi.stubEnv("ORBITS_DB", ":memory:");
  vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
  const asked: string[] = [];
  let refuse = true;
  let calls = 0;
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    const { model } = JSON.parse(init.body);
    asked.push(new URL(String(url)).hostname);
    if (model === "other-model" && refuse) return Response.json({ error: { message: "no" } }, { status: 401 });
    return Response.json({ id: "r", model, created: 1, object: "chat.completion", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(paperStages[calls++]) } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
  }));
  const text = "Exact words.";
  await createAnalysisRun({ id: "two", title: "Paper", sourceKind: "paper", sourceLocator: "Local", sourceContentHash: "x", sourceCharCount: text.length, sourceText: text, status: "QUEUED", currentStage: "Ready" });
  await executeAnalysis("two");
  expect((await findAnalysisRun("two"))?.error).toContain("The second AI returned HTTP 401. Check ADVERSARY_KEY");
  refuse = false;
  await requeueFailedRun("two");
  await executeAnalysis("two");
  const paper = (await findAnalysisRun("two"))!.report!.paper!;
  expect(paper.readings.map(r => r.adversary)).toEqual(Array(2).fill({ model: "other-model", same_reader: false }));
  expect(asked.filter(h => h === "second.example")).toHaveLength(3);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
