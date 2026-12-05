import { z } from "zod";
import { openAiJson } from "../../platform/ai-usage";
import { prompts } from "../../platform/prompts";

export type MealSelector = (input: {
  styles: string[];
  restrictions: string[];
  slots: { slot: string; options: { option: number; items: string[] }[] }[];
}) => Promise<number[]>;

/** The model only chooses option numbers from validated lists; portions and macros are computed by code. */
export function openAiMealSelector(key: string, model: string): MealSelector {
  return async (input) => {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 300,
        input: [
          {
            role: "developer",
            content: prompts.meal_plan.instructions,
          },
          { role: "user", content: JSON.stringify(input) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "rigor_meal_plan_v1",
            strict: true,
            schema: {
              type: "object",
              properties: {
                options: { type: "array", items: { type: "integer" } },
              },
              required: ["options"],
              additionalProperties: false,
            },
          },
        },
      }),
    });
    if (!response.ok) throw new Error("Selector unavailable");
    const envelope = z
      .object({
        output: z.array(
          z.object({
            content: z
              .array(
                z.object({ type: z.string(), text: z.string().optional() }),
              )
              .optional(),
          }),
        ),
      })
      .parse(await openAiJson(response));
    const text = envelope.output
      .flatMap((item) => item.content ?? [])
      .find((item) => item.type === "output_text")?.text;
    return z
      .object({ options: z.array(z.number().int()).max(6) })
      .parse(JSON.parse(text ?? "")).options;
  };
}
