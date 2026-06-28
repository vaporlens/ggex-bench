import { readdirSync } from "node:fs";
import { basename } from "node:path";
import { costs, findCostModels } from "./llm/costs.ts";
import type { BenchmarkResult } from "./types.ts";

const RESULTS_DIR = "results";
const OUTPUT_FILE = "RESULTS.md";

const files = readdirSync(RESULTS_DIR)
  .filter((file) => file.endsWith(".json"))
  .sort();

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const num = (value: number) => value.toLocaleString("en-US");
const usd = (value?: number) => (value == null ? "n/a" : `$${value.toFixed(6)}`);

const isMalformedTtl = (result: BenchmarkResult) =>
  !result.generatedTTL?.trim() ||
  result.strictRdfEval?.explanation.startsWith("Generated TTL could not be parsed") === true;

const rows = [];

for (const file of files) {
  const path = `${RESULTS_DIR}/${file}`;
  const results: BenchmarkResult[] = await Bun.file(path).json();
  const avg = (fn: (result: BenchmarkResult) => number) =>
    results.length ? results.reduce((sum, result) => sum + fn(result), 0) / results.length : 0;

  const malformedTtls = results.filter(isMalformedTtl).length;

  const extractionUsage = results.reduce(
    (acc, result) => {
      const extract = result.usage.extract;
      acc.input += extract.inputTokens || 0;
      acc.output += extract.outputTokens || 0;
      acc.reasoning += extract.outputTokenDetails?.reasoningTokens || 0;
      acc.total += extract.totalTokens || 0;
      return acc;
    },
    { input: 0, output: 0, reasoning: 0, total: 0 },
  );

  const modelName = basename(path, ".json");
  const matchingModels = findCostModels(modelName);

  let cost: { inputCost: number; outputCost: number; total: number } | undefined;
  let costModel: string | undefined;

  if (matchingModels.length === 1) {
    costModel = matchingModels[0];
    const modelCosts = costs[costModel as keyof typeof costs];
    const inputCost = (extractionUsage.input / 1_000_000) * modelCosts.inputPerMillionTokens;
    const outputCost = (extractionUsage.output / 1_000_000) * modelCosts.outputPerMillionTokens;
    cost = { inputCost, outputCost, total: inputCost + outputCost };
  }

  rows.push({
    model: modelName,
    total: results.length,
    malformedTtls,
    semanticPrecision: avg((result) => result.semanticEval?.precision ?? 0),
    semanticRecall: avg((result) => result.semanticEval?.recall ?? 0),
    strictPrecision: avg((result) => result.strictRdfEval?.precision ?? 0),
    strictRecall: avg((result) => result.strictRdfEval?.recall ?? 0),
    extractionUsage,
    cost,
    costModel,
  });
}

const byRecall = [...rows].sort((a, b) => b.semanticRecall - a.semanticRecall);
const byCost = [...rows].sort((a, b) => (a.cost?.total ?? Infinity) - (b.cost?.total ?? Infinity));
const bestStrict = [...rows].sort((a, b) => b.strictRecall - a.strictRecall)[0];
const cheapest = byCost.find((row) => row.cost);
const malformedModels = rows
  .filter((row) => row.malformedTtls > 0)
  .map((row) => `${row.model} (${row.malformedTtls})`);

const report: string[] = [];

report.push("# ggex-bench results", "");
report.push(
  "In ggex-bench, each model was asked to extract a knowledge graph in a single prompt and single pass. No retries, repair passes, or iterative refinement were included in the extraction results.",
  "",
);
report.push(
  "Testing compares each extracted graph against expected data in two ways: semantic precision/recall is judged by an LLM for meaning-level matches, while strict RDF precision/recall checks exact RDF triples. The main limitation is that semantic scoring currently relies on a single LLM judge, so judge bias or mistakes can affect those numbers.",
  "",
);
report.push(
  "Costs and token counts are **extraction-only** and are calculated from each model's extraction token usage and listed token pricing.",
  "",
);
report.push("## Related write-ups", "");
report.push(
  "- [Progress on gaming knowledge graph extraction LLM benchmark](https://codezen.dev/blog/2026-05-25-vaporlens-ggex-bench-progress/) explains the initial claim-schema setup, semantic vs strict RDF scoring, and the first single-pass model results.",
  "- [Making ggex-bench schemas less awkward for LLMs](https://codezen.dev/blog/2026-06-06-ggex-bench-refinements/) explains the later assessment-schema experiment and why schema shape affected recall, malformed TTLs, and cost.",
  "",
);

report.push("## Overview", "");
report.push("Malformed TTLs = outputs that were empty or could not be parsed as Turtle/RDF.", "");
report.push("| Model | Malformed TTLs | Sem P | Sem R | Tokens | Cost |");
report.push("|---|---:|---:|---:|---:|---:|");
byRecall.forEach((row) => {
  report.push(
    `| ${row.model} | ${row.malformedTtls} | ${pct(row.semanticPrecision)} | ${pct(row.semanticRecall)} | ${num(row.extractionUsage.total)} | ${usd(row.cost?.total)} |`,
  );
});

report.push("", "## Quality summary", "");
report.push(
  "| Rank | Model | Cases | Malformed TTLs | Semantic Precision | Semantic Recall | Strict RDF Precision | Strict RDF Recall |",
);
report.push("|---:|---|---:|---:|---:|---:|---:|---:|");
byRecall.forEach((row, index) => {
  report.push(
    `| ${index + 1} | ${row.model} | ${row.total} | ${row.malformedTtls} | ${pct(row.semanticPrecision)} | ${pct(row.semanticRecall)} | ${pct(row.strictPrecision)} | ${pct(row.strictRecall)} |`,
  );
});

report.push("", "## Extraction token usage", "");
report.push("| Model | Input tokens | Output tokens | Reasoning tokens | Total tokens |");
report.push("|---|---:|---:|---:|---:|");
byRecall.forEach((row) => {
  report.push(
    `| ${row.model} | ${num(row.extractionUsage.input)} | ${num(row.extractionUsage.output)} | ${num(row.extractionUsage.reasoning)} | ${num(row.extractionUsage.total)} |`,
  );
});

report.push("", "## Extraction costs", "");
report.push(
  "| Model | Cost model | Extraction input tokens | Extraction output tokens | Input cost | Output cost | Total cost |",
);
report.push("|---|---|---:|---:|---:|---:|---:|");
byCost.forEach((row) => {
  report.push(
    `| ${row.model} | ${row.costModel ?? "—"} | ${num(row.extractionUsage.input)} | ${num(row.extractionUsage.output)} | ${usd(row.cost?.inputCost)} | ${usd(row.cost?.outputCost)} | ${usd(row.cost?.total)} |`,
  );
});

report.push("", "## Highlights", "");
if (byRecall[0]) {
  report.push(`- Best semantic recall: **${byRecall[0].model}** (${pct(byRecall[0].semanticRecall)}).`);
}
if (bestStrict) {
  report.push(`- Best strict RDF recall: **${bestStrict.model}** (${pct(bestStrict.strictRecall)}).`);
}
if (cheapest?.cost) {
  report.push(`- Lowest extraction cost: **${cheapest.model}** (${usd(cheapest.cost.total)}).`);
}
report.push(
  `- Models with malformed TTLs: ${malformedModels.length ? malformedModels.join(", ") : "none"}.`,
);

await Bun.write(OUTPUT_FILE, `${report.join("\n")}\n`);
console.log(`Wrote ${OUTPUT_FILE}`);
