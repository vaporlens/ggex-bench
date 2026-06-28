import { Parser, type Quad, type Term } from "n3";
import z from "zod";
import { generateObject, getModel, googleGemini31Pro } from "./llm/index.ts";

interface ExtractedFact {
  id: string;
  subject: string;
  predicate: string;
  object: string;
}

const factMatchSchema = z.object({
  matches: z
    .array(
      z.object({
        generatedFactId: z.string(),
        groundTruthFactId: z.string(),
      }),
    )
    .describe(
      "One-to-one semantic matches between generated KG facts and ground-truth KG facts.",
    ),
  falsePositiveGeneratedFactIds: z
    .array(z.string())
    .describe("Generated fact IDs that do not match any ground-truth fact."),
  falseNegativeGroundTruthFactIds: z
    .array(z.string())
    .describe("Ground-truth fact IDs that are not matched by any generated fact."),
  explanation: z.string().describe("Brief explanation of the semantic KG fact matching."),
});

function cleanTurtle(ttl: string) {
  let cleaned = ttl.trim();

  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:turtle|ttl)?[^\n\r]*(?:\r?\n|$)/i, "");
    const closingFenceIndex = cleaned.lastIndexOf("```");
    if (closingFenceIndex !== -1) cleaned = cleaned.slice(0, closingFenceIndex);
  }

  return cleaned.trim();
}

function ensureCommonPrefixes(ttl: string) {
  const prefixes: string[] = [];

  if (/\bxsd:[A-Za-z_][\w.-]*/.test(ttl) && !/@prefix\s+xsd:/i.test(ttl)) {
    prefixes.push("@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .");
  }
  if (/\brdf:[A-Za-z_][\w.-]*/.test(ttl) && !/@prefix\s+rdf:/i.test(ttl)) {
    prefixes.push("@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .");
  }
  if (/\brdfs:[A-Za-z_][\w.-]*/.test(ttl) && !/@prefix\s+rdfs:/i.test(ttl)) {
    prefixes.push("@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .");
  }
  if (/\bowl:[A-Za-z_][\w.-]*/.test(ttl) && !/@prefix\s+owl:/i.test(ttl)) {
    prefixes.push("@prefix owl: <http://www.w3.org/2002/07/owl#> .");
  }

  return prefixes.length ? `${prefixes.join("\n")}\n${ttl}` : ttl;
}

function normalizeTurtle(ttl: string) {
  return ensureCommonPrefixes(cleanTurtle(ttl));
}

function parseTurtle(ttl: string) {
  return new Parser().parse(normalizeTurtle(ttl));
}

function tryParseTurtle(ttl: string) {
  try {
    return { quads: parseTurtle(ttl), error: undefined as string | undefined };
  } catch (error) {
    return {
      quads: undefined,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function localName(value: string) {
  const hashIndex = value.lastIndexOf("#");
  const slashIndex = value.lastIndexOf("/");
  const colonIndex = value.lastIndexOf(":");
  const index = Math.max(hashIndex, slashIndex, colonIndex);
  return index >= 0 ? value.slice(index + 1) : value;
}

function normalizeId(term: Term) {
  if (term.termType === "NamedNode") return localName(term.value);
  if (term.termType === "BlankNode") return `_:${term.value}`;
  return term.value;
}

function termText(term: Term) {
  if (term.termType === "Literal") return `"${term.value.replace(/\s+/g, " ").trim()}"`;
  return normalizeId(term);
}

function extractFactsFromQuads(quads: Quad[]): ExtractedFact[] {
  return quads.map((quad, index) => ({
    id: `fact${index + 1}`,
    subject: normalizeId(quad.subject),
    predicate: localName(quad.predicate.value),
    object: termText(quad.object),
  }));
}

function extractFacts(ttl: string): ExtractedFact[] {
  return extractFactsFromQuads(parseTurtle(ttl));
}

function tryExtractFacts(ttl: string) {
  const parsed = tryParseTurtle(ttl);
  if (!parsed.quads) return { facts: undefined, error: parsed.error };
  return { facts: extractFactsFromQuads(parsed.quads), error: undefined };
}

function formatFactsForJudge(facts: ExtractedFact[]) {
  return facts
    .map(
      (fact) =>
        `ID: ${fact.id}\nsubject: ${fact.subject}\npredicate: ${fact.predicate}\nobject: ${fact.object}`,
    )
    .join("\n\n");
}

export function countSemanticClaims(ttl: string) {
  return extractFacts(ttl).length;
}

/**
 * Evaluates extraction at semantic KG fact level.
 * The LLM returns fact mappings, while this function enforces one-to-one matching
 * and computes precision/recall deterministically.
 */
export async function evaluateSemanticClaims(
  groundTruthTTL: string,
  generatedTTL: string,
  expectedClaimCount?: number,
) {
  const groundTruthFacts = extractFacts(groundTruthTTL);
  const generatedResult = tryExtractFacts(generatedTTL);
  const denominator = expectedClaimCount ?? groundTruthFacts.length;
  const generatedFacts = generatedResult.facts;
  const groundTruthIds = new Set(groundTruthFacts.map((fact) => fact.id));
  const generatedIds = generatedFacts
    ? new Set(generatedFacts.map((fact) => fact.id))
    : undefined;

  const system = `
You are an LLM Judge evaluating knowledge graph extraction at the semantic KG fact level.
You will receive two lists of subject-predicate-object facts: GROUND TRUTH and GENERATED.

# Task
Return one-to-one semantic matches between GENERATED facts and GROUND TRUTH facts.

# Matching rules
- A generated fact matches a ground-truth fact if it expresses the same factual/evaluative meaning.
- Match facts one-to-one: each generated fact ID can appear in at most one match, and each ground-truth fact ID can appear in at most one match.
- Do not give one generated fact credit for multiple ground-truth facts. If it bundles several facts, pick the single best match only.
- Ignore minor entity naming differences and literal-vs-entity representation differences when the meaning is the same.
- For qualitative assessment triples (e.g. predicates like positive, negative, mixedQuality, feature, observation, comparedTo, recommendedFor, notRecommendedFor under [Facet]Assessment subjects), look at the semantic intent of the objects. If the generated qualitative concept (e.g., ent:magnificent_iron_sword or ent:highly_durable_shield) represents the same qualitative appraisal or described set-piece/feature as the ground-truth concept (e.g., ent:exquisite_sword or ent:magical_shield), they must be counted as a semantic match.
- Evaluate the whole KG, including ordinary metadata/entity properties and qualitative assessment facts.
- If the generated TTL is malformed, still evaluate it semantically from the raw TTL text and infer generated fact IDs from the text.
- falsePositiveGeneratedFactIds must contain every generated fact ID not used in matches.
- falseNegativeGroundTruthFactIds must contain every ground-truth fact ID not used in matches.
`.trim();

  const generatedSection = generatedFacts
    ? `# Generated Facts (${generatedFacts.length})\n${formatFactsForJudge(generatedFacts)}`
    : `# Generated TTL (malformed; parse error: ${generatedResult.error})\n${generatedTTL}`;

  const user = `
# Ground Truth Facts (${groundTruthFacts.length})
${formatFactsForJudge(groundTruthFacts)}

${generatedSection}
`.trim();

  const response = await generateObject({
    system,
    schema: factMatchSchema,
    schemaName: "SemanticKgFactMatchResult",
    schemaDescription: "One-to-one semantic KG fact matches for KG extraction evaluation.",
    messages: [{ role: "user", content: user }],
    model: getModel(googleGemini31Pro),
  });

  const usedGeneratedIds = new Set<string>();
  const usedGroundTruthIds = new Set<string>();
  const matches: Array<{ generatedFactId: string; groundTruthFactId: string }> = [];

  for (const match of response.matches) {
    if (generatedIds && !generatedIds.has(match.generatedFactId)) continue;
    if (!groundTruthIds.has(match.groundTruthFactId)) continue;
    if (usedGeneratedIds.has(match.generatedFactId)) continue;
    if (usedGroundTruthIds.has(match.groundTruthFactId)) continue;

    usedGeneratedIds.add(match.generatedFactId);
    usedGroundTruthIds.add(match.groundTruthFactId);
    matches.push(match);
  }

  const truePositives = matches.length;
  const falsePositives = generatedFacts
    ? generatedFacts.length - truePositives
    : response.falsePositiveGeneratedFactIds.filter((id) => !usedGeneratedIds.has(id)).length;
  const falseNegatives = groundTruthFacts.length - truePositives;

  const generatedFactCount = generatedFacts?.length ?? truePositives + falsePositives;
  const precision = generatedFactCount > 0 ? truePositives / generatedFactCount : 0;
  const recall = denominator > 0 ? Math.min(1, truePositives / denominator) : 0;
  const explanation = generatedFacts
    ? response.explanation
    : `Generated TTL could not be parsed, so semantic evaluation was run against raw TTL text. Parse error: ${generatedResult.error}\n\n${response.explanation}`;

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    explanation,
    usage: response.usage,
    matches,
  };
}

// Backwards-compatible default: semantic KG fact evaluation.
export const evaluateExtraction = evaluateSemanticClaims;
