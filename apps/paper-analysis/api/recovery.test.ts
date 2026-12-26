import { expect, test, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findAnalysisRun } from "./queries/analysis";

test("a run left open by a stopped server is reported as failed", async () => {
  const folder = mkdtempSync(join(tmpdir(), "orbits-"));
  const file = join(folder, "runs.sqlite");
  const db = new DatabaseSync(file);
  db.exec(readFileSync("db/sqlite/0000_initial.sql", "utf8"));
  db.exec("PRAGMA user_version=1");
  const names = (
    db.prepare("PRAGMA table_info(analysis_runs)").all() as {
      name: string;
      type: string;
      notnull: number;
      dflt_value: unknown;
    }[]
  ).filter(c => c.name === "id" || (c.notnull && c.dflt_value === null));
  for (const status of ["RUNNING", "QUEUED", "COMPLETE"]) {
    const values = names.map(c =>
      c.name === "id" ? "run-" + status : c.name === "status" ? status : 1
    );
    db.prepare(
      `INSERT INTO analysis_runs(${names.map(c => c.name)}) VALUES(${names.map(() => "?")})`
    ).run(...values);
  }
  db.close();
  vi.stubEnv("ORBITS_DB", file);
  expect((await findAnalysisRun("run-RUNNING"))?.status).toBe("FAILED");
  expect((await findAnalysisRun("run-QUEUED"))?.error).toContain("stopped");
  expect((await findAnalysisRun("run-COMPLETE"))?.status).toBe("COMPLETE");
  rmSync(folder, { recursive: true, force: true });
});
