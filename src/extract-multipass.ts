import { Parser } from "n3";
import { generateText } from "./llm/index.ts";
import { extractTTL } from "./extract";
import type { LanguageModelUsage } from "ai";

export type MultiPassExtractionValidation = {
  parsed: boolean;
  parseError?: string;
  entityCount: number;
  factCount: number;
  claimCount: number;
  droppedFacts: number;
  droppedClaims: number;
};

function sumUsage(usages: LanguageModelUsage[]): LanguageModelUsage {
  let inputTokens = 0;
  let outputTokens = 0;
  let totalTokens = 0;
  let reasoningTokens = 0;

  for (const usage of usages) {
    inputTokens += usage.inputTokens ?? 0;
    outputTokens += usage.outputTokens ?? 0;
    totalTokens += usage.totalTokens ?? 0;
    reasoningTokens += usage.outputTokenDetails?.reasoningTokens ?? 0;
  }

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    outputTokenDetails: { reasoningTokens },
  } as LanguageModelUsage;
}

async function refineTTL(
  reviewText: string,
  baseTTL: string,
  schemaDescription: string,
  reviewEntity = "ent:article1"
): Promise<{ ttl: string; usage: LanguageModelUsage }> {
  const system = `
You are doing a precision-focused refinement pass for game-review Knowledge Graph extraction.
Your task is to compare the provided game review text against the existing Turtle (.ttl) Knowledge Graph.
Identify any factual details (developer, locations, characters, factions, equipment, systems, abilities, items, activities, settings, themes) or qualitative assessments (praises, critiques, comparisons, features) mentioned in the review text that are completely missing from the existing graph.

# REFINEMENT RULES
- Compare the review text and the existing TTL graph meticulously.
- Find any missing facts or qualitative details.
- Group the missing qualitative observations, praises, and critiques into the same **8 stable facet assessments**:
  - **OverallAssessment** (type \`ent:OverallAssessment\`, category \`ent:overall_experience\`)
  - **WorldPresentationAssessment** (type \`ent:PresentationAssessment\`, category \`ent:world_and_presentation\`)
  - **NarrativeCharacterAssessment** (type \`ent:NarrativeAssessment\`, category \`ent:narrative_and_characters\`)
  - **CombatAssessment** (type \`ent:GameplayAssessment\`, category \`ent:combat\`)
  - **SystemsOnboardingAssessment** (type \`ent:GameplayAssessment\`, category \`ent:systems_and_onboarding\`)
  - **ActivitiesProgressionAssessment** (type \`ent:GameplayAssessment\`, category \`ent:activities_progression_and_quest_design\`)
  - **PerformanceAssessment** (type \`ent:PerformanceAssessment\`, category \`ent:technical_performance\`)
  - **RecommendationAssessment** (type \`ent:RecommendationAssessment\`, category \`ent:recommendation\`)

- Output ONLY a Turtle (.ttl) snippet containing the missing triples/nodes. Do not repeat any existing triples or entities.
- Do NOT output \`@prefix\` lines or other boilerplate unless they are inside the Turtle code block.
- Follow the exact same schema predicates (\`pred:positive\`, \`pred:negative\`, \`pred:mixedQuality\`, \`pred:observation\`, \`pred:feature\`, \`pred:comparedTo\`, \`pred:summary\`, etc.).
- Return ONLY valid Turtle inside a \`\`\`turtle code block.
`.trim();

  const user = `
# Schema Description
\`\`\`
${schemaDescription}
\`\`\`

# Review Text
\`\`\`
${reviewText}
\`\`\`

# Existing Knowledge Graph (First Pass Output)
\`\`\`turtle
${baseTTL}
\`\`\`
`.trim();

  const response = await generateText({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  });

  const ttlMatch = response.text.match(
    /```(?:turtle|ttl)?[^\n\r]*(?:\r?\n)([\s\S]*?)\r?\n```/i,
  );
  const ttl = ttlMatch?.length ? (ttlMatch[1] as string) : response.text;

  return {
    ttl: ttl.trim(),
    usage: response.usage,
  };
}

async function mergeAndCleanTTL(
  baseTTL: string,
  missingTTL: string,
  schemaDescription: string,
  reviewEntity = "ent:article1"
): Promise<{ ttl: string; usage: LanguageModelUsage }> {
  const system = `
You are a meticulous data-entry robot designed for accurate and syntactically flawless RDF Turtle Knowledge Graph consolidation.
Your task is to merge, deduplicate, and clean up two Turtle (.ttl) graphs:
1) The Base Knowledge Graph (First Pass)
2) The Refinement/Missing Triples Snippet (Refinement Pass)

# CONSOLIDATION RULES:
- Combine both inputs into a single, cohesive, valid Turtle (.ttl) Knowledge Graph.
- Meticulously deduplicate all triples. 
- SYNONYM & DUPLICATE DEDUPLICATION: Identify and merge similar or synonymous entities/lists. (e.g., merge \`ent:Sword_of_Iron\` and \`ent:Iron_Sword\` into a single entity \`ent:iron_sword\`; merge duplicate activities like \`ent:home_ownership\` and \`ent:Buying_Houses\`; merge duplicates in lists).
- DISCARD METAPHORS & RHETORIC: Discard and purge metaphorical or rhetorical entities that represent figures of speech rather than concrete game aspects (e.g., discard \`ent:heart_attack_fear_metaphor\`, \`ent:roller_coaster_ride_analogy\`, \`ent:blast_of_fresh_air_rhetoric\`).
- Follow the consolidated 8-facet assessment schema perfectly:
  - Keep exactly **8 stable facet assessment nodes** named \`ent:[GameName]_[Facet]Assessment\` (Overall, WorldPresentation, NarrativeCharacter, Combat, SystemsOnboarding, ActivitiesProgression, Performance, Recommendation).
  - Combine properties (like \`pred:positive\`, \`pred:negative\`, \`pred:feature\`, \`pred:observation\`, \`pred:comparedTo\`, \`pred:recommendedFor\`, \`pred:notRecommendedFor\`) into multi-valued lists under their respective facet nodes.
  - Concatenate and merge summary literals (\`pred:summary\`) of the same facet node into a single, cohesive text summary.
  - Ensure each facet has only one \`pred:summary\`, one \`pred:category\`, and one \`pred:polarity\`.
- SYNTAX CORRECTNESS: Ensure the output is 100% syntactically valid Turtle (.ttl) code. Fix any trailing semicolons, missing dots, unclosed quotes, or bad prefix declarations.
- Return ONLY valid Turtle inside a \`\`\`turtle code block.
`.trim();

  const user = `
# Schema Description
\`\`\`
${schemaDescription}
\`\`\`

# Base Knowledge Graph
\`\`\`turtle
${baseTTL}
\`\`\`

# Refined/Missing Triples Snippet
\`\`\`turtle
${missingTTL}
\`\`\`
`.trim();

  const response = await generateText({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  });

  const ttlMatch = response.text.match(
    /```(?:turtle|ttl)?[^\n\r]*(?:\r?\n)([\s\S]*?)\r?\n```/i,
  );
  const ttl = ttlMatch?.length ? (ttlMatch[1] as string) : response.text;

  return {
    ttl: ttl.trim(),
    usage: response.usage,
  };
}

/**
 * Multi-pass extraction:
 * 1. Extract base KG using the primary extractTTL script.
 * 2. Run a refinement pass to capture any missed facts or assessment attributes.
 * 3. Run an LLM consolidation pass to merge, deduplicate, and syntactically repair both graphs.
 */
export async function extractTTLMultipass(
  reviewText: string,
  schemaDescription: string,
  reviewEntity = "ent:article1",
) {
  // Step 1: Base extraction
  console.log("Running base extraction pass...");
  const { ttl: baseTTL, usage: baseUsage } = await extractTTL(
    reviewText,
    schemaDescription,
    reviewEntity
  );

  // Step 2: Refinement extraction
  console.log("Running refinement extraction pass...");
  const { ttl: missingTTL, usage: refineUsage } = await refineTTL(
    reviewText,
    baseTTL,
    schemaDescription,
    reviewEntity
  );

  // Step 3: LLM Merge and Clean
  console.log("Running LLM merge and clean pass...");
  const { ttl: mergedTTL, usage: mergeUsage } = await mergeAndCleanTTL(
    baseTTL,
    missingTTL,
    schemaDescription,
    reviewEntity
  );

  const usage = sumUsage([baseUsage, refineUsage, mergeUsage]);

  let parsed = true;
  let parseError: string | undefined;
  try {
    new Parser().parse(mergedTTL);
  } catch (e) {
    parsed = false;
    parseError = e instanceof Error ? e.message : String(e);
  }

  return {
    ttl: mergedTTL.trim(),
    usage,
    validation: {
      parsed,
      parseError,
      entityCount: 0,
      factCount: 0,
      claimCount: 0,
      droppedFacts: 0,
      droppedClaims: 0,
    }
  };
}
