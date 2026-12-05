import { normalizeStack } from "@rigor/domain/stack";
import { z } from "zod";
import { openAiJson } from "../../platform/ai-usage";
import { AppError } from "../../platform/http";
import { prompts } from "../../platform/prompts";

const output = z.object({
  unit: z.enum(["kg", "lb", "unknown"]),
  values: z.array(z.number().positive().max(2200)).max(80),
  confidence: z.number().min(0).max(1),
});
export type StackVision = (jpeg: string) => Promise<z.infer<typeof output>>;
export function openAiStackVision(key: string, model: string): StackVision {
  return async (jpeg) => {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 650,
        input: [
          {
            role: "developer",
            content: prompts.stack_scan.instructions,
          },
          {
            role: "user",
            content: [
              {
                type: "input_image",
                detail: "high",
                image_url: `data:image/jpeg;base64,${jpeg}`,
              },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "rigor_stack_scan_v1",
            strict: true,
            schema: {
              type: "object",
              properties: {
                unit: { type: "string", enum: ["kg", "lb", "unknown"] },
                values: { type: "array", items: { type: "number" } },
                confidence: { type: "number" },
              },
              required: ["unit", "values", "confidence"],
              additionalProperties: false,
            },
          },
        },
      }),
    });
    if (!response.ok) throw new Error("Vision unavailable");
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
    return output.parse(JSON.parse(text ?? ""));
  };
}
/** Rejects anything that is not a JPEG before any AI quota is used. */
export function assertStackPhoto(jpeg: string) {
  const bytes = Buffer.from(jpeg, "base64");
  if (
    bytes.length < 16 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw new AppError(400, "GYM_INVALID_IMAGE", "Envie uma foto JPEG válida.");
}
export async function readStack(jpeg: string, vision?: StackVision) {
  assertStackPhoto(jpeg);
  if (!vision)
    throw new AppError(
      503,
      "GYM_VISION_UNAVAILABLE",
      "Leitura por foto não configurada.",
    );
  try {
    const scan = output.parse(await vision(jpeg));
    const values =
      scan.confidence >= 0.5
        ? [...new Set(scan.values)].sort((a, b) => a - b)
        : [];
    const kg = scan.unit === "unknown" ? [] : normalizeStack(values, scan.unit);
    const increments = values
      .slice(1)
      .map(
        (value, index) =>
          Math.round((value - (values[index] ?? value)) * 100) / 100,
      );
    return { ...scan, values, increments, kg };
  } catch {
    throw new AppError(
      503,
      "GYM_VISION_UNAVAILABLE",
      "Não deu para ler a foto. Confira a faixa manualmente.",
    );
  }
}
