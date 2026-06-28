import type { LanguageModelUsage } from "ai";

export interface EvaluationResult {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  explanation: string;
}

export interface BenchmarkResult {
  fileName: string;
  gameName: string;
  generatedTTL: string;
  /** @deprecated Use semanticEval or strictRdfEval. Kept for old results.json compatibility. */
  eval?: EvaluationResult;
  semanticEval?: EvaluationResult;
  strictRdfEval?: EvaluationResult;
  usage: {
    extract: LanguageModelUsage;
    /** @deprecated Use semanticJudge or strictRdfJudge. Kept for old results.json compatibility. */
    judge?: LanguageModelUsage;
    semanticJudge?: LanguageModelUsage;
    strictRdfJudge?: LanguageModelUsage;
  };
}

export interface SummaryEntry {
  gameName: string;
  reviewUrl: string;
  txtFile: string;
  ttlFile: string;
  claimsTtlFile: string;
  tripleCount: number;
}
