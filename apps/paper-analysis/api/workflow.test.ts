import { expect, test, vi } from "vitest";
import { exampleReport } from "../src/data/exampleReport";
import { makeRecord, splitSections, verifyQuote } from "../contracts/record";
import { executeAnalysis } from "./ai/run-analysis";
import { createAnalysisRun, findAnalysisRun, requeueFailedRun } from "./queries/analysis";
import { SPINE } from "../contracts/spine";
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
    { suggested_title: "Test", context, claims, axioms: [{ id: "A1", statement: "Words can be exact.", quote: "Exact words" }] },
    { answers, lenses, events },
    { claims, open_questions },
    {
      axioms: [
        { id: "A1", statement: "Words can be exact.", quote: "changed later" },
        { id: "A2", statement: "Implied.", quote: "" },
      ],
      levels: SPINE.levels.map(level => ({
        order: level.order,
        answer: level.label,
        finding: "Conditional",
        rests_on: ["A0", "A1"],
      })),
    },
    { executive },
  ];
  let calls = 0;
  let broken = true;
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
      expect(system).toContain("A0: \"God Is.\"");
      if (calls % 5) expect(system).toContain("A1: Words can be exact.");
      const cutOff = broken && calls === 6;
      if (cutOff) broken = false;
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
              content: cutOff ? '{"answers":' : JSON.stringify(stages[calls++ % 5]),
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
  const stopped = await findAnalysisRun("demo");
  expect(stopped?.status).toBe("FAILED");
  expect(stopped?.error).toContain("cut off");
  expect(stopped?.sections).toHaveLength(1);
  // Continuing keeps section 1 and repeats only section 2.
  expect(await requeueFailedRun("demo")).toBe(true);
  expect(await requeueFailedRun("demo")).toBe(false);
  calls = 5;
  await executeAnalysis("demo");
  const run = await findAnalysisRun("demo");
  expect(run?.status, run?.error ?? "").toBe("COMPLETE");
  expect(calls).toBe(10);
  const record = run!.report!;
  // The axiom found first is kept as first quoted, and A0 is never listed as the paper's.
  expect(record.reports[1].spine?.axioms).toEqual([
    { id: "A1", statement: "Words can be exact.", quote: "Exact words", verification: "exact" },
    { id: "A2", statement: "Implied.", quote: "", verification: "unresolved" },
  ]);
  expect(record.reports[1].receipts.checks.find(c => c.id === "framework")?.status).toBe("PASS");
  expect(record).toEqual(await makeRecord(record.reports));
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
