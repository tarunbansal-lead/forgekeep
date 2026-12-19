import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { loadConfig, requireGitHubToken, requireOpenAIKey } from "../config.js";
import type { ForgekeepConfig } from "../config.js";
import { saveRun } from "../db.js";
import type { RunRecord } from "../db.js";
import { GitHubClient } from "../github.js";
import { ForgekeepModel } from "../model.js";

export interface CommandContext {
  config: ForgekeepConfig;
  model: ForgekeepModel;
  github: GitHubClient;
}

export function createContext(modelOverride?: string): CommandContext {
  const config = loadConfig(process.env, modelOverride);
  return {
    config,
    model: new ForgekeepModel(requireOpenAIKey(config), config.model),
    github: new GitHubClient(requireGitHubToken(config)),
  };
}

export function emitReport(
  config: ForgekeepConfig,
  record: RunRecord,
  outputPath: string | undefined,
): void {
  saveRun(config.dbPath, record);
  if (outputPath) {
    const absolutePath = resolve(outputPath);
    mkdirSync(dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, record.outputMarkdown, "utf8");
    process.stderr.write(`Wrote report to ${absolutePath}\n`);
  }
  process.stdout.write(record.outputMarkdown);
}

export async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  worker: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < values.length) {
      const index = nextIndex;
      nextIndex += 1;
      const value = values[index] as T;
      results[index] = await worker(value, index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, values.length) },
    () => runWorker(),
  );
  await Promise.all(workers);
  return results;
}
