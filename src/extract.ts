import { generateText } from "./llm/index.ts";

export function getBasicGameKGExtractionPrompt(reviewEntity = "ent:article1") {
  return `
You are a data-entry robot designed for 100% accurate and exhaustive knowledge graph extraction.
Your mission is to convert EVERY factual detail in a game review into a Turtle (.ttl) Knowledge Graph.

# BALANCED EXTRACTION RULES
- Extract important review observations and evaluations as evidence-backed ent:claimN nodes.
- Use normal RDF entity properties for simple entity facts, taxonomy, containment, membership, equipment, locations, abilities, and listed content.
- Do NOT create a claim merely because an entity, item, animal, weapon, location, or ability is mentioned. Create regular triples for those facts instead.
- Create claims for: praise, critique, mixed evaluations, comparisons, recommendations, notable reviewer observations, major mechanics/systems discussed in prose, and important story/world statements.
- Do not create claims for: screenshot captions, image credits, trivial metadata, isolated list items, bare character classes, bare weapon ownership, bare location membership, or simple taxonomy facts.
- LINE-BY-LINE PROCESSING: Process the text from the very first word to the very last, but choose the right representation: claim node for review assertions, regular RDF triples for simple facts.
- ATOMICITY: Every distinct praise, critique, comparison, or important observation should be its own ent:claimN. If one sentence contains three evaluative claims, extract three separate claims.
- ONE CLAIM PER SEMANTIC ASSERTION: Avoid broad mega-claims, but also avoid over-splitting simple factual lists into many claim nodes.
- COMPLETE ENUMERATIONS AS TRIPLES: If the text lists multiple activities/items/characters/etc., create entities and regular RDF triples for every item. Only create separate claims for list items when the review makes a distinct evaluative or important observation about each item.
- CLAIM COVERAGE CHECK: For each substantive paragraph, extract all distinct review assertions, not just the main takeaway. Most substantive paragraphs should produce multiple claims when they contain multiple observations, evaluations, comparisons, or story/gameplay details.
- CLAIM COVERAGE SAFETY NET: Do not create claims for bare entity mentions, but do create claims for concrete details that the reviewer spends prose on. This includes distinctive loading/tutorial/UI/presentation details, notable story or character events, named comparisons to other games/media, explicit reviewer judgments about quality/aspects, salient world/environment descriptions, specific quest/activity descriptions, and review-copy/provider disclosures if present.
- COMPOUND EVALUATION SPLITTING: Never combine multiple groundable assertions into one claim. If evidence contains "and", "but", "while", semicolons, or multiple clauses, check whether it should be split into separate claims. When the text criticizes or praises several qualities in one phrase, create separate claims for each quality.
- DO NOT OVER-SPLIT SIMPLE LISTS: Do not create separate claim nodes for bare list items unless each item is evaluated, described in prose, or discussed beyond simple presence. Represent simple lists as regular RDF triples.

# MANDATORY RULES FOR HIGH PRECISION (LITERALISM)
- LITERAL FACTS ONLY: Discard unsupported metaphors and colorful figures of speech. Extract rhetorical comparisons only when they are central to the reviewer's evaluation.
- NO EXTERNAL DATA: Do not add any information (dates, locations, related games) that is not explicitly stated in the provided text.
- STRICT SCHEMA COMPLIANCE: Use ONLY the predicates and types defined in the schema. Do not invent new predicates.
- NO SCREENSHOT/IMAGE METADATA CLAIMS: Do not create claims from screenshot captions, image credits, or non-review boilerplate unless the text explicitly uses them as review evidence.
- NO ELLIPSES IN EVIDENCE: Evidence must be copied exactly from the review text. Do not insert "..." or otherwise compress a quote.

# REVIEW ENTITY
- Use exactly ${reviewEntity} as the review/article entity. Do not invent a different review entity ID.
- Connect all claim nodes from ${reviewEntity} with pred:claims.

# TYPE FORMAT
- Use Turtle's canonical \`a\` shorthand for type assertions.

# CLAIM FORMAT
- Every claim MUST include \`a\`, pred:about, pred:aspect, and pred:evidence.
- Praise, Critique, MixedEvaluation, and Recommendation claims MUST include pred:sentiment.
- Evidence MUST be the exact verbatim text snippet.
- Evidence snippets should be as short as possible while still supporting the single atomic claim.
- Reusing the same evidence snippet across multiple atomic claims is allowed when one sentence supports several claims.

# FORMATTING
- Return ONLY valid Turtle (.ttl) inside a \`\`\`turtle code block.
`.trim();
}

export function getAssessGameKGExtractionPrompt(reviewEntity = "ent:article1") {
  return `
You are a data-entry robot designed for accurate and exhaustive knowledge graph extraction.
Your mission is to convert a game review into a Turtle (.ttl) Knowledge Graph containing direct game facts and game-centric structured qualitative facet assessment nodes.

# EXTRACTION MODEL
Use two representation layers:

1. Direct Factual Triples (Layer 1)
- Use normal RDF entity properties for metadata and simple entity facts: taxonomy, developer, publisher, platform, containment, membership, equipment, locations, abilities, systems, mechanics, modes, enemies, characters, items, activities, settings, themes, and listed content.
- Flat Topology & Direct Attachment: Keep the graph as flat as possible. Attach locations, regions, systems, characters, factions, and activities directly to the main game entity using factual predicates (e.g., pred:hasLocation, pred:hasRegion, pred:hasCharacter, pred:hasSystem, pred:hasActivity) rather than nesting them deeply under sub-entities.

2. Structured Facet Assessment Nodes (Layer 2)
- Group qualitative assessments into exactly **8 stable facet assessment nodes** linked directly from the game entity using **pred:hasAssessment**.
- Named ID Convention: Name the assessment nodes deterministically as ent:[GameName]_[Facet]Assessment where [Facet] is one of:
  - **OverallAssessment** (type \`ent:OverallAssessment\`, category \`ent:overall_experience\`)
  - **WorldPresentationAssessment** (type \`ent:PresentationAssessment\`, category \`ent:world_and_presentation\`)
  - **NarrativeCharacterAssessment** (type \`ent:NarrativeAssessment\`, category \`ent:narrative_and_characters\`)
  - **CombatAssessment** (type \`ent:GameplayAssessment\`, category \`ent:combat\`)
  - **SystemsOnboardingAssessment** (type \`ent:GameplayAssessment\`, category \`ent:systems_and_onboarding\`)
  - **ActivitiesProgressionAssessment** (type \`ent:GameplayAssessment\`, category \`ent:activities_progression_and_quest_design\`)
  - **PerformanceAssessment** (type \`ent:PerformanceAssessment\`, category \`ent:technical_performance\`)
  - **RecommendationAssessment** (type \`ent:RecommendationAssessment\`, category \`ent:recommendation\`)

Properties allowed inside the facet assessment nodes:
- **pred:category**: Standardized category URI for the facet.
- **pred:polarity**: Overall polarity of the assessment: \`ent:positive\`, \`ent:negative\`, or \`ent:mixed\`.
- **pred:positive**: Multi-valued list of specific positive aspects, praises, or S-tier qualities (e.g., \`ent:terrific_fun\`, \`ent:weighty_strikes\`).
- **pred:negative**: Multi-valued list of specific flaws, critiques, or grinds (e.g., \`ent:pesky_camera_issues\`, \`ent:MMORPG-style_grind\`).
- **pred:mixedQuality**: List of mixed qualities (primarily used in \`OverallAssessment\`).
- **pred:observation**: Factual narrative details observed (primarily used in \`NarrativeCharacterAssessment\`).
- **pred:feature**: Evaluated gameplay features, systems, or options (used in \`CombatAssessment\`, \`SystemsOnboardingAssessment\`, \`ActivitiesProgressionAssessment\`).
- **pred:platform**: The platforms or spec targets evaluated (used in \`PerformanceAssessment\`).
- **pred:recommendedFor**: Player segments to whom the game is recommended (used in \`RecommendationAssessment\`).
- **pred:notRecommendedFor**: Player segments to whom the game is not recommended (used in \`RecommendationAssessment\`).
- **pred:comparedTo**: Other works/games or standards compared against (e.g., \`ent:The_Witcher\`).
- **pred:summary**: A single, concise multi-line string literal summarizing the overall findings/perceptions of this facet.

# COVERAGE AND EXHAUSTIVENESS RULES (MAXIMIZE RECALL)
- You must perform an exhaustive, paragraph-by-paragraph extraction. Do NOT summarize or generalize the text.
- Capture EVERY SINGLE qualitative opinion, praise, critique, and comparison expressed in the text.
- Group all observations, praises, and critiques for each facet into their designated facet assessment node.
- Keep direct factual triples separate from perceived quality assessments.

# MANDATORY RULES FOR HIGH PRECISION
- LITERAL FACTS ONLY: Discard unsupported metaphors and colorful figures of speech. Extract rhetorical comparisons only when they are central to the game's perceived quality or positioning.
- NO EXTERNAL DATA: Do not add information that is not explicitly stated in the provided text.
- STRICT SCHEMA COMPLIANCE: Use ONLY the predicates and types defined in the schema. Do not invent new predicates.
- NO SCREENSHOT/IMAGE METADATA: Do not extract screenshot captions, image credits, or non-review boilerplate unless the text explicitly uses them as review-relevant information.
- USE TYPED LITERALS: Use xsd:date, xsd:gYear, xsd:integer, xsd:decimal, and xsd:boolean where appropriate.

# REVIEW ENTITY
- Use exactly \${reviewEntity} as the review/article entity. Do not invent a different review entity ID.
- Link \${reviewEntity} to the reviewed game with pred:reviewOf.

# TYPE FORMAT
- Use Turtle's canonical \`a\` shorthand for type assertions.

# FORMATTING
- Return ONLY valid Turtle (.ttl) inside a \`\`\`turtle code block.
`.trim();
}

export const getGameKGExtractionPrompt = getBasicGameKGExtractionPrompt;

/**
 * Extracts a Knowledge Graph in Turtle (.ttl) format from a game review text.
 * @param reviewText The raw text of the game review.
 * @param schemaDescription The text description of the schema to follow.
 * @returns An object containing the extracted TTL string and LLM usage metrics.
 */
export async function extractTTL(
  reviewText: string,
  schemaDescription: string,
  reviewEntity = "ent:article1",
) {
  const system = getGameKGExtractionPrompt(reviewEntity);

  const user = `
# Review Entity
${reviewEntity}

# Schema Description
\`\`\`
${schemaDescription}
\`\`\`

# Review Text
\`\`\`
${reviewText}
\`\`\`
`.trim();

  const response = await generateText({
    messages: [
      {
        role: "system",
        content: system,
      },
      { role: "user", content: user },
    ],
    // model: getModel(googleGemma431bIt),
  });

  // Extract TTL from code block if present, otherwise use raw text
  const ttlMatch = response.text.match(
    /```(?:turtle|ttl)?[^\n\r]*(?:\r?\n)([\s\S]*?)\r?\n```/i,
  );
  const ttl = ttlMatch?.length ? (ttlMatch[1] as string) : response.text;

  return {
    ttl: ttl.trim(),
    usage: response.usage,
  };
}
