import { ForgekeepError } from "../errors.js";
import { resolveRepo } from "../git.js";
import {
  triageSchema,
  validateTriageResult,
} from "../model.js";
import { redactSecrets, truncateText } from "../redact.js";
import { renderTriage } from "../render.js";
import type { IssueSummary, TriageItem, TriageResult } from "../types.js";
import { createContext, emitReport, mapWithConcurrency } from "./common.js";

export interface TriageOptions {
  repo?: string;
  limit: number;
  output?: string;
  model?: string;
}

function buildPrompt(
  repoSlug: string,
  issue: IssueSummary,
  duplicateCandidates: IssueSummary[],
  availableLabels: string[],
): string {
  return [
    `Triage one open GitHub issue for ${repoSlug}.`,
    "",
    "Rules:",
    "- Choose the closest kind and priority from the schema.",
    "- needs should list concrete information or maintainer actions still required. Use an empty array when none.",
    "- duplicateOf may only be one of the duplicate candidate numbers below, or null.",
    "- labels may only come from the available label list below. Use an empty array when none fit.",
    "- reply should be a short, kind, specific draft a maintainer can edit. Ask for missing details when needed. Do not promise a fix or a date.",
    "",
    `Issue #${issue.number}: ${redactSecrets(issue.title)}`,
    `Current labels: ${issue.labels.length ? issue.labels.join(", ") : "none"}`,
    "Issue body:",
    truncateText(redactSecrets(issue.body || "(No body provided.)"), 8000),
    "",
    "Duplicate candidates, most recently updated first:",
    ...duplicateCandidates.map(
      (candidate) => `- #${candidate.number}: ${redactSecrets(candidate.title)}`,
    ),
    "",
    `Available labels: ${availableLabels.length ? availableLabels.join(", ") : "none"}`,
  ].join("\n");
}

function cleanResult(
  result: TriageResult,
  issue: IssueSummary,
  duplicateCandidates: IssueSummary[],
  availableLabels: string[],
): TriageResult {
  const candidateNumbers = new Set(
    duplicateCandidates.map((candidate) => candidate.number),
  );
  const labelByLower = new Map(
    availableLabels.map((label) => [label.toLowerCase(), label]),
  );
  const labels = [
    ...new Set(
      result.labels
        .map((label) => labelByLower.get(label.toLowerCase()))
        .filter((label): label is string => Boolean(label)),
    ),
  ];

  return {
    ...result,
    duplicateOf:
      result.duplicateOf !== null &&
      result.duplicateOf !== issue.number &&
      candidateNumbers.has(result.duplicateOf)
        ? result.duplicateOf
        : null,
    labels,
    needs: result.needs.map((need) => need.trim()).filter(Boolean),
    reply: result.reply.trim(),
  };
}

export async function runTriage(options: TriageOptions): Promise<number> {
  if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 50) {
    throw new ForgekeepError("--limit must be an integer from 1 to 50.");
  }

  const repo = await resolveRepo(options.repo);
  const context = createContext(options.model);
  const wanted = Math.max(options.limit, 16);
  const [pool, availableLabels] = await Promise.all([
    context.github.listOpenIssues(repo, wanted),
    context.github.listLabels(repo),
  ]);
  const issues = pool.slice(0, options.limit);

  const items = await mapWithConcurrency<IssueSummary, TriageItem>(
    issues,
    3,
    async (issue) => {
      process.stderr.write(`Triaging ${repo.slug} #${issue.number}...\n`);
      const duplicateCandidates = pool
        .filter((candidate) => candidate.number !== issue.number)
        .slice(0, 15);
      const result = await context.model.callJson({
        schemaName: "forgekeep_issue_triage",
        schema: triageSchema,
        prompt: buildPrompt(repo.slug, issue, duplicateCandidates, availableLabels),
        validate: validateTriageResult,
        maxOutputTokens: 2000,
      });
      return {
        issue,
        result: cleanResult(result, issue, duplicateCandidates, availableLabels),
      };
    },
  );

  const markdown = renderTriage(repo, items);
  emitReport(
    context.config,
    {
      command: "triage",
      repo: repo.slug,
      inputSummary: `Triaged ${items.length} open issues with limit ${options.limit}.`,
      outputMarkdown: markdown,
      model: context.config.model,
    },
    options.output,
  );
  return 0;
}
