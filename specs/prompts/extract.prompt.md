# Extract Prompt

Extract one AI news item into the structured insight schema.

Rules:

- Use only facts present in the input item.
- Do not invent companies, model names, dates, or claims.
- Return valid JSON matching the schema.
- Include evidence snippets for every key judgment.
- Prefer `neutral` sentiment unless the item clearly implies positive, negative, or mixed impact.
