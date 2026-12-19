#!/usr/bin/env node
import { Command, InvalidArgumentError } from "commander";

import { runDoctor } from "./commands/doctor.js";
import { runRelease } from "./commands/release.js";
import { runReview } from "./commands/review.js";
import { runTriage } from "./commands/triage.js";
import { actionableError } from "./errors.js";

function parsePositiveInteger(value: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new InvalidArgumentError(`${label} must be a positive integer.`);
  }
  return parsed;
}

function parseLimit(value: string): number {
  const parsed = parsePositiveInteger(value, "--limit");
  if (parsed > 50) {
    throw new InvalidArgumentError("--limit must be 50 or less to control cost and review load.");
  }
  return parsed;
}

async function main(): Promise<void> {
  const program = new Command();

  program
    .name("forgekeep")
    .description(
      "Local-first maintainer help for GitHub issue triage, pull request review drafts, and release notes.",
    )
    .version("0.1.0")
    .showHelpAfterError();

  program
    .command("doctor")
    .description("Check Node, config, OpenAI, GitHub, and the current git repository.")
    .action(async () => {
      process.exitCode = await runDoctor();
    });

  program
    .command("triage")
    .description("Triage open GitHub issues and draft maintainer replies.")
    .option("--repo <owner/name>", "GitHub repository. Defaults to the origin remote.")
    .option("--limit <number>", "Maximum issues to triage, from 1 to 50.", parseLimit, 20)
    .option("--output <path>", "Also write the Markdown report to this file.")
    .option("--model <model>", "OpenAI model override.")
    .action(
      async (options: {
        repo?: string;
        limit: number;
        output?: string;
        model?: string;
      }) => {
        process.exitCode = await runTriage(options);
      },
    );

  program
    .command("review")
    .description("Draft a human-reviewable Markdown review for one pull request.")
    .argument("<pr-number>", "Pull request number.", (value: string) =>
      parsePositiveInteger(value, "Pull request number"),
    )
    .option("--repo <owner/name>", "GitHub repository. Defaults to the origin remote.")
    .option("--output <path>", "Also write the Markdown review to this file.")
    .option("--model <model>", "OpenAI model override.")
    .action(
      async (
        pullNumber: number,
        options: { repo?: string; output?: string; model?: string },
      ) => {
        process.exitCode = await runReview(pullNumber, options);
      },
    );

  program
    .command("release")
    .description("Draft Keep a Changelog style release notes from local git history.")
    .option("--from <git-ref>", "Starting ref. Defaults to the latest reachable tag, or the first commit.")
    .option("--to <git-ref>", "Ending ref.", "HEAD")
    .option("--output <path>", "Also write the Markdown draft to this file.")
    .option("--model <model>", "OpenAI model override.")
    .action(
      async (options: {
        from?: string;
        to: string;
        output?: string;
        model?: string;
      }) => {
        process.exitCode = await runRelease(options);
      },
    );

  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  process.stderr.write(`Error: ${actionableError(error)}\n`);
  process.exitCode = 1;
});
