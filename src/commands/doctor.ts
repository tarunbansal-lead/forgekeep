import { loadConfig } from "../config.js";
import { errorMessage } from "../errors.js";
import { getGitRoot, getOriginRepo, getOriginUrl } from "../git.js";
import { GitHubClient } from "../github.js";
import { ForgekeepModel } from "../model.js";
import { renderDoctor } from "../render.js";
import type { DoctorCheck } from "../types.js";

function nodeMajor(version: string): number {
  const match = /^v(\d+)\./.exec(version);
  return match?.[1] ? Number(match[1]) : 0;
}

export async function runDoctor(): Promise<number> {
  const checks: DoctorCheck[] = [];
  const major = nodeMajor(process.version);
  checks.push({
    label: "Node.js",
    status: major >= 22 ? "ok" : "fail",
    detail:
      major >= 22
        ? `${process.version} detected.`
        : `${process.version} detected. Install Node.js 22 or newer.`,
    required: true,
  });

  let config;
  try {
    config = loadConfig();
    checks.push({
      label: "Config",
      status: config.warnings.length > 0 ? "warn" : "ok",
      detail: config.configFileExists
        ? `Loaded ${config.configPath}. Model: ${config.model}.${config.warnings.length ? ` ${config.warnings.join(" ")}` : ""}`
        : `No config file at ${config.configPath}. Environment variables will be used. Model: ${config.model}.`,
      required: true,
    });
  } catch (error) {
    checks.push({
      label: "Config",
      status: "fail",
      detail: errorMessage(error),
      required: true,
    });
    process.stdout.write(renderDoctor(checks));
    return 1;
  }

  if (!config.openaiApiKey) {
    checks.push({
      label: "OpenAI",
      status: "fail",
      detail:
        "Missing API key. Set OPENAI_API_KEY or add openaiApiKey to ~/.forgekeep/config.json.",
      required: true,
    });
  } else {
    try {
      const model = new ForgekeepModel(config.openaiApiKey, config.model);
      const modelId = await model.check();
      checks.push({
        label: "OpenAI",
        status: "ok",
        detail: `API key works and model ${modelId} is available.`,
        required: true,
      });
    } catch (error) {
      checks.push({
        label: "OpenAI",
        status: "fail",
        detail: `${errorMessage(error)} Check OPENAI_API_KEY and the configured model name.`,
        required: true,
      });
    }
  }

  if (!config.githubToken) {
    checks.push({
      label: "GitHub",
      status: "fail",
      detail:
        "Missing token. Set GITHUB_TOKEN or add githubToken to ~/.forgekeep/config.json.",
      required: true,
    });
  } else {
    try {
      const github = new GitHubClient(config.githubToken);
      const login = await github.getAuthenticatedUser();
      checks.push({
        label: "GitHub",
        status: "ok",
        detail: `Token works for @${login}. Use a read-only token where possible.`,
        required: true,
      });
    } catch (error) {
      checks.push({
        label: "GitHub",
        status: "fail",
        detail: `${errorMessage(error)} Check GITHUB_TOKEN and its read permissions.`,
        required: true,
      });
    }
  }

  const root = await getGitRoot();
  if (!root) {
    checks.push({
      label: "Git repository",
      status: "warn",
      detail:
        "Current directory is not a git repository. Pass --repo owner/name for triage and review, and run release inside a clone.",
      required: false,
    });
  } else {
    const origin = await getOriginUrl(root);
    const repo = await getOriginRepo(root);
    checks.push({
      label: "Git repository",
      status: repo ? "ok" : "warn",
      detail: repo
        ? `Origin points to GitHub repository ${repo.slug}.`
        : origin
          ? "Origin exists, but it does not look like a public github.com repository. Pass --repo owner/name when needed."
          : "Repository has no origin remote. Pass --repo owner/name when needed.",
      required: false,
    });
  }

  checks.push({
    label: "Local history",
    status: "ok",
    detail: `Run history will be stored in ${config.dbPath}.`,
    required: false,
  });

  process.stdout.write(renderDoctor(checks));
  return checks.some((check) => check.required && check.status === "fail") ? 1 : 0;
}
