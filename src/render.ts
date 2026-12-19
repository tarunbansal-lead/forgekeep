import type {
  DoctorCheck,
  PullSummary,
  ReleaseResult,
  RepoRef,
  ReviewResult,
  TriageItem,
} from "./types.js";

function tableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function bulletList(values: string[], emptyText: string): string {
  if (values.length === 0) {
    return `- ${emptyText}`;
  }
  return values.map((value) => `- ${value}`).join("\n");
}

export function renderDoctor(checks: DoctorCheck[]): string {
  const lines = ["forgekeep doctor", ""];
  for (const check of checks) {
    const marker =
      check.status === "ok" ? "[ok]" : check.status === "warn" ? "[warn]" : "[fail]";
    lines.push(`${marker} ${check.label}: ${check.detail}`);
  }
  const failed = checks.some((check) => check.required && check.status === "fail");
  lines.push("");
  lines.push(
    failed
      ? "Result: fix the failed required checks above, then run forgekeep doctor again."
      : "Result: ready. Warnings are optional improvements, not blockers.",
  );
  return `${lines.join("\n")}\n`;
}

export function renderTriage(repo: RepoRef, items: TriageItem[]): string {
  const lines = [
    `# Issue triage for ${repo.slug}`,
    "",
    "| # | Title | Kind | Priority | Duplicate |",
    "| ---: | --- | --- | --- | ---: |",
  ];

  for (const { issue, result } of items) {
    lines.push(
      `| ${issue.number} | ${tableCell(issue.title)} | ${result.kind} | ${result.priority} | ${
        result.duplicateOf === null ? "" : `#${result.duplicateOf}`
      } |`,
    );
  }

  if (items.length === 0) {
    lines.push("", "No open issues were found.", "");
    return `${lines.join("\n")}\n`;
  }

  for (const { issue, result } of items) {
    lines.push(
      "",
      `## #${issue.number} ${issue.title}`,
      "",
      `- Kind: ${result.kind}`,
      `- Priority: ${result.priority}`,
      `- Duplicate: ${result.duplicateOf === null ? "none suggested" : `#${result.duplicateOf}`}`,
      `- Suggested labels: ${result.labels.length ? result.labels.join(", ") : "none"}`,
      "",
      "### Needs",
      "",
      bulletList(result.needs, "Nothing specific. A maintainer can review as is."),
      "",
      "### Suggested reply",
      "",
      result.reply.trim() || "Thanks for opening this. A maintainer will review it soon.",
    );
  }

  lines.push(
    "",
    "---",
    "",
    "Drafted by forgekeep. A maintainer should review every suggestion before posting or labeling.",
    "",
  );
  return lines.join("\n");
}

export function renderReview(
  repo: RepoRef,
  pull: PullSummary,
  result: ReviewResult,
  diffTruncated: boolean,
): string {
  const lines = [
    `## forgekeep review for ${repo.slug} #${pull.number}`,
    "",
    `**Pull request:** ${pull.title}`,
    "",
    `**Risk:** ${result.risk}`,
    "",
    "### Summary",
    "",
    result.summary.trim(),
    "",
    "### Findings",
    "",
  ];

  if (result.findings.length === 0) {
    lines.push("No findings were identified from the supplied diff.");
  } else {
    for (const finding of result.findings) {
      lines.push(
        `- **${finding.severity}** \`${finding.file}\`: **${finding.title}**`,
        `  ${finding.detail.trim()}`,
      );
    }
  }

  lines.push(
    "",
    "### Tests",
    "",
    result.tests.trim(),
    "",
    "### API break",
    "",
    result.apiBreak?.trim() || "No API break was identified from the supplied diff.",
    "",
    "### Security notes",
    "",
    bulletList(result.security, "No specific security concern was identified."),
  );

  if (diffTruncated) {
    lines.push(
      "",
      "> Note: the diff was truncated before review, so this draft may miss later changes.",
    );
  }

  lines.push(
    "",
    "---",
    "",
    "Drafted by forgekeep for a human maintainer to review, edit, and paste. Nothing was posted automatically.",
    "",
  );
  return lines.join("\n");
}

export interface ReleaseRenderContext {
  repoSlug: string;
  fromRef: string;
  toRef: string;
  versionNotes: string[];
  commitCount: number;
  changedFileCount: number;
}

export function renderRelease(
  context: ReleaseRenderContext,
  result: ReleaseResult,
): string {
  const lines = [
    `# Release draft for ${context.repoSlug}`,
    "",
    `- Range: ${context.fromRef}..${context.toRef}`,
    `- Commits reviewed: ${context.commitCount}`,
    `- Changed files: ${context.changedFileCount}`,
    `- Suggested bump: **${result.bump}**`,
    `- Why: ${result.why.trim()}`,
  ];

  if (context.versionNotes.length > 0) {
    lines.push(`- Current version notes: ${context.versionNotes.join("; ")}`);
  }

  lines.push("", result.changelog.trim(), "");
  lines.push(
    "Drafted by forgekeep. No files were changed, and nothing was tagged, committed, or pushed.",
    "",
  );
  return lines.join("\n");
}
