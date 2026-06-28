import type { BenchmarkResult } from "./types";

const resultsFile = process.argv[2];

if (!resultsFile) {
  console.error("Usage: bun src/summarize-results.ts <results.json>");
  process.exit(1);
}

const results: BenchmarkResult[] = await Bun.file(resultsFile).json();
const completedResults = results.filter((result) => result.semanticEval && result.strictRdfEval);

if (!completedResults.length) {
  console.log("No completed judged results found.");
  process.exit(0);
}

const totalSemanticPrecision = completedResults.reduce(
  (sum, result) => sum + result.semanticEval!.precision,
  0,
);
const totalSemanticRecall = completedResults.reduce(
  (sum, result) => sum + result.semanticEval!.recall,
  0,
);
const totalStrictPrecision = completedResults.reduce(
  (sum, result) => sum + result.strictRdfEval!.precision,
  0,
);
const totalStrictRecall = completedResults.reduce(
  (sum, result) => sum + result.strictRdfEval!.recall,
  0,
);

const malformedTtlCount = completedResults.filter(
  (result) =>
    result.semanticEval?.precision === 0 &&
    result.semanticEval?.recall === 0 &&
    result.strictRdfEval?.precision === 0 &&
    result.strictRdfEval?.recall === 0,
).length;

const totalUsage = completedResults.reduce(
  (acc, result) => {
    const extract = result.usage.extract;
    const semanticJudge = result.usage.semanticJudge;

    return {
      inputTokens:
        acc.inputTokens +
        (extract.inputTokens || 0) +
        (semanticJudge?.inputTokens || 0),
      outputTokens:
        acc.outputTokens +
        (extract.outputTokens || 0) +
        (semanticJudge?.outputTokens || 0),
      reasoningTokens:
        acc.reasoningTokens +
        (extract.outputTokenDetails?.reasoningTokens || 0) +
        (semanticJudge?.outputTokenDetails?.reasoningTokens || 0),
      totalTokens:
        acc.totalTokens +
        (extract.totalTokens || 0) +
        (semanticJudge?.totalTokens || 0),
    };
  },
  {
    inputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
  },
);

console.log("\n====================================");
console.log("--- RESULTS SUMMARY ---");
console.log(`File: ${resultsFile}`);
console.log(`Files Processed: ${completedResults.length}`);
console.log(`Malformed TTLs: ${malformedTtlCount}`);
console.log(
  `Average Semantic Precision: ${(totalSemanticPrecision / completedResults.length).toFixed(4)}`,
);
console.log(
  `Average Semantic Recall:    ${(totalSemanticRecall / completedResults.length).toFixed(4)}`,
);
console.log(
  `Average Strict RDF Precision: ${(totalStrictPrecision / completedResults.length).toFixed(4)}`,
);
console.log(
  `Average Strict RDF Recall:    ${(totalStrictRecall / completedResults.length).toFixed(4)}`,
);
console.log("\n--- TOTAL TOKEN USAGE ---");
console.log(`Input (Prompt):    ${totalUsage.inputTokens}`);
console.log(`Output (Comp.):    ${totalUsage.outputTokens}`);
console.log(`Thinking (Reason): ${totalUsage.reasoningTokens}`);
console.log(`Total Tokens:      ${totalUsage.totalTokens}`);
console.log("====================================\n");
