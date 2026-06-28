import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractTTL } from "./extract";
import { countSemanticClaims, evaluateSemanticClaims } from "./judge";
import { gameKGSchema } from "./schema";
import { evaluateStrictRdfTriples } from "./strict-rdf-eval";
import type { BenchmarkResult, SummaryEntry } from "./types";

/**
 * Main benchmark script to process all game reviews, extract KGs,
 * and evaluate them against ground truth using an LLM judge.
 */
async function main() {
  const dataDir = "./data";
  const resultsFile = "./results.json";
  const summaryFile = join(dataDir, "summary.json");

  let results: BenchmarkResult[] = [];
  if (await Bun.file(resultsFile).exists()) {
    try {
      results = await Bun.file(resultsFile).json();
      console.log(
        `Resuming from existing results.json with ${results.length} entries.`,
      );
    } catch (e) {
      console.error("Failed to parse existing results.json, starting fresh.");
    }
  }

  const resultByFile = new Map(results.map((r) => [r.fileName, r]));

  if (!(await Bun.file(summaryFile).exists())) {
    throw new Error(`Summary file not found at ${summaryFile}`);
  }

  const summary: SummaryEntry[] = await Bun.file(summaryFile).json();
  console.log(`Found ${summary.length} entries in summary.json.`);

  for (const entry of summary) {
    const txtFile = entry.txtFile;
    const ttlFile = entry.claimsTtlFile;

    let resultEntry = resultByFile.get(txtFile);

    if (resultEntry?.semanticEval && resultEntry?.strictRdfEval) {
      console.log(`Skipping ${txtFile} (already fully processed).`);
      continue;
    }

    const txtPath = join(dataDir, txtFile);
    const ttlPath = join(dataDir, ttlFile);

    if (!(await Bun.file(txtPath).exists())) {
      throw new Error(
        `Review text file not found at ${txtPath}. Run \`bun run download-article-texts\` before benchmarking.`,
      );
    }

    const reviewText = await readFile(txtPath, "utf-8");
    const groundTruthTTL = await readFile(ttlPath, "utf-8");

    try {
      // Step 1: Extract KG from review text (if not already done)
      if (!resultEntry) {
        console.log(`Extracting ${entry.gameName} (${txtFile})...`);
        const { ttl: generatedTTL, usage: extractUsage } = await extractTTL(
          reviewText,
          gameKGSchema,
          "ent:article1",
        );

        resultEntry = {
          fileName: txtFile,
          gameName: entry.gameName,
          generatedTTL,
          usage: {
            extract: extractUsage,
          },
        };
        results.push(resultEntry);
        resultByFile.set(txtFile, resultEntry);

        // Save progress after extraction
        await writeFile(resultsFile, JSON.stringify(results, null, 2));
      }

      // Step 2: Evaluate extracted KG semantically, claim-by-claim (if not already done)
      if (!resultEntry.semanticEval) {
        console.log(
          `Evaluating semantic claims for ${entry.gameName} (${txtFile})...`,
        );
        const { usage: judgeUsage, ...evalResult } =
          await evaluateSemanticClaims(
            groundTruthTTL,
            resultEntry.generatedTTL,
            countSemanticClaims(groundTruthTTL),
          );

        resultEntry.semanticEval = evalResult;
        delete resultEntry.eval;
        resultEntry.usage.semanticJudge = judgeUsage;

        await writeFile(resultsFile, JSON.stringify(results, null, 2));
        console.log(
          `Semantic ${txtFile}: Precision=${evalResult.precision.toFixed(2)}, Recall=${evalResult.recall.toFixed(2)}`,
        );
      }

      // Step 3: Evaluate strict expanded RDF triples separately (if not already done)
      if (!resultEntry.strictRdfEval) {
        console.log(
          `Evaluating strict RDF triples for ${entry.gameName} (${txtFile})...`,
        );
        const evalResult = evaluateStrictRdfTriples(
          groundTruthTTL,
          resultEntry.generatedTTL,
        );

        resultEntry.strictRdfEval = evalResult;

        await writeFile(resultsFile, JSON.stringify(results, null, 2));
        console.log(
          `Strict RDF ${txtFile}: Precision=${evalResult.precision.toFixed(2)}, Recall=${evalResult.recall.toFixed(2)}`,
        );
      }
    } catch (error) {
      console.error(`Error processing ${txtFile}:`, error);
      console.log(
        "Stopping execution to allow manual intervention. Rerun the script to resume.",
      );
      break;
    }

    // FIXME: break after 1st one for tests
    // break;
  }

  // Calculate and display aggregate results
  const completedResults = results.filter(
    (r) => r.semanticEval && r.strictRdfEval,
  );
  if (completedResults.length > 0) {
    const totalSemanticPrecision = completedResults.reduce(
      (acc, curr) => acc + (curr.semanticEval!.precision || 0),
      0,
    );
    const totalSemanticRecall = completedResults.reduce(
      (acc, curr) => acc + (curr.semanticEval!.recall || 0),
      0,
    );
    const totalStrictPrecision = completedResults.reduce(
      (acc, curr) => acc + (curr.strictRdfEval!.precision || 0),
      0,
    );
    const totalStrictRecall = completedResults.reduce(
      (acc, curr) => acc + (curr.strictRdfEval!.recall || 0),
      0,
    );
    const malformedTtlCount = completedResults.filter(
      (result) =>
        result.semanticEval?.precision === 0 &&
        result.semanticEval?.recall === 0 &&
        result.strictRdfEval?.precision === 0 &&
        result.strictRdfEval?.recall === 0,
    ).length;

    const totalUsage = results.reduce(
      (acc, curr) => {
        const e = curr.usage.extract;
        const semanticJudge = curr.usage.semanticJudge;
        const strictRdfJudge = curr.usage.strictRdfJudge;
        return {
          inputTokens:
            acc.inputTokens +
            (e.inputTokens || 0) +
            (semanticJudge?.inputTokens || 0) +
            (strictRdfJudge?.inputTokens || 0),
          outputTokens:
            acc.outputTokens +
            (e.outputTokens || 0) +
            (semanticJudge?.outputTokens || 0) +
            (strictRdfJudge?.outputTokens || 0),
          reasoningTokens:
            acc.reasoningTokens +
            (e.outputTokenDetails?.reasoningTokens || 0) +
            (semanticJudge?.outputTokenDetails?.reasoningTokens || 0) +
            (strictRdfJudge?.outputTokenDetails?.reasoningTokens || 0),
          totalTokens:
            acc.totalTokens +
            (e.totalTokens || 0) +
            (semanticJudge?.totalTokens || 0) +
            (strictRdfJudge?.totalTokens || 0),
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
    console.log("--- FINAL BENCHMARK RESULTS ---");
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
  } else {
    console.log("No completed results to display.");
  }
}

main().catch(console.error);
