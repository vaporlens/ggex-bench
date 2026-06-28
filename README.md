# ggex-bench

`ggex-bench` is a Bun-based benchmark for extracting RDF/Turtle knowledge graphs from game review text and evaluating model outputs against hand-authored gold graphs.

The default benchmark uses the legacy **claim-node schema**: a model extracts factual triples plus evidence-backed `ent:claimN` nodes from each review. The outputs are scored against the `claimsTtlFile` gold graphs listed in `data/summary.json`.

Quality is measured in two ways:

- **Semantic precision/recall**: an LLM judge matches generated facts to gold facts by meaning.
- **Strict RDF precision/recall**: deterministic exact-triple comparison after basic normalization.

See [`RESULTS.md`](./RESULTS.md) for the current single-pass model leaderboard.

## Related write-ups

- [Progress on gaming knowledge graph extraction LLM benchmark](https://codezen.dev/blog/2026-05-25-vaporlens-ggex-bench-progress/) — explains the initial claim-schema benchmark design, semantic vs strict RDF scoring, and the first single-pass model results.
- [Making ggex-bench schemas less awkward for LLMs](https://codezen.dev/blog/2026-06-06-ggex-bench-refinements/) — discusses why the consolidated 8-facet assessment schema was tested and how it changed recall, malformed TTL rates, and cost.

## Repository layout

- `src/` — extraction, judging, reporting, and utility scripts.
- `src/llm/` — OpenRouter-backed LLM wrapper and model pricing table.
- `data/summary.json` — canonical list of benchmark cases, source URLs, and gold-file names.
- `data/*-claims-gs.ttl` plus `data/gamerant-baldurs-gate-3-review.ttl` — default claim-schema gold graphs referenced by `claimsTtlFile`.
- `data/*-assess.ttl` — experimental consolidated assessment-schema gold graphs referenced by `ttlFile`.
- `results/*.json` — saved judged model outputs used to generate `RESULTS.md`.
- `RESULT_ASSESS.md` — notes from an assessment-schema experiment.

Article text files (`data/*.txt`) are not committed. Generate them from the URLs in `data/summary.json` before running a fresh extraction benchmark. Existing `results/*.json` files are committed, so you can regenerate reports without downloading article text or calling an LLM.

## Requirements

- [Bun](https://bun.com/)
- An OpenRouter API key for extraction and semantic judging

```bash
bun install
cp .env.example .env
# then fill OPENROUTER_API_KEY in .env
```

If you need to download article text with the browser extractor, install Patchright's browser binary if it is not already installed:

```bash
bunx patchright install chromium
```

## Quick start: inspect existing results

Regenerate the leaderboard from committed result files:

```bash
bun run generate-report
```

Summarize one results file:

```bash
bun run summarize-results results/gemini-3-flash-preview.json
```

Calculate extraction-only costs for one results file:

```bash
bun run calculate-extraction-costs results/gemini-3-flash-preview.json
```

## Run a fresh benchmark

Download article text from `data/summary.json`:

```bash
bun run download-article-texts
```

Run extraction and judging with the default OpenRouter model configured in `src/llm/openrouter.ts`:

```bash
bun run benchmark
```

The default run writes `results.json` at the repository root. That file is ignored by Git so local runs do not overwrite the committed leaderboard inputs in `results/`.

Re-run judging for one committed or local results file:

```bash
bun run rejudge results/gemini-3-flash-preview.json
# or force every case:
bun run rejudge results/gemini-3-flash-preview.json --force
```

Type-check the project:

```bash
bun run typecheck
```

## Data and reproducibility notes

- `data/summary.json` is the source of truth for benchmark cases.
- `claimsTtlFile` is used by the default benchmark and rejudge scripts.
- `ttlFile` points to the assessment-schema gold graph for schema-design experiments.
- Gold Turtle files are committed and parseable RDF/Turtle.
- Fresh extraction runs require generated `data/*.txt` article files.
- Published result files include generated TTL, token usage, and judge scores.
- Costs in reports are extraction-only and come from `src/llm/costs.ts`.
- Running extraction or semantic judging calls paid LLM APIs through OpenRouter.

## License

MIT. See [`LICENSE`](./LICENSE).
