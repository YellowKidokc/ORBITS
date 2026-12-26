import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/sqlite-proxy";

function connect() {
  const db = new DatabaseSync(process.env.ORBITS_DB || "orbits.sqlite");
  db.exec("PRAGMA busy_timeout=5000");
  if (!db.prepare("PRAGMA user_version").get()?.user_version) {
    const migration = readFileSync("db/sqlite/0000_initial.sql", "utf8");
    db.exec("BEGIN IMMEDIATE;" + migration + "; PRAGMA user_version=1; COMMIT");
  }
  // Runs execute inside this process, so any still open belong to a stopped server.
  db.exec(`UPDATE analysis_runs SET status='FAILED', current_stage='Analysis interrupted',
    error='The server stopped before this run finished. Start it again.',
    completed_at=unixepoch()*1000 WHERE status IN ('QUEUED','RUNNING')`);
  return drizzle(async (sql, params, method) => {
    const stmt = db.prepare(sql);
    if (method === "run") {
      stmt.run(...params);
      return { rows: [] };
    }
    stmt.setReturnArrays(true);
    const rows = stmt.all(...params) as unknown as unknown[][];
    return { rows: method === "get" ? rows[0] : rows };
  });
}
let instance: ReturnType<typeof connect> | undefined;
export function getDb() {
  return (instance ??= connect());
}
