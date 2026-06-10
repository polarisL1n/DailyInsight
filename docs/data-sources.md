# Data Sources

The MVP includes a manually curated sample dataset from AI-related sources such as official company blogs, release notes, technology media, and policy coverage.

For real data, the project can use Tavily as a search and extraction provider:

```bash
export TAVILY_API_KEY=tvly-...
npm run ingest:live
npm run demo:live
```

Live ingest writes `data/raw/ai-news.live.json`. Tavily is only used to collect candidate articles and page content; the project's own schema, validation, metrics, and report renderer still control the analysis workflow.

Source selection favors:

- relevance to AI industry trends
- availability of title, summary, source, URL, and publication date
- diversity across model releases, research, policy, enterprise adoption, funding, and infrastructure
- enough evidence to support structured extraction

The dataset is intentionally static for the MVP so the harness can be reproduced reliably.
