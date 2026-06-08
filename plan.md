# DailyInsight Implementation Plan

DailyInsight is implemented as a TypeScript-based, spec-first AI workflow harness for generating daily AI industry insight reports. The MVP focuses on a reproducible local pipeline rather than a Next.js dashboard or MCP server.

## Architecture

- Markdown specs describe product goals, pipeline contracts, schema rationale, and quality standards.
- Zod schemas enforce runtime contracts for raw news, structured insights, analysis, metrics, and trace records.
- Prompt files define versioned AI behavior for future model-backed extraction and analysis.
- Harness runs preserve intermediate artifacts, metrics, and traces for reproducibility.
- Unit tests validate deterministic code paths; eval scripts validate AI-output quality expectations.

## Pipeline

```text
raw news -> normalize -> extract -> validate -> analyze -> evaluate -> render
```

The first implementation uses deterministic extraction and analysis so the project runs without API keys. The prompts and specs are still included as executable design constraints for replacing deterministic stages with model calls later.

## Commands

- `npm run demo`: run the sample pipeline and write artifacts.
- `npm test`: run unit tests.
- `npm run eval`: evaluate the generated sample run.
- `npm run typecheck`: run TypeScript checks.

## Deferred Work

- Next.js dashboard: deferred until the report needs interactive browsing.
- MCP server: deferred until the core pipeline methods are stable enough to expose as tools.
