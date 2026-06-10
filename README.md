# DailyInsight

DailyInsight 是一个轻量级 AI 舆情分析日报系统。它把 AI 相关新闻从原始文本转成结构化数据，再经过校验、聚合分析、质量评估，最终生成中文日报和网页报告。

本项目的 MVP 选择 **TypeScript + CLI Pipeline + Harness Engineering**，暂不优先做 Next.js 或 MCP。原因是这道任务的核心不是页面框架，而是数据来源、结构化抽取、AI 使用方式、校验逻辑、分析过程和可复现交付物。

## 产出内容

- 结构化 AI 新闻洞察 JSON
- 中文 Markdown 日报
- 中文 HTML 网页报告
- 内嵌可视化图表
- 可复现的 harness run，包括 trace 和 metrics

## 如何运行

```bash
npm install
npm run demo
npm test
npm run eval
```

主要输出文件：

- `output/structured-insights.sample.json`
- `output/daily-report.sample.md`
- `output/daily-report.sample.html`
- `harness/runs/2026-06-08.sample/trace.json`
- `harness/runs/2026-06-08.sample/metrics.json`

## 接入真实数据

项目支持通过 Tavily 拉取近期真实 AI 新闻候选数据：

```bash
cp .env.example .env
# 编辑 .env，填入 TAVILY_API_KEY
npm run ingest:live
npm run demo:live
```

可选环境变量：

```bash
NEWS_LIMIT=20
TAVILY_DAYS=7
```

live 模式会生成：

- `data/raw/ai-news.live.json`
- `data/processed/structured.live.json`
- `output/structured-insights.live.json`
- `output/daily-report.live.md`
- `output/daily-report.live.html`

Tavily 只负责搜索和正文抽取，后续结构化、校验、分析、评估和报告生成仍然走项目自己的 harness。

## 接入 OpenRouter / Claude Fable

项目支持通过 OpenRouter 调用 `~anthropic/claude-fable-latest` 进行结构化抽取和聚合分析。默认关闭，避免没有 key 时影响本地 demo。

在 `.env` 中设置：

```bash
OPENROUTER_API_KEY=sk-or-你的-key
USE_LLM=true
USE_LLM_EXTRACT=false
LLM_PROVIDER=openrouter
OPENROUTER_MODEL=~anthropic/claude-fable-latest
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
```

然后运行：

```bash
npm run demo
# 或者配合 Tavily live 数据
npm run ingest:live
npm run demo:live
```

默认情况下，OpenRouter 主要用于逐条新闻理解和日报撰写；结构化抽取仍使用 deterministic 逻辑，减少慢调用和 schema fallback。若希望连抽取阶段也交给模型，可以设置 `USE_LLM_EXTRACT=true`。OpenRouter 输出仍然会经过 Zod Schema 校验；如果模型输出不符合结构化契约，系统会回退到 deterministic 结果，保证 pipeline 可跑通。

如果需要切回 DeepSeek，可以设置：

```bash
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-你的-key
```

## 系统架构

```text
data/raw/ai-news.sample.json
  -> src/stages/ingest.ts
  -> src/stages/normalize.ts
  -> src/stages/extract.ts
  -> src/core/validation.ts
  -> src/stages/analyze.ts
  -> src/harness/metrics.ts
  -> src/stages/render.ts
```

每个阶段都会在 `harness/runs/2026-06-08.sample/` 下留下中间产物，因此可以复现、调试和审计完整生成过程。

## Harness Engineering 设计

DailyInsight 不是一次性摘要生成器，而是一个轻量 AI workflow harness：

- specs 描述产品目标、流程契约、Schema 设计和质量标准
- Zod schema 约束结构化输出
- prompt 文件记录未来接入模型时的 AI 行为规范
- trace 记录每个阶段的输入、输出、耗时和错误
- metrics 量化 Schema 通过率、来源覆盖率、证据覆盖率、类别多样性和报告完整度
- eval 检查生成结果是否符合质量阈值

## AI 使用方式

当前 MVP 为了便于本地运行，使用确定性抽取逻辑模拟 AI 结构化处理，不依赖 API key。整体设计仍然保留真实 AI 工作流：

1. 对每条新闻单独抽取结构化字段
2. 用 Schema 校验结构化结果
3. 只基于通过校验的数据做聚合分析
4. 根据结构化事实和证据生成中文日报

接入真实模型时，模型只替换 `extract` 和 `analyze` 阶段，现有 schema、validation、trace 和 eval 会继续约束输出质量。

## 未来 MCP 扩展

当 pipeline 稳定后，可以把核心方法包装成 MCP tools：

- `ingest_news`
- `extract_insights`
- `validate_insights`
- `analyze_daily_trends`
- `generate_report`

MCP 是接口层，不是当前 MVP 的核心。
