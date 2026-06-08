# Harness Design

The harness makes AI workflow behavior observable, testable, and reproducible.

## Run Artifacts

Each run writes:

- raw input
- normalized input
- extracted insights
- validated insights
- analysis output
- final reports
- metrics
- trace records

## Trace

Trace records include stage name, item counts, warnings, errors, and duration. This helps explain how the report was produced.

## Metrics

Metrics are intentionally simple and deterministic:

- schema validity
- source coverage
- evidence coverage
- category diversity
- risk/opportunity coverage
- report completeness

These metrics are not a substitute for human judgment, but they make quality regressions visible.
