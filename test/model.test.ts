import { describe, expect, it } from "vitest";

import {
  ForgekeepModel,
  buildResponseParams,
  triageSchema,
  validateTriageResult,
} from "../src/model.js";

describe("buildResponseParams", () => {
  it("uses low reasoning and no temperature for GPT-5 family models", () => {
    const params = buildResponseParams({
      model: "gpt-5.4-mini",
      schemaName: "test_schema",
      schema: triageSchema,
      prompt: "Hello sk-proj-1234567890abcdefghijklmnop",
      maxOutputTokens: 100,
    });

    expect(params.reasoning).toEqual({ effort: "low" });
    expect(params.temperature).toBeUndefined();
    expect(params.store).toBe(false);
    expect(String(params.input)).not.toContain("sk-proj-");
    expect(params.text?.format).toMatchObject({
      type: "json_schema",
      strict: true,
    });
  });

  it("uses low temperature for non-reasoning models", () => {
    const params = buildResponseParams({
      model: "gpt-4.1-mini",
      schemaName: "test_schema",
      schema: triageSchema,
      prompt: "Hello",
      maxOutputTokens: 100,
    });
    expect(params.temperature).toBe(0.2);
    expect(params.reasoning).toBeUndefined();
  });
});

describe("ForgekeepModel.callJson", () => {
  it("retries once when the first response is invalid JSON", async () => {
    let calls = 0;
    const fakeClient = {
      responses: {
        create: async () => {
          calls += 1;
          return {
            output_text:
              calls === 1
                ? "not json"
                : JSON.stringify({
                    kind: "bug",
                    priority: "p2",
                    needs: [],
                    duplicateOf: null,
                    labels: ["bug"],
                    reply: "Thanks for the report.",
                  }),
          };
        },
      },
      models: {
        retrieve: async () => ({ id: "gpt-5.4-mini" }),
      },
    };

    const model = new ForgekeepModel("test-key", "gpt-5.4-mini", fakeClient);
    const result = await model.callJson({
      schemaName: "forgekeep_issue_triage",
      schema: triageSchema,
      prompt: "Triage this issue.",
      validate: validateTriageResult,
    });

    expect(calls).toBe(2);
    expect(result.kind).toBe("bug");
  });
});
