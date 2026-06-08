# Schema Spec

The schema is designed to capture more than summaries. It extracts entities, event types, evidence, impact, sentiment, risks, and opportunities.

## Core Fields

- `title`, `source`, `publishedAt`, and `url` preserve provenance.
- `category` and `eventType` support aggregation.
- `entities` identify companies, models, people, and institutions.
- `keyFacts` and `evidence` ground analysis.
- `impactScore`, `sentiment`, and `riskLevel` support ranking.
- `risks` and `opportunities` make the report decision-oriented.

The executable schema lives in `src/core/schema.ts`.
