# Architecture

DailyInsight is a local TypeScript pipeline with a harness wrapped around every major stage.

## Flow

```text
Ingest -> Normalize -> Extract -> Validate -> Analyze -> Evaluate -> Render
```

The pipeline consumes curated AI news samples and produces structured intelligence plus a daily report. Intermediate artifacts are written to a run directory so results are reproducible and debuggable.

## Design Choices

- TypeScript keeps the implementation readable and easy to debug.
- Zod provides executable schemas and runtime validation for AI-like JSON.
- Markdown specs keep design intent visible in the repository.
- Prompt files are stored outside source code so AI behavior can be reviewed and versioned.
- Next.js is deferred because the MVP is about data and analysis quality.
- MCP is deferred because the tool interface should wrap a stable pipeline, not define it.
