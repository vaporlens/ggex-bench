interface TokenUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  outputTokenDetails?: {
    reasoningTokens?: number;
  };
}

function hasUsageTokens(usage?: TokenUsage) {
  return (
    (usage?.inputTokens ?? 0) > 0 ||
    (usage?.outputTokens ?? 0) > 0 ||
    (usage?.outputTokenDetails?.reasoningTokens ?? 0) > 0 ||
    (usage?.totalTokens ?? 0) > 0
  );
}

export function isUnprocessedSemanticEval(
  semanticEval: { precision: number; recall: number } | undefined,
  semanticJudgeUsage?: TokenUsage,
) {
  if (!semanticEval) return true;

  const hasZeroSemanticScore =
    semanticEval.precision === 0 || semanticEval.recall === 0;

  return hasZeroSemanticScore && !hasUsageTokens(semanticJudgeUsage);
}
