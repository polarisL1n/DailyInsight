# AI Usage

The MVP does not send all raw data to an AI system in one batch. It models a staged AI workflow:

1. Extract structured fields from each item.
2. Validate structured output against a schema.
3. Analyze only validated records.
4. Render the report from structured facts and evidence.

The current implementation uses deterministic extraction to keep the project runnable without API keys. Prompt specs are included for future model-backed execution.

## Error Handling

AI-like outputs must pass schema validation before analysis. Invalid records are marked in validation output and excluded from downstream aggregation unless manually fixed.
