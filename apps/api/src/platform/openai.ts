import { z } from "zod";
import { openAiJson } from "./ai-usage";
import { prompts } from "./prompts";

const format = z.object({
  headline: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1).max(320),
});
export type WorkoutCopy = z.infer<typeof format>;
export type SummaryLanguage = "pt-BR" | "en" | "es";
const languageNames: Record<SummaryLanguage, string> = {
  "pt-BR": "português do Brasil (pt-BR)",
  en: "inglês (en)",
  es: "espanhol (es)",
};
export type SummaryWriter = (
  facts: {
    exerciseCount: number;
    setCount: number;
    volumeKg: number;
  },
  language?: SummaryLanguage,
) => Promise<WorkoutCopy>;
export function openAiSummary(apiKey: string, model: string): SummaryWriter {
  return async (facts, language = "pt-BR") => {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(16_000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 400,
        input: [
          {
            role: "developer",
            content: prompts.workout_summary.instructions.replace(
              "{language}",
              languageNames[language],
            ),
          },
          { role: "user", content: JSON.stringify(facts) },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "rigor_workout_summary_v1",
            strict: true,
            schema: {
              type: "object",
              properties: {
                headline: { type: "string" },
                body: { type: "string" },
              },
              required: ["headline", "body"],
              additionalProperties: false,
            },
          },
        },
      }),
    });
    if (!response.ok) throw new Error("OpenAI indisponível");
    const parsed = z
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
    const content = parsed.output
      .flatMap((part) => part.content ?? [])
      .find((part) => part.type === "output_text")?.text;
    const result = format.parse(JSON.parse(content ?? ""));
    if (/\p{N}/u.test(`${result.headline} ${result.body}`))
      throw new Error("Resumo cita número não permitido.");
    return result;
  };
}
