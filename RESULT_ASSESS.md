# ggex-bench assessment-schema experiment

This note compares the legacy ggex-bench claim-node schema against a newer consolidated **8-facet assessment schema** on the same 20 game-review dataset.

The current main leaderboard in [`RESULTS.md`](./RESULTS.md) reports single-pass extraction against the committed result files. This file is a smaller schema-design comparison retained for context.

For the narrative write-up behind this experiment, see [Making ggex-bench schemas less awkward for LLMs](https://codezen.dev/blog/2026-06-06-ggex-bench-refinements/).

All metrics below are extraction-only: costs and token counts exclude judge calls.

## Performance comparison

| Run / Model | Malformed TTLs | Semantic Precision | Semantic Recall | Strict RDF Precision | Strict RDF Recall | Extraction Cost |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gemini-3-flash-preview` baseline claims schema | 0 | 91.80% | 30.80% | 28.80% | 9.50% | $0.3596¹ |
| `gemini-3-flash` consolidated assessment schema | 0 | **93.69%** | **41.40%** | **31.27%** | **14.05%** | **$0.2751¹** |
| `deepseek-v4-flash` baseline claims schema | 8 | 86.59% | 28.67% | 18.70% | 7.36% | $0.0603² |
| `deepseek-v4-flash` consolidated assessment schema | 1 | 76.90% | **44.86%** | **26.70%** | **15.82%** | **$0.0384²** |

¹ Gemini 3 Flash pricing used here: $0.50/M input tokens and $3.00/M output tokens.  
² DeepSeek v4 Flash pricing used here: $0.07/M input tokens and $0.21/M output tokens.

## Schema shape comparison

### Legacy claims-based schema

The legacy format represents qualitative review evaluations as separate claim nodes. This preserves verbatim evidence well, but can fragment multiple comments about the same facet across many nodes.

```turtle
ent:article1 pred:claims ent:claim1 .

ent:claim1 a ent:Praise ;
    pred:about ent:Dead_as_Disco ;
    pred:aspect ent:combat ;
    pred:sentiment ent:positive ;
    pred:evidence "Combat is spectacular and flow-state inducing." .

ent:article1 pred:claims ent:claim2 .

ent:claim2 a ent:Critique ;
    pred:about ent:Dead_as_Disco ;
    pred:aspect ent:combat ;
    pred:sentiment ent:negative ;
    pred:evidence "The camera lags slightly behind the action." .
```

### Consolidated 8-facet assessment schema

The assessment format groups qualitative observations about a game facet into one stable facet node. It trades exact evidence provenance for a more compact graph that is easier to compare structurally.

```turtle
ent:Dead_as_Disco pred:hasAssessment ent:Dead_as_Disco_CombatAssessment .

ent:Dead_as_Disco_CombatAssessment a ent:GameplayAssessment ;
    pred:category ent:combat ;
    pred:polarity ent:mixed ;
    pred:positive ent:spectacular_combat, ent:addictive_flow_state ;
    pred:negative ent:camera_delay ;
    pred:comparedTo ent:Devil_May_Cry ;
    pred:summary "Combat is perceived as spectacular, flow-state inducing, and comparable to Devil May Cry, though slightly held back by minor camera delay." .
```
