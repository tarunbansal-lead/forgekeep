import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { getReleaseData, parseGitHubOrigin, parseRepoArg } from "../src/git.js";

describe("parseGitHubOrigin", () => {
  it.each([
    "https://github.com/tarun/forgekeep.git",
    "https://github.com/tarun/forgekeep",
    "git@github.com:tarun/forgekeep.git",
    "ssh://git@github.com/tarun/forgekeep.git",
  ])("parses %s", (remote) => {
    expect(parseGitHubOrigin(remote)).toEqual({
      owner: "tarun",
      name: "forgekeep",
      slug: "tarun/forgekeep",
    });
  });

  it("rejects non-GitHub and malformed remotes", () => {
    expect(parseGitHubOrigin("https://gitlab.com/tarun/forgekeep.git")).toBeNull();
    expect(parseGitHubOrigin("not a remote")).toBeNull();
  });
});

describe("parseRepoArg", () => {
  it("parses owner/name and rejects other shapes", () => {
    expect(parseRepoArg("openai/codex").slug).toBe("openai/codex");
    expect(() => parseRepoArg("codex")).toThrow(/owner\/name/);
    expect(() => parseRepoArg("a/b/c")).toThrow(/owner\/name/);
  });
});

describe("getReleaseData", () => {
  it("defaults to the latest reachable tag and reads version notes", async () => {
    const root = mkdtempSync(join(tmpdir(), "forgekeep-release-"));
    const git = (args: string[]) =>
      execFileSync("git", args, { cwd: root, encoding: "utf8" });

    git(["init", "-q"]);
    git(["config", "user.email", "test@example.com"]);
    git(["config", "user.name", "Forgekeep Test"]);
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({ name: "example", version: "0.1.0" }),
    );
    git(["add", "package.json"]);
    git(["commit", "-qm", "Initial release"]);
    git(["tag", "v0.1.0"]);
    writeFileSync(join(root, "feature.txt"), "new feature\n");
    git(["add", "feature.txt"]);
    git(["commit", "-qm", "Add feature"]);

    const data = await getReleaseData(undefined, "HEAD", root);
    expect(data.fromRef).toBe("v0.1.0");
    expect(data.commits).toHaveLength(1);
    expect(data.commits[0]).toContain("Add feature");
    expect(data.changedFiles).toEqual(["feature.txt"]);
    expect(data.versionNotes).toContain("package.json version: 0.1.0");
  });
});
