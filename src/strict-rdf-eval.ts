import { Parser, type Quad, type Term } from "n3";
import type { EvaluationResult } from "./types";

const ENTITY_PREFIX = "https://game-kg.local/entity/";
const PREDICATE_PREFIX = "https://game-kg.local/predicate/";

function cleanTurtle(ttl: string) {
  let cleaned = ttl.trim();

  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:turtle|ttl)?[^\n\r]*(?:\r?\n|$)/i, "");
    const closingFenceIndex = cleaned.lastIndexOf("```");
    if (closingFenceIndex !== -1) {
      cleaned = cleaned.slice(0, closingFenceIndex);
    }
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
  const parser = new Parser();
  return parser.parse(normalizeTurtle(ttl));
}

function tryTripleSet(ttl: string) {
  try {
    return { triples: toTripleSet(ttl), error: undefined as string | undefined };
  } catch (error) {
    return {
      triples: undefined,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function normalizeEntityId(value: string) {
  return value
    .replace(/^ent:/, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
}

function normalizeNamedNode(value: string) {
  if (value.startsWith(ENTITY_PREFIX)) {
    return `ent:${normalizeEntityId(value.slice(ENTITY_PREFIX.length))}`;
  }

  if (value.startsWith(PREDICATE_PREFIX)) {
    return `pred:${value.slice(PREDICATE_PREFIX.length)}`;
  }

  return value;
}

function normalizeLiteral(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeTerm(term: Term) {
  switch (term.termType) {
    case "NamedNode":
      return normalizeNamedNode(term.value);
    case "Literal": {
      const datatype = term.datatype?.value;
      const language = term.language;
      const suffix = language ? `@${language}` : datatype ? `^^${datatype}` : "";
      return `\"${normalizeLiteral(term.value)}\"${suffix}`;
    }
    case "BlankNode":
      return `_:${term.value}`;
    case "DefaultGraph":
      return "";
    case "Variable":
      return `?${term.value}`;
  }
}

function quadKey(quad: Quad) {
  return [quad.subject, quad.predicate, quad.object]
    .map(normalizeTerm)
    .join("\t");
}

function toTripleSet(ttl: string) {
  return new Set(parseTurtle(ttl).map(quadKey));
}

export function evaluateStrictRdfTriples(
  groundTruthTTL: string,
  generatedTTL: string,
): EvaluationResult {
  const groundTruthResult = tryTripleSet(groundTruthTTL);
  if (!groundTruthResult.triples) {
    return {
      truePositives: 0,
      falsePositives: 0,
      falseNegatives: 0,
      precision: 0,
      recall: 0,
      explanation: `Ground-truth TTL could not be parsed for strict RDF evaluation. Parse error: ${groundTruthResult.error}`,
    };
  }

  const generatedResult = tryTripleSet(generatedTTL);
  if (!generatedResult.triples) {
    return {
      truePositives: 0,
      falsePositives: 0,
      falseNegatives: groundTruthResult.triples.size,
      precision: 0,
      recall: 0,
      explanation: `Generated TTL could not be parsed for strict RDF evaluation, so strict RDF score was set to zero. Parse error: ${generatedResult.error}`,
    };
  }

  const groundTruth = groundTruthResult.triples;
  const generated = generatedResult.triples;

  let truePositives = 0;
  for (const triple of generated) {
    if (groundTruth.has(triple)) truePositives++;
  }

  const falsePositives = generated.size - truePositives;
  const falseNegatives = groundTruth.size - truePositives;

  const precision =
    generated.size > 0 ? truePositives / generated.size : 0;
  const recall =
    groundTruth.size > 0 ? truePositives / groundTruth.size : 0;

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    explanation: `Deterministic RDF set comparison using n3. Compared ${generated.size} generated triples against ${groundTruth.size} ground-truth triples after entity ID and literal whitespace normalization.`,
  };
}
