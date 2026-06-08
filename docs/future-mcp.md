# Future MCP Extension

MCP should be added after the pipeline is stable.

Potential tools:

- `ingest_news(sourcePath)`
- `normalize_news(items)`
- `extract_insights(items)`
- `validate_insights(items)`
- `analyze_daily_trends(items)`
- `generate_report(runId)`

The MCP server would call existing pipeline modules rather than reimplementing business logic.
