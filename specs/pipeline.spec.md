# Pipeline Spec

## Stages

1. Ingest raw news from `data/raw/ai-news.sample.json`.
2. Normalize dates, source metadata, language, tags, and duplicate hints.
3. Extract structured insights using the schema contract.
4. Validate extracted records with Zod.
5. Analyze validated records into hotspots, trends, risks, and opportunities.
6. Evaluate output quality with harness metrics.
7. Render Markdown and HTML reports.

## Failure Policy

- Missing optional fields may produce warnings.
- Missing required fields fail schema validation.
- Invalid records are excluded from analysis.
- Metrics must expose validation failures.
