# ggex-bench instructions for coding agents

- Use Bun for all scripts and tooling in ggex-bench.
- Prefer `bun <file>` or `bun run <script>` over Node/npm/yarn/pnpm equivalents.
- Do not commit generated `data/*.txt`, `results.json`, `results-multipass.json`, `out/`, or local backup files unless explicitly asked.
- Keep benchmark result files deterministic JSON with two-space indentation.
- Keep documentation self-contained and understandable to new readers.
