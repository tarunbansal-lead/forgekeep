import { ForgekeepError } from "../errors.js";
import { resolveRepo } from "../git.js";
import { reviewSchema, validateReviewResult } from "../model.js";
import { redactSecrets, truncateText } from "../redact.js";
import { renderReview } from "../render.js";
import type { PullFileSummary, PullSummary, ReviewResult } from "../types.js";
import { createContext, emitReport } from "./common.js";

export interface ReviewOptions {
  repo?: string;
  output?: string;
  model?: string;
}

const MAX_DIFF_CHARACTERS = 120_000;

function buildPrompt(
  repoSlug: string,
  pull: PullSummary,
  files: PullFileSummary[],
  diff: string,
  diffTruncated: boolean,
): string {
  return [
    `Review pull request #${pull.number} for ${repoSlug}.`,
    "",
    "Rules:",
    "- Review only the supplied title, body, file list, and diff.",
    "- Every finding file must be copied exactly from the changed file list.",
    "- Do not invent line numbers. Describe the location in words when needed.",
    "- Use blocker only for a likely correctness, security, data loss, or release blocking problem.",
    "- tests should state what evidence is present and what a maintainer should still run or ask for.",
    "- apiBreak should be null when no public API break is visible.",
    "- security should list concrete concerns only. Use an empty array when none are visible.",
    diffTruncated
      ? "- The diff was truncated. Say in the summary that later changes were not reviewed."
      : "- The full diff supplied by GitHub is included below, subject to secret redaction.",
    "",
    `Title: ${redactSecrets(pull.title)}`,
    `Author: ${pull.author}`,
    `Base: ${pull.baseRef}`,
    `Head: ${pull.headRef}`,
    `Changed files: ${pull.changedFiles}; additions: ${pull.additions}; deletions: ${pull.deletions}`,
    "",
    "Pull request body:",
    truncateText(redactSecrets(pull.body || "(No body provided.)"), 12_000),
    "",
    "Changed files:",
    ...files.map(
      (file) =>
        `- ${file.filename} (${file.status}, +${file.additions} -${file.deletions})`,
    ),
    "",
    "Unified diff:",
    diff,
  ].join("\n");
}

function cleanResult(
  result: ReviewResult,
  files: PullFileSummary[],
): ReviewResult {
  const changed = new Set(files.map((file) => file.filename));
  return {
    ...result,
    summary: result.summary.trim(),
    tests: result.tests.trim(),
    findings: result.findings.map((finding) => ({
      ...finding,
      detail: changed.has(finding.file)
        ? finding.detail.trim()
        : `Unverified file path. The model named a file that was not in the changed file list. ${finding.detail.trim()}`,
    })),
    security: result.security.map((item) => item.trim()).filter(Boolean),
  };
}

export async function runReview(
  pullNumber: number,
  options: ReviewOptions,
): Promise<number> {
  if (!Number.isInteger(pullNumber) || pullNumber < 1) {
    throw new ForgekeepError("Pull request number must be a positive integer.");
  }

  const repo = await resolveRepo(options.repo);
  const context = createContext(options.model);
  const [pull, files, rawDiff] = await Promise.all([
    context.github.getPull(repo, pullNumber),
    context.github.listPullFiles(repo, pullNumber),
    context.github.getPullDiff(repo, pullNumber),
  ]);

  const redactedDiff = redactSecrets(rawDiff);
  const diffTruncated = redactedDiff.length > MAX_DIFF_CHARACTERS;
  const diff = truncateText(redactedDiff, MAX_DIFF_CHARACTERS);

  process.stderr.write(`Reviewing ${repo.slug} #${pullNumber}...\n`);
  const result = await context.model.callJson({
    schemaName: "forgekeep_pull_request_review",
    schema: reviewSchema,
    prompt: buildPrompt(repo.slug, pull, files, diff, diffTruncated),
    validate: validateReviewResult,
    maxOutputTokens: 5000,
  });

  const markdown = renderReview(
    repo,
    pull,
    cleanResult(result, files),
    diffTruncated,
  );
  emitReport(
    context.config,
    {
      command: "review",
      repo: repo.slug,
      inputSummary: `Reviewed pull request #${pullNumber}; ${files.length} files listed; diff ${diffTruncated ? "truncated" : "not truncated"}.`,
      outputMarkdown: markdown,
      model: context.config.model,
    },
    options.output,
  );
  return 0;
}
