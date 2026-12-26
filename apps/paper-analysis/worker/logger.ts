import { scrubCtx, scrubValue } from "../api/lib/scrub";

const write =
  (level: "debug" | "info" | "warn" | "error") =>
  (msg: string, ctx?: Record<string, unknown>) =>
    console[level](JSON.stringify({ level, msg: scrubValue(msg), ...scrubCtx(ctx) }));
export const log = {
  debug: write("debug"),
  info: write("info"),
  warn: write("warn"),
  error: write("error"),
};
