import {
  deepseekDeepseekV4Pro,
  defaultModelName,
  googleGemma431bIt,
  grok43,
  mimoV2Flash,
  minimaxMinimaxM27,
  moonshotaiKimiK26,
  openaiGpt54mini,
  qwenQwen36Plus,
  stepfunStep35Flash,
  zAiGlm51,
  googleGemini3Flash,
  googleGemini35Flash,
  googleGemini31Pro,
  mistralMedium2508,
} from "./openrouter.ts";

export type ModelCost = {
  inputPerMillionTokens: number;
  outputPerMillionTokens: number;
};

export const costs = {
  [grok43]: {
    inputPerMillionTokens: 1.25,
    outputPerMillionTokens: 2.5,
  },
  [mimoV2Flash]: {
    inputPerMillionTokens: 0.1,
    outputPerMillionTokens: 0.3,
  },
  [defaultModelName]: {
    inputPerMillionTokens: 0.112,
    outputPerMillionTokens: 0.224,
  },
  [moonshotaiKimiK26]: {
    inputPerMillionTokens: 0.73,
    outputPerMillionTokens: 3.49,
  },
  [deepseekDeepseekV4Pro]: {
    inputPerMillionTokens: 0.435,
    outputPerMillionTokens: 0.87,
  },
  [minimaxMinimaxM27]: {
    inputPerMillionTokens: 0.279,
    outputPerMillionTokens: 1.2,
  },
  [stepfunStep35Flash]: {
    inputPerMillionTokens: 0.1,
    outputPerMillionTokens: 0.3,
  },
  [zAiGlm51]: {
    inputPerMillionTokens: 0.98,
    outputPerMillionTokens: 3.08,
  },
  [openaiGpt54mini]: {
    inputPerMillionTokens: 0.75,
    outputPerMillionTokens: 4.5,
  },
  [qwenQwen36Plus]: {
    inputPerMillionTokens: 0.325,
    outputPerMillionTokens: 1.95,
  },
  [googleGemma431bIt]: {
    inputPerMillionTokens: 0.12,
    outputPerMillionTokens: 0.37,
  },
  [mistralMedium2508]: {
    inputPerMillionTokens: 0.4,
    outputPerMillionTokens: 2,
  },
  [googleGemini31Pro]: {
    inputPerMillionTokens: 2,
    outputPerMillionTokens: 12,
  },
  [googleGemini3Flash]: {
    inputPerMillionTokens: 0.5,
    outputPerMillionTokens: 3,
  },
  [googleGemini35Flash]: {
    inputPerMillionTokens: 1.5,
    outputPerMillionTokens: 9,
  },
} as const satisfies Record<string, ModelCost>;

export type CostModelName = keyof typeof costs;

const costModelAliases: Record<string, CostModelName> = {
  "gemini-3.1-pro": googleGemini31Pro,
  "mistral-medium-2508": mistralMedium2508,
};

export function findCostModels(modelName: string): CostModelName[] {
  const alias = costModelAliases[modelName];
  if (alias) return [alias];

  return (Object.keys(costs) as CostModelName[]).filter((model) => {
    const shortName = model.split("/").at(-1);
    return model === modelName || shortName === modelName;
  });
}
