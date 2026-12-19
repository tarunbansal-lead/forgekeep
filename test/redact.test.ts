import { describe, expect, it } from "vitest";

import { redactSecrets } from "../src/redact.js";

describe("redactSecrets", () => {
  it("redacts common GitHub, OpenAI, AWS, bearer, and assignment secrets", () => {
    const input = [
      "github_pat_1234567890abcdefghijklmnopqrstuv",
      "ghp_1234567890abcdefghijklmnopqrstuv",
      "sk-proj-1234567890abcdefghijklmnop",
      "AKIAIOSFODNN7EXAMPLE",
      "Authorization: Bearer abcdefghijklmnopqrstuvwxyz",
      "api_key=super-secret-value",
    ].join("\n");

    const output = redactSecrets(input);

    expect(output).not.toContain("github_pat_");
    expect(output).not.toContain("ghp_");
    expect(output).not.toContain("sk-proj-");
    expect(output).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(output).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(output).not.toContain("super-secret-value");
    expect(output).toContain("[REDACTED]");
  });

  it("leaves ordinary maintainer text alone", () => {
    const input = "The API key field is documented, and the token budget is small.";
    expect(redactSecrets(input)).toBe(input);
  });
});
