import "dotenv/config";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { modelId } from "./ai-client";

export function deepseek() {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey?.trim()) throw new Error("Missing DEEPSEEK_API_KEY");
  return createOpenAICompatible({
    name: "deepseek",
    baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
    apiKey,
    supportsStructuredOutputs: false,
  })(modelId);
}
