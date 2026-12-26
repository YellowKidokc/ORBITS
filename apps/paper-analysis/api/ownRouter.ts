import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { blankStructure, ownStructure, paperStructure } from "@contracts/structure";
import { axiomSchema, importSchema, markSchema, simulationSchema, passages, type Mark, type OwnAxiom } from "@contracts/own";
import { friendlyAiError } from "./ai/call";
import { suggestRules } from "./ai/suggest-rules";
import { findAnalysisRun } from "./queries/analysis";
import { addOwnAxioms, listOwn, removeOwn, saveOwn } from "./queries/own";
import { createRouter, publicQuery } from "./middleware";

const id = z.string().min(1).max(64);

export async function marksOf(runId: string) {
  const rows = await listOwn("mark", runId);
  return rows.filter(r => !r.removed).map(r => ({ ...(r.body as Omit<Mark, "id">), id: r.id, edits: r.history.length }));
}
async function axioms() {
  const rows = await listOwn("axiom");
  // The number counts removed axioms too, so a code is never used twice.
  return rows
    .map((r, i) => ({ ...(r.body as Omit<OwnAxiom, "id" | "code">), id: r.id, code: `OWN-${i + 1}`, edits: r.history.length, removed: r.removed }))
    .filter(a => !a.removed);
}

export const ownRouter = createRouter({
  // One paper with its scan so far and your marks. It works while the scan is still running.
  page: publicQuery.input(z.object({ runId: id, full: z.boolean() })).query(async ({ input }) => {
    const run = await findAnalysisRun(input.runId);
    if (!run) throw new TRPCError({ code: "NOT_FOUND", message: "Analysis run not found." });
    const finished = Boolean(run.report?.reports);
    const record = finished
      ? run.report
      : {
          schema: "orbits.record.v1",
          run_id: run.id,
          source: { title: run.title, text: run.sourceText },
          reference_points: { doc_id: run.id, title: run.title, sha256: run.sourceContentHash.replace("sha256:", ""), first_heading: null, last_heading: null },
          anchors: [], rows: [], cases: [], links: [], grades: [], reviews: [],
          ...(run.report?.paper ? { paper: run.report.paper } : {}),
        };
    return {
      status: run.status,
      finished,
      stage: run.currentStage,
      record: input.full ? record : null,
      passages: passages(run.sourceText, run.report?.paper),
      marks: await marksOf(run.id),
    };
  }),
  saveMark: publicQuery.input(z.object({ runId: id, id: id.optional(), mark: markSchema })).mutation(async ({ input }) => {
    const run = await findAnalysisRun(input.runId);
    const { start, end, quote } = input.mark;
    if (!run || run.sourceText.slice(start, end) !== quote)
      throw new TRPCError({ code: "BAD_REQUEST", message: "Those words do not match the paper at that place." });
    const saved = await saveOwn("mark", run.id, input.id, input.mark);
    if (!saved) throw new TRPCError({ code: "NOT_FOUND", message: "That mark is gone." });
    return { id: saved };
  }),
  removeMark: publicQuery.input(z.object({ id })).mutation(({ input }) => removeOwn("mark", input.id)),

  axioms: publicQuery.query(axioms),
  saveAxiom: publicQuery.input(z.object({ id: id.optional(), axiom: axiomSchema })).mutation(async ({ input }) => {
    const saved = await saveOwn("axiom", "", input.id, input.axiom);
    if (!saved) throw new TRPCError({ code: "NOT_FOUND", message: "That axiom is gone." });
    return { id: saved };
  }),
  // A paper's 13 levels, your own list, or the blank 13, as a file a spreadsheet opens.
  structure: publicQuery.input(z.object({ runId: id.optional(), mine: z.boolean().optional() })).query(async ({ input }) => {
    if (input.mine) return ownStructure(await axioms());
    if (!input.runId) return blankStructure();
    const run = await findAnalysisRun(input.runId);
    if (!run?.report?.paper?.readings.length)
      throw new TRPCError({ code: "BAD_REQUEST", message: "This scan has no 13-level reading. Scan the paper again to get one." });
    return paperStructure(run.title, run.report.paper);
  }),
  importStructure: publicQuery.input(importSchema).mutation(async ({ input }) => {
    const have = await axioms();
    const same = (a: { hub: string; level: number; statement: string }) => [a.hub, a.level, a.statement].join("\n");
    const seen = new Set(have.map(same));
    const fresh = [];
    let changed = 0;
    let repeated = 0;
    for (const { code, axiom } of input) {
      const old = code ? have.find(a => a.code === code) : undefined;
      if (code && !old) throw new TRPCError({ code: "BAD_REQUEST", message: `${code} is not in your list. Clear its ID to add it as new.` });
      if (old) {
        const before = axiomSchema.parse(old);
        const after = { ...axiom, on: old.on && !axiom.rule?.suggested };
        if (JSON.stringify(before) === JSON.stringify(after)) continue;
        await saveOwn("axiom", "", old.id, after);
        changed++;
      } else if (seen.has(same(axiom))) repeated++;
      else {
        seen.add(same(axiom));
        fresh.push(axiom);
      }
    }
    await addOwnAxioms(fresh);
    return { added: fresh.length, changed, repeated };
  }),
  // Suggestions are saved switched off. An entry that has a rule is never touched.
  suggestRules: publicQuery.input(z.object({ hub: z.string().max(240), simulation: simulationSchema })).mutation(async ({ input }) => {
    // Challenges and alternatives are not what the argument holds, so they never become its rules.
    const open = (list: Awaited<ReturnType<typeof axioms>>) => list.filter(a => a.hub === input.hub && !a.rule && a.level !== 9 && a.level !== 10);
    const waiting = open(await axioms());
    const entries = waiting.slice(0, 60);
    if (!entries.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Every entry here already has a rule, or is a challenge or alternative." });
    const found = await suggestRules(entries, input.simulation).catch(error => {
      throw new TRPCError({ code: "BAD_GATEWAY", message: friendlyAiError(error) });
    });
    const now = open(await axioms());
    let saved = 0;
    for (const { entry, rule } of found.rules) {
      const a = now.find(x => x.code === entry);
      if (!a) continue;
      await saveOwn("axiom", "", a.id, { ...axiomSchema.parse(a), rule, on: false });
      saved++;
    }
    return { saved, dropped: found.dropped, none: found.none, left: waiting.length - entries.length };
  }),
  switchHub: publicQuery.input(z.object({ hub: z.string().max(240), on: z.boolean() })).mutation(async ({ input }) => {
    for (const a of (await axioms()).filter(a => a.hub === input.hub && a.rule && !a.rule.suggested && a.on !== input.on))
      await saveOwn("axiom", "", a.id, { ...axiomSchema.parse(a), on: input.on });
  }),
  removeAxiom: publicQuery.input(z.object({ id })).mutation(({ input }) => removeOwn("axiom", input.id)),
});
