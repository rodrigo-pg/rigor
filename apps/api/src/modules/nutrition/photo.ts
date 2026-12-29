import { z } from "zod";
import {
  openAiJson,
  reserveAiCall,
  trackAiCall,
} from "../../platform/ai-usage";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { prompts } from "../../platform/prompts";
import { lockUser, recordConsent } from "../identity";
import { tacoFoods } from "./foods";

/** A recognized item the person flagged as wrong, with what it really is. */
export type MealCorrection = { name: string; hint: string };
export type MealVision = (
  jpeg: string,
  note?: string,
  corrections?: MealCorrection[],
) => Promise<{ foodId: string; grams: number; confidence: number }[]>;
/** The person's optional description: one line, at most `max` characters. */
export function mealNote(value?: string, max = 200) {
  // \s also covers line breaks and tabs; other control characters go too.
  const text = [...(value ?? "")]
    .map((char) => ((char.codePointAt(0) ?? 32) < 32 ? " " : char))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return text || undefined;
}
export function openAiMealVision(key: string, model: string): MealVision {
  return async (jpeg, note, corrections = []) => {
    const foods = await tacoFoods();
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 800,
        input: [
          {
            role: "developer",
            content: prompts.meal_photo.instructions.replace(
              "{foods}",
              foods.map((food) => `${food.id}:${food.name}`).join(", "),
            ),
          },
          {
            role: "user",
            content: [
              {
                type: "input_image",
                image_url: `data:image/jpeg;base64,${jpeg}`,
                // High detail: small foods and preparations were being missed.
                detail: "high",
              },
              ...(note
                ? [
                    {
                      type: "input_text",
                      text: `Descrição da pessoa: ${JSON.stringify(note)}`,
                    },
                  ]
                : []),
              ...(corrections.length
                ? [
                    {
                      type: "input_text",
                      text: `Correções da análise anterior: ${corrections
                        .map(
                          ({ name, hint }) =>
                            `${JSON.stringify(name)} estava errado; a pessoa diz: ${JSON.stringify(hint)}`,
                        )
                        .join("; ")}`,
                    },
                  ]
                : []),
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "rigor_meal_photo_v2",
            strict: true,
            schema: {
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      foodId: {
                        type: "string",
                        enum: foods.map((food) => food.id),
                      },
                      grams: { type: "number" },
                      confidence: { type: "number" },
                    },
                    required: ["foodId", "grams", "confidence"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["items"],
              additionalProperties: false,
            },
          },
        },
      }),
    });
    if (!response.ok) throw new Error();
    const result = z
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
    const raw = result.output
      .flatMap((item) => item.content ?? [])
      .find((item) => item.type === "output_text")?.text;
    return z
      .object({
        items: z
          .array(
            z.object({
              foodId: z.string(),
              grams: z.number().min(1).max(1200),
              confidence: z.number().min(0).max(1),
            }),
          )
          .max(12),
      })
      .parse(JSON.parse(raw ?? "")).items;
  };
}
export async function analyzeMealPhoto(
  db: Db | Tx,
  userId: string,
  jpeg: string,
  vision?: MealVision,
  model = "unreported",
  recordGrant = true,
  note?: string,
  corrections: MealCorrection[] = [],
) {
  if (!vision) throw visionUnavailable();
  validateMealPhoto(jpeg);
  const id = await db.transaction(async (tx) => {
    if (!(await lockUser(tx, userId)))
      throw new AppError(404, "ACCOUNT_NOT_FOUND", "Conta não encontrada.");
    const reserved = await reserveAiCall(tx, userId, "meal_photo", model);
    if (!reserved)
      throw new AppError(
        429,
        "NUTRITION_PHOTO_LIMIT",
        "Você atingiu o limite diário de análises. Registre a refeição manualmente ou tente amanhã.",
      );
    if (recordGrant) await recordConsent(tx, userId, "ai_processing", true);
    return reserved;
  });
  return trackAiCall(db, id, () =>
    recognizeMeal(jpeg, vision, mealNote(note), corrections),
  );
}
function visionUnavailable() {
  return new AppError(
    503,
    "NUTRITION_VISION_UNAVAILABLE",
    "Leitura por foto não configurada.",
  );
}
function validateMealPhoto(jpeg: string) {
  const bytes = Buffer.from(jpeg, "base64");
  if (
    bytes.length < 16 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw new AppError(
      400,
      "NUTRITION_INVALID_IMAGE",
      "Envie uma foto JPEG válida.",
    );
}
async function recognizeMeal(
  jpeg: string,
  vision: MealVision,
  note?: string,
  corrections: MealCorrection[] = [],
) {
  try {
    const [result, foods] = await Promise.all([
      vision(jpeg, note, corrections),
      tacoFoods(),
    ]);
    const seen = new Set<string>();
    return {
      items: result.flatMap((entry) => {
        const found = foods.find((food) => food.id === entry.foodId);
        if (!found || seen.has(found.id) || entry.confidence < 0.35) return [];
        seen.add(found.id);
        const { kcal, protein, carbs, fat } = found;
        return [
          { ...entry, name: found.name, macros: { kcal, protein, carbs, fat } },
        ];
      }),
    };
  } catch {
    throw new AppError(
      503,
      "NUTRITION_VISION_UNAVAILABLE",
      "Não deu para ler a foto. Você ainda pode registrar manualmente.",
    );
  }
}
