export const modelId = "deepseek-chat";

export function listModels() {
  return {
    defaultModelId: modelId,
    models: [{ id: modelId, displayName: "DeepSeek Chat" }],
  };
}
