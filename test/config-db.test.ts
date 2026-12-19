import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadConfig } from "../src/config.js";
import { RunHistory } from "../src/db.js";

describe("config", () => {
  it("uses environment variables before the config file", () => {
    const home = mkdtempSync(join(tmpdir(), "forgekeep-config-"));
    writeFileSync(
      join(home, "config.json"),
      JSON.stringify({
        openaiApiKey: "file-openai-key",
        githubToken: "file-github-token",
        model: "file-model",
      }),
    );

    const config = loadConfig({
      FORGEKEEP_HOME: home,
      OPENAI_API_KEY: "env-openai-key",
      GITHUB_TOKEN: "env-github-token",
    });

    expect(config.openaiApiKey).toBe("env-openai-key");
    expect(config.githubToken).toBe("env-github-token");
    expect(config.model).toBe("file-model");
    expect(config.dbPath).toBe(join(home, "forgekeep.db"));
  });

  it("defaults to gpt-5.4-mini", () => {
    const home = mkdtempSync(join(tmpdir(), "forgekeep-config-"));
    expect(loadConfig({ FORGEKEEP_HOME: home }).model).toBe("gpt-5.4-mini");
  });
});

describe("RunHistory", () => {
  it("saves a run in a local SQLite database", () => {
    const home = mkdtempSync(join(tmpdir(), "forgekeep-db-"));
    const history = new RunHistory(join(home, "forgekeep.db"));
    try {
      const id = history.saveRun({
        command: "triage",
        repo: "tarun/forgekeep",
        inputSummary: "Triaged 1 issue.",
        outputMarkdown: "# Report\n",
        model: "gpt-5.4-mini",
      });
      expect(id).toBeGreaterThan(0);
      expect(history.countRuns()).toBe(1);
    } finally {
      history.close();
    }
  });
});
