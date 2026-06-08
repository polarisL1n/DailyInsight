import type { Trace, TraceStage } from "../core/schema.js";

export type TraceRecorder = {
  runId: string;
  stages: TraceStage[];
};

export function createTrace(runId: string): TraceRecorder {
  return { runId, stages: [] };
}

export async function recordStage<T>(
  trace: TraceRecorder,
  name: string,
  inputCount: number,
  execute: () => Promise<{ output: T; outputCount: number; warnings?: string[]; errors?: string[] }>
): Promise<T> {
  const started = new Date();
  const result = await execute();
  const completed = new Date();

  trace.stages.push({
    name,
    startedAt: started.toISOString(),
    completedAt: completed.toISOString(),
    durationMs: completed.getTime() - started.getTime(),
    inputCount,
    outputCount: result.outputCount,
    warnings: result.warnings ?? [],
    errors: result.errors ?? []
  });

  return result.output;
}

export function finalizeTrace(trace: TraceRecorder): Trace {
  return {
    runId: trace.runId,
    stages: trace.stages
  };
}
