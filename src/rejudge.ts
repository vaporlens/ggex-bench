import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isUnprocessedSemanticEval } from "./eval-status";
import {
  countSemanticClaims,
  evaluateSemanticClaims,
} from "./judge";
import { evaluateStrictRdfTriples } from "./strict-rdf-eval";
import type { BenchmarkResult, SummaryEntry } from "./types";

const resultsFile = process.argv[2];
const force = process.argv.includes("--force");

if (!resultsFile) {
  console.error("Usage: bun src/rejudge.ts <results.json> [--force]");
  process.exit(1);
}

const dataDir = "./data";
const summaryFile = join(dataDir, "summary.json");

const results: BenchmarkResult[] = await Bun.file(resultsFile).json();
const summary: SummaryEntry[] = await Bun.file(summaryFile).json();
const summaryByTxtFile = new Map(summary.map((entry) => [entry.txtFile, entry]));

for (const result of results) {
  const entry = summaryByTxtFile.get(result.fileName);
  if (!entry) {
    console.warn(`Skipping ${result.fileName}: missing summary entry.`);
    continue;
  }

  if (!result.generatedTTL) {
    console.warn(`Skipping ${result.fileName}: missing generatedTTL.`);
    continue;
  }

  const shouldRejudgeSemantic =
    force || isUnprocessedSemanticEval(result.semanticEval, result.usage.semanticJudge);
  const shouldRejudgeStrict = force || !result.strictRdfEval;

  if (!shouldRejudgeSemantic && !shouldRejudgeStrict) {
    console.log(`Skipping ${result.fileName} (already judged). Use --force to rejudge.`);
    continue;
  }

  const groundTruthTTL = await readFile(join(dataDir, entry.claimsTtlFile), "utf-8");

  if (shouldRejudgeSemantic) {
    console.log(`Rejudging semantic KG facts for ${entry.gameName} (${entry.txtFile})...`);
    const { usage: semanticJudgeUsage, ...semanticEval } = await evaluateSemanticClaims(
      groundTruthTTL,
      result.generatedTTL,
      countSemanticClaims(groundTruthTTL),
    );

    result.semanticEval = semanticEval;
    delete result.eval;
    result.usage.semanticJudge = semanticJudgeUsage;
  }

  if (shouldRejudgeStrict) {
    console.log(`Rejudging strict RDF triples for ${entry.gameName} (${entry.txtFile})...`);
    result.strictRdfEval = evaluateStrictRdfTriples(groundTruthTTL, result.generatedTTL);
    delete result.usage.strictRdfJudge;
  }

  await writeFile(resultsFile, JSON.stringify(results, null, 2));
  console.log(
    `Completed ${entry.txtFile}: Semantic P=${result.semanticEval!.precision.toFixed(2)}, R=${result.semanticEval!.recall.toFixed(2)}; Strict RDF P=${result.strictRdfEval!.precision.toFixed(2)}, R=${result.strictRdfEval!.recall.toFixed(2)}`,
  );
}

const completedResults = results.filter((result) => result.semanticEval && result.strictRdfEval);
if (completedResults.length) {
  const semanticPrecision = completedResults.reduce(
    (sum, result) => sum + result.semanticEval!.precision,
    0,
  );
  const semanticRecall = completedResults.reduce(
    (sum, result) => sum + result.semanticEval!.recall,
    0,
  );
  const strictPrecision = completedResults.reduce(
    (sum, result) => sum + result.strictRdfEval!.precision,
    0,
  );
  const strictRecall = completedResults.reduce(
    (sum, result) => sum + result.strictRdfEval!.recall,
    0,
  );
  const malformedTtlCount = completedResults.filter(
    (result) =>
      result.strictRdfEval?.precision === 0 && result.strictRdfEval?.recall === 0,
  ).length;

  console.log("\n--- REJUDGE RESULTS ---");
  console.log(`Files Processed: ${completedResults.length}`);
  console.log(`Malformed TTLs: ${malformedTtlCount}`);
  console.log(
    `Average Semantic Precision: ${(semanticPrecision / completedResults.length).toFixed(4)}`,
  );
  console.log(
    `Average Semantic Recall:    ${(semanticRecall / completedResults.length).toFixed(4)}`,
  );
  console.log(
    `Average Strict RDF Precision: ${(strictPrecision / completedResults.length).toFixed(4)}`,
  );
  console.log(
    `Average Strict RDF Recall:    ${(strictRecall / completedResults.length).toFixed(4)}`,
  );
}
