import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { ForgekeepError } from "./errors.js";
import { isRecord, parseJsonUnknown } from "./json.js";

export const DEFAULT_MODEL = "gpt-5.4-mini";

export interface ForgekeepConfig {
  openaiApiKey?: string;
  model: string;
  githubToken?: string;
  configDir: string;
  configPath: string;
  dbPath: string;
  configFileExists: boolean;
  warnings: string[];
}

interface FileConfig {
  openaiApiKey?: string | undefined;
  model?: string | undefined;
  githubToken?: string | undefined;
}

function optionalString(
  record: Record<string, unknown>,
  field: keyof FileConfig,
  configPath: string,
): string | undefined {
  const value = record[field];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim() === "") {
    throw new ForgekeepError(
      `Config field "${field}" in ${configPath} must be a non-empty string.`,
    );
  }
  return value.trim();
}

export function forgekeepHome(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.FORGEKEEP_HOME?.trim();
  return override ? override : join(homedir(), ".forgekeep");
}

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  modelOverride?: string,
): ForgekeepConfig {
  const configDir = forgekeepHome(env);
  const configPath = join(configDir, "config.json");
  const dbPath = join(configDir, "forgekeep.db");
  const warnings: string[] = [];
  let fileConfig: FileConfig = {};
  const configFileExists = existsSync(configPath);

  if (configFileExists) {
    let parsed: unknown;
    try {
      parsed = parseJsonUnknown(readFileSync(configPath, "utf8"));
    } catch {
      throw new ForgekeepError(
        `Could not parse ${configPath}. Fix the JSON or remove the file and use environment variables.`,
      );
    }
    if (!isRecord(parsed)) {
      throw new ForgekeepError(`${configPath} must contain a JSON object.`);
    }
    fileConfig = {
      openaiApiKey: optionalString(parsed, "openaiApiKey", configPath),
      model: optionalString(parsed, "model", configPath),
      githubToken: optionalString(parsed, "githubToken", configPath),
    };

    if (process.platform !== "win32") {
      const mode = statSync(configPath).mode & 0o777;
      if ((mode & 0o077) !== 0) {
        warnings.push(
          `${configPath} is readable by other users. Run chmod 600 ${configPath}.`,
        );
      }
    }
  }

  const openaiApiKey = env.OPENAI_API_KEY?.trim() || fileConfig.openaiApiKey;
  const githubToken = env.GITHUB_TOKEN?.trim() || fileConfig.githubToken;
  const model =
    modelOverride?.trim() ||
    env.FORGEKEEP_MODEL?.trim() ||
    env.OPENAI_MODEL?.trim() ||
    fileConfig.model ||
    DEFAULT_MODEL;

  const config: ForgekeepConfig = {
    model,
    configDir,
    configPath,
    dbPath,
    configFileExists,
    warnings,
  };
  if (openaiApiKey) {
    config.openaiApiKey = openaiApiKey;
  }
  if (githubToken) {
    config.githubToken = githubToken;
  }
  return config;
}

export function requireOpenAIKey(config: ForgekeepConfig): string {
  if (!config.openaiApiKey) {
    throw new ForgekeepError(
      "Missing OpenAI API key. Set OPENAI_API_KEY or add openaiApiKey to ~/.forgekeep/config.json.",
    );
  }
  return config.openaiApiKey;
}

export function requireGitHubToken(config: ForgekeepConfig): string {
  if (!config.githubToken) {
    throw new ForgekeepError(
      "Missing GitHub token. Set GITHUB_TOKEN or add githubToken to ~/.forgekeep/config.json.",
    );
  }
  return config.githubToken;
}
