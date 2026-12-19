import { loadConfig, requireOpenAIKey } from "../config.js";
import { getReleaseData } from "../git.js";
import { ForgekeepModel, releaseSchema, validateReleaseResult } from "../model.js";
import { redactSecrets, truncateText } from "../redact.js";
import { renderRelease } from "../render.js";
import { emitReport } from "./common.js";

export interface ReleaseOptions {
  from?: string;
  to: string;
  output?: string;
  model?: string;
}

export async function runRelease(options: ReleaseOptions): Promise<number> {
  const data = await getReleaseData(options.from, options.to);
  const config = loadConfig(process.env, options.model);
  const model = new ForgekeepModel(requireOpenAIKey(config), config.model);
  const repoSlug = data.repo?.slug ?? "local repository";

  const prompt = [
    `Draft release notes for ${repoSlug}.`,
    "",
    "Rules:",
    "- Base the draft only on the commit subjects, changed file names, and version notes below.",
    "- Do not invent features, fixes, issue numbers, pull request numbers, or breaking changes.",
    "- Choose major only when the input shows a breaking public change, minor for a visible new capability, and patch otherwise.",
    "- changelog must be Keep a Changelog style Markdown with these headings in order: Added, Changed, Fixed, Breaking.",
    "- Under each heading, use bullet points. Write 'None.' when a section has no entries.",
    "- Group related commits into user facing notes instead of copying every commit subject.",
    "",
    `Range: ${data.fromRef}..${data.toRef}`,
    `Version notes: ${data.versionNotes.length ? data.versionNotes.join("; ") : "none found"}`,
    "",
    "Commits:",
    truncateText(redactSecrets(data.commits.join("\n")), 40_000),
    "",
    "Changed files:",
    truncateText(redactSecrets(data.changedFiles.join("\n")), 20_000),
  ].join("\n");

  process.stderr.write(`Drafting release notes for ${repoSlug}...\n`);
  const result = await model.callJson({
    schemaName: "forgekeep_release_notes",
    schema: releaseSchema,
    prompt,
    validate: validateReleaseResult,
    maxOutputTokens: 4000,
  });

  const markdown = renderRelease(
    {
      repoSlug,
      fromRef: data.fromRef,
      toRef: data.toRef,
      versionNotes: data.versionNotes,
      commitCount: data.commits.length,
      changedFileCount: data.changedFiles.length,
    },
    result,
  );

  emitReport(
    config,
    {
      command: "release",
      repo: repoSlug,
      inputSummary: `Drafted release notes for ${data.fromRef}..${data.toRef} from ${data.commits.length} commits.`,
      outputMarkdown: markdown,
      model: config.model,
    },
    options.output,
  );
  return 0;
}
