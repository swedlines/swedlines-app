import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createAnthropicClusterer } from "../src/pipeline/cluster.ts";
import { AnthropicAuthError, createAnthropicTranslator } from "../src/pipeline/translate.ts";

/** A client whose every Messages call fails the way an expired or revoked key does. */
function rejectingClient(): Anthropic {
  const err = Anthropic.APIError.generate(
    401,
    {
      type: "error",
      error: { type: "authentication_error", message: "invalid x-api-key" },
    },
    undefined,
    new Headers({ "request-id": "req_test123" }),
  );
  return {
    messages: {
      parse: async () => {
        throw err;
      },
    },
  } as unknown as Anthropic;
}

describe("Anthropic authentication failures", () => {
  it.each([
    ["translator", () => createAnthropicTranslator({ client: rejectingClient() })],
    ["clusterer", () => createAnthropicClusterer({ client: rejectingClient() })],
  ])("the %s throws AnthropicAuthError with the API's reason", async (_name, make) => {
    const call = make()([{ id: "abc", title: "Rubrik" } as never]);
    await expect(call).rejects.toBeInstanceOf(AnthropicAuthError);
    await expect(call).rejects.toThrow(/401.*invalid x-api-key.*req_test123/);
    await expect(call).rejects.not.toThrow(/set ANTHROPIC_API_KEY/);
  });
});
