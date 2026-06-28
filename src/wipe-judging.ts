import { writeFile } from "node:fs/promises";
import type { BenchmarkResult } from "./types";

const resultsFile = process.argv[2];

if (!resultsFile) {
  console.error("Usage: bun src/wipe-judging.ts <results.json>");
  process.exit(1);
}

const results: BenchmarkResult[] = await Bun.file(resultsFile).json();

for (const result of results) {
  delete result.eval;
  delete result.semanticEval;
  delete result.strictRdfEval;
  delete result.usage.judge;
  delete result.usage.semanticJudge;
  delete result.usage.strictRdfJudge;
}

await writeFile(resultsFile, JSON.stringify(results, null, 2));
console.log(`Removed judging results from ${results.length} entries in ${resultsFile}.`);
