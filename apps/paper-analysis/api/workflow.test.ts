import { expect, test, vi } from "vitest";
import { exampleReport } from "../src/data/exampleReport";
import { makeRecord, splitSections, verifyQuote } from "../contracts/record";
import { executeAnalysis } from "./ai/run-analysis";
import { createAnalysisRun, findAnalysisRun } from "./queries/analysis";
import { createHash } from "node:crypto";

test("sectioning is lossless past the old limit", () => {
  const text = "## A\r\n" + "word ".repeat(30000) + "\n## B\nEnd.";
  expect(splitSections("## A\nShort.\n## B\nShort.")).toHaveLength(2);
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
      return Response.json({
        id: "response",
        model: body.model,
        created: 1,
        object: "chat.completion",
        choices: [
          {
            index: 0,
            finish_reason: "stop",
            message: {
              role: "assistant",
              content: JSON.stringify(stages[calls++ % 4]),
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      });
    })
  );
  const text =
    "## A\n" + "Exact words. ".repeat(15) + "\n## B\nAnother section.";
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
  const run = await findAnalysisRun("demo");
  expect(run?.status, run?.error ?? "").toBe("COMPLETE");
  expect(calls).toBe(8);
  const record = run!.report!;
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
