import { basename } from "node:path";
import { costs, findCostModels } from "./llm/costs.ts";
import type { BenchmarkResult } from "./types.ts";

const resultsFile = process.argv[2];

if (!resultsFile) {
  console.error("Usage: bun src/calculate-extraction-costs.ts <model-results.json>");
  process.exit(1);
}

const modelName = basename(resultsFile, ".json");
const matchingModels = findCostModels(modelName);

if (matchingModels.length !== 1) {
  console.error(`Could not find unique costs for model: ${modelName}`);
  console.error(`Matches: ${matchingModels.join(", ") || "none"}`);
  console.error(`Available models: ${Object.keys(costs).join(", ")}`);
  process.exit(1);
}

const model = matchingModels[0]!;
const modelCosts = costs[model];
const results: BenchmarkResult[] = await Bun.file(resultsFile).json();

const totals = results.reduce(
  (acc, result) => {
    const extract = result.usage.extract;

    return {
      inputTokens: acc.inputTokens + (extract.inputTokens || 0),
      outputTokens: acc.outputTokens + (extract.outputTokens || 0),
    };
  },
  { inputTokens: 0, outputTokens: 0 },
);

const inputCost = (totals.inputTokens / 1_000_000) * modelCosts.inputPerMillionTokens;
const outputCost = (totals.outputTokens / 1_000_000) * modelCosts.outputPerMillionTokens;
const totalCost = inputCost + outputCost;

console.log("\n====================================");
console.log("--- EXTRACTION COSTS ---");
console.log(`File: ${resultsFile}`);
console.log(`Model: ${model}`);
console.log(`Files Processed: ${results.length}`);
console.log(`Input Tokens:  ${totals.inputTokens}`);
console.log(`Output Tokens: ${totals.outputTokens}`);
console.log(`Input Cost:    $${inputCost.toFixed(6)}`);
console.log(`Output Cost:   $${outputCost.toFixed(6)}`);
console.log(`Total Cost:    $${totalCost.toFixed(6)}`);
console.log("====================================\n");
