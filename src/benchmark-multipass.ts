import { join } from "node:path";
import { extractTTLMultipass } from "./extract-multipass";
import { countSemanticClaims, evaluateSemanticClaims } from "./judge";
import { gameKGSchema } from "./schema";
import { evaluateStrictRdfTriples } from "./strict-rdf-eval";
import type { BenchmarkResult, SummaryEntry } from "./types";

type MultipassBenchmarkResult = BenchmarkResult & {
  claimsTtlFile: string;
  extractionValidation?: Awaited<
    ReturnType<typeof extractTTLMultipass>
  >["validation"];
};

async function main() {
  const dataDir = "./data";
  const resultsFile = "./results-multipass.json";
  const summaryFile = join(dataDir, "summary.json");

  let results: MultipassBenchmarkResult[] = [];
  if (await Bun.file(resultsFile).exists()) {
    results = await Bun.file(resultsFile).json();
    console.log(`Resuming from ${resultsFile} with ${results.length} entries.`);
  }

  const resultByFile = new Map(
    results.map((result) => [result.fileName, result]),
  );
  const summary: SummaryEntry[] = await Bun.file(summaryFile).json();

  for (const entry of summary) {
    let resultEntry = resultByFile.get(entry.txtFile);
    if (resultEntry) {
      resultEntry.claimsTtlFile = entry.claimsTtlFile;
    }

    if (resultEntry?.semanticEval && resultEntry?.strictRdfEval) {
      console.log(`Skipping ${entry.txtFile} (already fully processed).`);
      continue;
    }

    const txtPath = join(dataDir, entry.txtFile);
    if (!(await Bun.file(txtPath).exists())) {
      throw new Error(
        `Review text file not found at ${txtPath}. Run \`bun run download-article-texts\` before benchmarking.`,
      );
    }

    const reviewText = await Bun.file(txtPath).text();
    const groundTruthTTL = await Bun.file(
      join(dataDir, entry.claimsTtlFile),
    ).text();

    if (!resultEntry) {
      console.log(
        `Multi-pass extracting ${entry.gameName} (${entry.txtFile})...`,
      );
      const { ttl, usage, validation } = await extractTTLMultipass(
        reviewText,
        gameKGSchema,
        "ent:article1",
      );

      resultEntry = {
        fileName: entry.txtFile,
        gameName: entry.gameName,
        claimsTtlFile: entry.claimsTtlFile,
        generatedTTL: ttl,
        extractionValidation: validation,
        usage: { extract: usage },
      };
      results.push(resultEntry);
      resultByFile.set(entry.txtFile, resultEntry);
      await Bun.write(resultsFile, JSON.stringify(results, null, 2));
    }

    if (!resultEntry.semanticEval) {
      console.log(
        `Evaluating semantic claims for ${entry.gameName} (${entry.txtFile})...`,
      );
      const { usage: judgeUsage, ...evalResult } = await evaluateSemanticClaims(
        groundTruthTTL,
        resultEntry.generatedTTL,
        countSemanticClaims(groundTruthTTL),
      );

      resultEntry.semanticEval = evalResult;
      resultEntry.usage.semanticJudge = judgeUsage;
      await Bun.write(resultsFile, JSON.stringify(results, null, 2));
    }

    if (!resultEntry.strictRdfEval) {
      console.log(
        `Evaluating strict RDF triples for ${entry.gameName} (${entry.txtFile})...`,
      );
      resultEntry.strictRdfEval = evaluateStrictRdfTriples(
        groundTruthTTL,
        resultEntry.generatedTTL,
      );
      await Bun.write(resultsFile, JSON.stringify(results, null, 2));
    }

    // TODO: remove; for debugging
    // break;
  }
}

main().catch(console.error);
