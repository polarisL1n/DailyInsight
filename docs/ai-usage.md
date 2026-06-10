# AI Usage

The MVP does not send all raw data to an AI system in one batch. It models a staged AI workflow:

1. Extract structured fields from each item.
2. Validate structured output against a schema.
3. Analyze only validated records.
4. Render the report from structured facts and evidence.

The current implementation uses deterministic extraction to keep the project runnable without API keys. Prompt specs are included for future model-backed execution.

Tavily integration is limited to retrieval. It does not generate the final report and does not replace schema validation.

OpenRouter can be enabled with `USE_LLM=true`, `LLM_PROVIDER=openrouter`, and `OPENROUTER_API_KEY`. The default model is `~anthropic/claude-fable-latest` with reasoning enabled. Model output is still validated with Zod, and invalid LLM output falls back to deterministic extraction so the pipeline remains reproducible.

DeepSeek remains available as an optional provider with `LLM_PROVIDER=deepseek`.

## Error Handling

AI-like outputs must pass schema validation before analysis. Invalid records are marked in validation output and excluded from downstream aggregation unless manually fixed.
