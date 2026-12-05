import { afterEach, expect, test } from "bun:test";
import { openAiSummary } from "./openai";

const original = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = original;
});

test("workout summary prompt asks for the requested language", async () => {
  const prompts: string[] = [];
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      input: { role: string; content: string }[];
    };
    prompts.push(body.input[0]?.content ?? "");
    return new Response(
      JSON.stringify({
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  headline: "Workout logged",
                  body: "Solid session with steady sets.",
                }),
              },
            ],
          },
        ],
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    );
  }) as unknown as typeof fetch;
  const write = openAiSummary("key", "model");
  const facts = { exerciseCount: 2, setCount: 6, volumeKg: 1000 };
  await write(facts, "en");
  await write(facts);
  expect(prompts[0]).toContain("inglês (en)");
  expect(prompts[1]).toContain("pt-BR");
  expect(prompts.join()).not.toContain("{language}");
});
