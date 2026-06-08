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

未来接入真实模型时，可以替换 `extract` 和 `analyze` 阶段，但保留现有 schema、validation、trace 和 eval。

## 未来 MCP 扩展

当 pipeline 稳定后，可以把核心方法包装成 MCP tools：

- `ingest_news`
- `extract_insights`
- `validate_insights`
- `analyze_daily_trends`
- `generate_report`

MCP 是接口层，不是当前 MVP 的核心。
