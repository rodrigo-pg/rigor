import { expect, test } from "bun:test";
import { aiCost, openAiJson } from "./ai-usage";

test("cost needs both prices and uses USD per million tokens", () => {
  expect(aiCost({ input: 1000, output: 500 }, {})).toBeNull();
  expect(
    aiCost(
      { input: 1_000_000, output: 500_000 },
      { inputPerMillion: 0.4, outputPerMillion: 1.6 },
    ),
  ).toBeCloseTo(1.2);
});

test("openAiJson returns the body even outside a tracked call", async () => {
  const body = { usage: { input_tokens: 10, output_tokens: 5 }, output: [] };
  expect(await openAiJson(Response.json(body))).toEqual(body);
});
