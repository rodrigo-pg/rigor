import { z } from "zod";

const format = z.object({
  headline: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1).max(320),
});
export type WorkoutCopy = z.infer<typeof format>;
export type SummaryWriter = (facts: {
  exerciseCount: number;
  setCount: number;
  volumeKg: number;
}) => Promise<WorkoutCopy>;
export function openAiSummary(apiKey: string, model: string): SummaryWriter {
  return async (facts) => {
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
            content:
              "Escreva em pt-BR, direto. Resuma apenas o que foi registrado. Não infira recordes, estado de saúde, progresso ou prescrição. Omita números do texto: eles já aparecem na tela.",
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
      .parse(await response.json());
    const content = parsed.output
      .flatMap((part) => part.content ?? [])
      .find((part) => part.type === "output_text")?.text;
    const result = format.parse(JSON.parse(content ?? ""));
    if (/\p{N}/u.test(`${result.headline} ${result.body}`))
      throw new Error("Resumo cita número não permitido.");
    return result;
  };
}
