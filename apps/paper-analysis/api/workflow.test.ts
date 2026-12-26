import { expect, test, vi } from "vitest";
import { exampleReport } from "../src/data/exampleReport";
import { makeRecord, splitSections, verifyQuote } from "../contracts/record";
import { executeAnalysis } from "./ai/run-analysis";
import { createAnalysisRun, findAnalysisRun, requeueFailedRun } from "./queries/analysis";
import { atlasPaper } from "../contracts/atlas";
import { circles, looseEnds, reopens, sharedStatements } from "../contracts/paper";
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
  const broken = [3, 3, 10, 10];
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
      if (calls >= 5) expect(system).toContain("R1: The judge is the one who suffered.");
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
              content: cutOff ? '{"answers":' : JSON.stringify(calls < 5 ? paperStages[calls++] : stages[(calls++ - 5) % 4]),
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
  // The first argument is kept, and only the second is asked for again.
  expect(stopped?.report?.paper?.readings.map(r => r.argument)).toEqual(["ARG1"]);
  expect(await requeueFailedRun("demo")).toBe(true);
  expect(await requeueFailedRun("demo")).toBe(false);
  await executeAnalysis("demo");
  stopped = await findAnalysisRun("demo");
  expect(stopped?.status).toBe("FAILED");
  expect(stopped?.sections).toHaveLength(1);
  // Continuing keeps the paper reading and section 1, and repeats only section 2.
  expect(await requeueFailedRun("demo")).toBe(true);
  calls = 9;
  await executeAnalysis("demo");
  const run = await findAnalysisRun("demo");
  expect(run?.status, run?.error ?? "").toBe("COMPLETE");
  expect(calls).toBe(13);
  const record = run!.report as Awaited<ReturnType<typeof makeRecord>>;
  const paper = record.paper!;
  expect(paper.calls.map(c => c.status)).toEqual(["COMPLETE", "COMPLETE", "COMPLETE", "FAILED", "FAILED", "COMPLETE", "COMPLETE"]);
  expect(paper.map!.statements.map(s => s.verification)).toEqual(["exact", "none", "none", "none", "none"]);
  expect(paper.readings[0].levels[0].answers[0].verification).toBe("exact");
  expect(paper.readings[0].levels[3].answers[0].verification).toBe("unresolved");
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
