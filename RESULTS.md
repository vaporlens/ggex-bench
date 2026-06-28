# ggex-bench results

In ggex-bench, each model was asked to extract a knowledge graph in a single prompt and single pass. No retries, repair passes, or iterative refinement were included in the extraction results.

Testing compares each extracted graph against expected data in two ways: semantic precision/recall is judged by an LLM for meaning-level matches, while strict RDF precision/recall checks exact RDF triples. The main limitation is that semantic scoring currently relies on a single LLM judge, so judge bias or mistakes can affect those numbers.

Costs and token counts are **extraction-only** and are calculated from each model's extraction token usage and listed token pricing.

## Related write-ups

- [Progress on gaming knowledge graph extraction LLM benchmark](https://codezen.dev/blog/2026-05-25-vaporlens-ggex-bench-progress/) explains the initial claim-schema setup, semantic vs strict RDF scoring, and the first single-pass model results.
- [Making ggex-bench schemas less awkward for LLMs](https://codezen.dev/blog/2026-06-06-ggex-bench-refinements/) explains the later assessment-schema experiment and why schema shape affected recall, malformed TTLs, and cost.

## Overview

Malformed TTLs = outputs that were empty or could not be parsed as Turtle/RDF.

| Model | Malformed TTLs | Sem P | Sem R | Tokens | Cost |
|---|---:|---:|---:|---:|---:|
| mistral-medium-2508 | 1 | 71.5% | 47.6% | 222,399 | $0.287894 |
| gpt-5.4-mini | 0 | 74.2% | 43.6% | 724,692 | $2.911081 |
| step-3.5-flash | 14 | 77.0% | 41.4% | 486,853 | $0.126699 |
| qwen3.6-plus | 6 | 90.4% | 37.7% | 376,547 | $0.578913 |
| deepseek-v4-pro | 2 | 75.3% | 36.0% | 452,258 | $0.351299 |
| gemini-3.5-flash | 1 | 89.6% | 35.5% | 409,854 | $2.972166 |
| minimax-m2.7 | 6 | 82.4% | 34.1% | 194,485 | $0.147587 |
| gemini-3.1-pro | 0 | 90.0% | 32.5% | 312,362 | $2.792984 |
| gemini-3-flash-preview | 0 | 91.8% | 30.8% | 199,483 | $0.359609 |
| gemma-4-31b-it | 4 | 90.4% | 30.4% | 198,741 | $0.049503 |
| glm-5.1 | 7 | 74.2% | 29.0% | 374,653 | $0.956890 |
| deepseek-v4-flash | 8 | 86.6% | 28.7% | 317,606 | $0.060293 |
| mimo-v2-flash | 15 | 88.9% | 27.8% | 164,658 | $0.030552 |
| grok-4.3 | 6 | 92.8% | 17.2% | 134,666 | $0.220005 |

## Quality summary

| Rank | Model | Cases | Malformed TTLs | Semantic Precision | Semantic Recall | Strict RDF Precision | Strict RDF Recall |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | mistral-medium-2508 | 20 | 1 | 71.5% | 47.6% | 20.5% | 13.5% |
| 2 | gpt-5.4-mini | 20 | 0 | 74.2% | 43.6% | 27.9% | 17.1% |
| 3 | step-3.5-flash | 20 | 14 | 77.0% | 41.4% | 9.0% | 5.1% |
| 4 | qwen3.6-plus | 20 | 6 | 90.4% | 37.7% | 19.8% | 7.8% |
| 5 | deepseek-v4-pro | 20 | 2 | 75.3% | 36.0% | 23.8% | 11.6% |
| 6 | gemini-3.5-flash | 20 | 1 | 89.6% | 35.5% | 26.2% | 10.2% |
| 7 | minimax-m2.7 | 20 | 6 | 82.4% | 34.1% | 17.7% | 7.1% |
| 8 | gemini-3.1-pro | 20 | 0 | 90.0% | 32.5% | 27.3% | 9.9% |
| 9 | gemini-3-flash-preview | 20 | 0 | 91.8% | 30.8% | 28.8% | 9.5% |
| 10 | gemma-4-31b-it | 20 | 4 | 90.4% | 30.4% | 23.7% | 8.1% |
| 11 | glm-5.1 | 20 | 7 | 74.2% | 29.0% | 19.1% | 9.1% |
| 12 | deepseek-v4-flash | 20 | 8 | 86.6% | 28.7% | 18.7% | 7.4% |
| 13 | mimo-v2-flash | 20 | 15 | 88.9% | 27.8% | 8.7% | 2.9% |
| 14 | grok-4.3 | 20 | 6 | 92.8% | 17.2% | 22.1% | 4.2% |

## Extraction token usage

| Model | Input tokens | Output tokens | Reasoning tokens | Total tokens |
|---|---:|---:|---:|---:|
| mistral-medium-2508 | 98,065 | 124,334 | 0 | 222,399 |
| gpt-5.4-mini | 93,342 | 631,350 | 542,887 | 724,692 |
| step-3.5-flash | 96,783 | 390,070 | 93,096 | 486,853 |
| qwen3.6-plus | 95,602 | 280,945 | 202,301 | 376,547 |
| deepseek-v4-pro | 96,932 | 355,326 | 271,239 | 452,258 |
| gemini-3.5-flash | 95,536 | 314,318 | 239,821 | 409,854 |
| minimax-m2.7 | 93,154 | 101,331 | 28,096 | 194,485 |
| gemini-3.1-pro | 95,536 | 216,826 | 151,513 | 312,362 |
| gemini-3-flash-preview | 95,536 | 103,947 | 47,725 | 199,483 |
| gemma-4-31b-it | 96,125 | 102,616 | 38,753 | 198,741 |
| glm-5.1 | 93,829 | 280,824 | 200,587 | 374,653 |
| deepseek-v4-flash | 96,879 | 220,727 | 148,631 | 317,606 |
| mimo-v2-flash | 94,226 | 70,432 | 0 | 164,658 |
| grok-4.3 | 93,328 | 41,338 | 10,705 | 134,666 |

## Extraction costs

| Model | Cost model | Extraction input tokens | Extraction output tokens | Input cost | Output cost | Total cost |
|---|---|---:|---:|---:|---:|---:|
| mimo-v2-flash | xiaomi/mimo-v2-flash | 94,226 | 70,432 | $0.009423 | $0.021130 | $0.030552 |
| gemma-4-31b-it | google/gemma-4-31b-it | 96,125 | 102,616 | $0.011535 | $0.037968 | $0.049503 |
| deepseek-v4-flash | deepseek/deepseek-v4-flash | 96,879 | 220,727 | $0.010850 | $0.049443 | $0.060293 |
| step-3.5-flash | stepfun/step-3.5-flash | 96,783 | 390,070 | $0.009678 | $0.117021 | $0.126699 |
| minimax-m2.7 | minimax/minimax-m2.7 | 93,154 | 101,331 | $0.025990 | $0.121597 | $0.147587 |
| grok-4.3 | x-ai/grok-4.3 | 93,328 | 41,338 | $0.116660 | $0.103345 | $0.220005 |
| mistral-medium-2508 | mistralai/mistral-medium-3.1 | 98,065 | 124,334 | $0.039226 | $0.248668 | $0.287894 |
| deepseek-v4-pro | deepseek/deepseek-v4-pro | 96,932 | 355,326 | $0.042165 | $0.309134 | $0.351299 |
| gemini-3-flash-preview | google/gemini-3-flash-preview | 95,536 | 103,947 | $0.047768 | $0.311841 | $0.359609 |
| qwen3.6-plus | qwen/qwen3.6-plus | 95,602 | 280,945 | $0.031071 | $0.547843 | $0.578913 |
| glm-5.1 | z-ai/glm-5.1 | 93,829 | 280,824 | $0.091952 | $0.864938 | $0.956890 |
| gemini-3.1-pro | google/gemini-3.1-pro-preview | 95,536 | 216,826 | $0.191072 | $2.601912 | $2.792984 |
| gpt-5.4-mini | openai/gpt-5.4-mini | 93,342 | 631,350 | $0.070006 | $2.841075 | $2.911081 |
| gemini-3.5-flash | google/gemini-3.5-flash | 95,536 | 314,318 | $0.143304 | $2.828862 | $2.972166 |

## Highlights

- Best semantic recall: **mistral-medium-2508** (47.6%).
- Best strict RDF recall: **gpt-5.4-mini** (17.1%).
- Lowest extraction cost: **mimo-v2-flash** ($0.030552).
- Models with malformed TTLs: deepseek-v4-flash (8), deepseek-v4-pro (2), gemini-3.5-flash (1), gemma-4-31b-it (4), glm-5.1 (7), grok-4.3 (6), mimo-v2-flash (15), minimax-m2.7 (6), mistral-medium-2508 (1), qwen3.6-plus (6), step-3.5-flash (14).
