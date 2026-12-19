import { describe, expect, it } from "vitest";

import { renderRelease, renderReview, renderTriage } from "../src/render.js";

const repo = { owner: "tarun", name: "forgekeep", slug: "tarun/forgekeep" };

describe("Markdown renderers", () => {
  it("renders a triage table and suggested reply", () => {
    const markdown = renderTriage(repo, [
      {
        issue: {
          number: 12,
          title: "Crash | on startup",
          body: "It crashes.",
          labels: [],
          url: "https://github.com/tarun/forgekeep/issues/12",
          updatedAt: "2026-12-19T00:00:00Z",
        },
        result: {
          kind: "bug",
          priority: "p1",
          needs: ["A reproduction case"],
          duplicateOf: null,
          labels: ["bug"],
          reply: "Thanks for reporting this. Could you share the command you ran?",
        },
      },
    ]);

    expect(markdown).toContain("| 12 | Crash \\| on startup | bug | p1 |  |");
    expect(markdown).toContain("### Suggested reply");
    expect(markdown).toContain("Could you share the command you ran?");
  });

  it("renders a paste-ready review and truncation note", () => {
    const markdown = renderReview(
      repo,
      {
        number: 7,
        title: "Add cache",
        body: "",
        url: "https://github.com/tarun/forgekeep/pull/7",
        author: "contributor",
        baseRef: "main",
        headRef: "cache",
        changedFiles: 1,
        additions: 20,
        deletions: 2,
      },
      {
        summary: "Adds a cache.",
        risk: "medium",
        findings: [
          {
            severity: "should",
            file: "src/cache.ts",
            title: "Cache is unbounded",
            detail: "Add a size limit or eviction rule.",
          },
        ],
        tests: "Run the cache tests.",
        apiBreak: null,
        security: [],
      },
      true,
    );

    expect(markdown).toContain("**should** `src/cache.ts`");
    expect(markdown).toContain("diff was truncated");
    expect(markdown).toContain("Nothing was posted automatically");
  });

  it("renders release context and changelog", () => {
    const markdown = renderRelease(
      {
        repoSlug: repo.slug,
        fromRef: "v0.1.0",
        toRef: "HEAD",
        versionNotes: ["package.json version: 0.1.0"],
        commitCount: 3,
        changedFileCount: 5,
      },
      {
        bump: "minor",
        why: "A visible command was added.",
        changelog: "## Unreleased\n\n### Added\n\n- Triage command.\n\n### Changed\n\nNone.\n\n### Fixed\n\nNone.\n\n### Breaking\n\nNone.",
      },
    );

    expect(markdown).toContain("Suggested bump: **minor**");
    expect(markdown).toContain("### Added");
    expect(markdown).toContain("nothing was tagged, committed, or pushed");
  });
});
