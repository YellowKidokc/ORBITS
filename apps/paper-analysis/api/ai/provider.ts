import "dotenv/config";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { modelId } from "./ai-client";

// A second AI argues against the paper when all three settings are present. Otherwise DeepSeek does both.
export function adversary() {
  const [apiKey, baseURL, model] = ["KEY", "URL", "MODEL"].map(k => process.env[`ADVERSARY_${k}`]?.trim());
  if (!apiKey || !baseURL || !model) return undefined;
  return createOpenAICompatible({ name: "adversary", baseURL, apiKey, supportsStructuredOutputs: false })(model);
}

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
