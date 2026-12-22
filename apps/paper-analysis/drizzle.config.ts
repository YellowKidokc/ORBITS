import "dotenv/config";
import { defineConfig } from "drizzle-kit";
export default defineConfig({
  schema: "./db/schema.ts", out: "./db/sqlite", dialect: "sqlite",
  dbCredentials: {url: process.env.ORBITS_DB || "orbits.sqlite"},
});
