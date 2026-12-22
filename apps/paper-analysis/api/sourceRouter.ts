import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { fetchWebSource, parsePdfBuffer } from "./services/source-text";

function asBadRequest(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

export const sourceRouter = createRouter({
  fetchUrl: publicQuery
    .input(z.object({ url: z.string().trim().url().max(2000) }))
    .mutation(async ({ input }) => {
      try {
        return await fetchWebSource(input.url);
      } catch (error) {
        asBadRequest(error);
      }
    }),

  parsePdf: publicQuery
    .input(z.object({
      name: z.string().trim().min(1).max(255),
      base64: z.string().max(17_000_000),
    }))
    .mutation(async ({ input }) => {
      try {
        const encoded = input.base64.replace(/^data:application\/pdf;base64,/, "");
        const data = Buffer.from(encoded, "base64");
        if (!data.length || data.length > 12 * 1024 * 1024) {
          throw new Error("Choose a non-empty PDF no larger than 12 MB.");
        }
        if (!data.subarray(0, 5).toString("ascii").startsWith("%PDF-")) {
          throw new Error("The selected file does not appear to be a valid PDF.");
        }
        return await parsePdfBuffer(data, input.name.replace(/\.pdf$/i, ""), `Uploaded PDF · ${input.name}`);
      } catch (error) {
        asBadRequest(error);
      }
    }),
});
