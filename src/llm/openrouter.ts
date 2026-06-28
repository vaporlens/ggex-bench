import {
  openrouter,
  type OpenRouterProviderOptions,
} from "@openrouter/ai-sdk-provider";
import {
  generateText as generateAiText,
  Output,
  type LanguageModelUsage,
} from "ai";
import type { z } from "zod";
import type { GenArgs, GenObjectArgs } from "./types.ts";

export type { ModelMessage } from "ai";
export { z } from "zod";

export const defaultModelName = "deepseek/deepseek-v4-flash";
export const grok43 = "x-ai/grok-4.3";
export const mimoV2Flash = "xiaomi/mimo-v2-flash";
export const moonshotaiKimiK26 = "moonshotai/kimi-k2.6";
export const deepseekDeepseekV4Pro = "deepseek/deepseek-v4-pro";
export const minimaxMinimaxM27 = "minimax/minimax-m2.7";
export const stepfunStep35Flash = "stepfun/step-3.5-flash";
export const zAiGlm51 = "z-ai/glm-5.1";
export const openaiGpt54mini = "openai/gpt-5.4-mini";
export const qwenQwen36Plus = "qwen/qwen3.6-plus";
export const googleGemma431bIt = "google/gemma-4-31b-it";
export const googleGemini3Flash = "google/gemini-3-flash-preview";
export const googleGemini35Flash = "google/gemini-3.5-flash";
export const googleGemini31Pro = "google/gemini-3.1-pro-preview";
export const mistralMedium2508 = "mistralai/mistral-medium-3.1";

export const testModels = [
  grok43,
  mimoV2Flash,
  moonshotaiKimiK26,
  deepseekDeepseekV4Pro,
  minimaxMinimaxM27,
  stepfunStep35Flash,
  zAiGlm51,
  openaiGpt54mini,
  qwenQwen36Plus,
  googleGemma431bIt,
  googleGemini3Flash,
  googleGemini35Flash,
  googleGemini31Pro,
  mistralMedium2508,
];

export const getModel = (model: Parameters<typeof openrouter.chat>[0]) =>
  openrouter.chat(model);

export const generateObject = async <T>(
  args: GenObjectArgs<T>,
): Promise<T & { usage: LanguageModelUsage }> => {
  if (!args.messages) {
    throw new Error("No messages provided");
  }

  const response = await generateAiText({
    providerOptions: {
      openrouter: {
        reasoning: { enabled: true },
      } as OpenRouterProviderOptions,
    },
    ...args,
    output: Output.object({
      schema: args.schema,
      name: args.schemaName,
      description: args.schemaDescription,
    }),
    allowSystemInMessages: true,
    messages: args.messages,
    model: args.model ? args.model : getModel(defaultModelName),
    maxRetries: 0,
  });
  const res = response.output as z.infer<typeof args.schema>;
  return { ...res, usage: response.usage } as T & {
    usage: LanguageModelUsage;
  };
};

export const generateText = async (
  args: GenArgs,
): ReturnType<typeof generateAiText> => {
  if (!args.messages) {
    throw new Error("No messages provided");
  }
  const response = await generateAiText({
    providerOptions: {
      openrouter: {
        reasoning: { enabled: true },
      } as OpenRouterProviderOptions,
    },
    ...args,
    allowSystemInMessages: true,
    model: args.model ? args.model : getModel(defaultModelName),
    messages: args.messages,
    maxRetries: 0,
  });
  return response;
};
