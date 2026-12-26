import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/sqlite-proxy";

// D1 rows hold at most 2 MB. Long text is stored compressed so a finished report fits.
const MARK = "gz1:";
const LONG = 200_000;

async function pack(value: unknown) {
  if (typeof value !== "string" || value.length < LONG) return value;
  const stream = new Blob([value]).stream().pipeThrough(new CompressionStream("gzip"));
  return MARK + Buffer.from(await new Response(stream).arrayBuffer()).toString("base64");
}
async function unpack(value: unknown) {
  if (typeof value !== "string" || !value.startsWith(MARK)) return value;
  const stream = new Blob([Buffer.from(value.slice(MARK.length), "base64")])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function connect() {
  const db = (env as unknown as { DB: D1Database }).DB;
  return drizzle(async (sql, params, method) => {
    const statement = db.prepare(sql).bind(...(await Promise.all(params.map(pack))));
    if (method === "run") {
      await statement.run();
      return { rows: [] };
    }
    const found = await statement.raw<unknown[]>();
    const rows = await Promise.all(found.map(row => Promise.all(row.map(unpack))));
    return { rows: method === "get" ? rows[0] : rows };
  });
}
let instance: ReturnType<typeof connect> | undefined;
export function getDb() {
  return (instance ??= connect());
}
