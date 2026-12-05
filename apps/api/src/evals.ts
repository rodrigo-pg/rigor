/**
 * Offline evaluation of the AI features against the configured models.
 * Usage: bun run evals <feature>   (not part of CI; needs OPENAI_* env)
 * Cases live in apps/api/evals/<feature>/cases.json.
 */
import { chooseMealPlan, mealOptions } from "@rigor/domain/meal-plan";
import type { Macros, NutritionProfile } from "@rigor/domain/nutrition";
import { z } from "zod";
import { openAiStackVision, type StackVision } from "./modules/gyms";
import {
  type MealSelector,
  type MealVision,
  openAiMealSelector,
  openAiMealVision,
} from "./modules/nutrition";
import { openAiSummary, type SummaryWriter } from "./platform/openai";
import { prompts } from "./platform/prompts";

const macros = z.object({
  kcal: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
});
const caseSchemas = {
  workout_summary: z.array(
    z.object({
      name: z.string(),
      language: z.enum(["pt-BR", "en", "es"]).optional(),
      facts: z.object({
        exerciseCount: z.number(),
        setCount: z.number(),
        volumeKg: z.number(),
      }),
    }),
  ),
  meal_plan: z.array(
    z.object({
      name: z.string(),
      profile: z.object({
        mode: z.enum(["surplus", "maintain", "deficit"]),
        meals: z.number().int(),
        restrictions: z.array(z.string()),
        styles: z.array(z.string()),
      }),
      target: macros,
      training: z.boolean(),
    }),
  ),
  meal_photo: z.array(
    z.object({
      name: z.string(),
      image: z.string(),
      expected: z.array(z.object({ foodId: z.string(), grams: z.number() })),
    }),
  ),
  stack_scan: z.array(
    z.object({
      name: z.string(),
      image: z.string(),
      expected: z.object({
        unit: z.enum(["kg", "lb", "unknown"]),
        values: z.array(z.number()),
      }),
    }),
  ),
};
export type EvalFeature = keyof typeof caseSchemas;
export type EvalResult = {
  name: string;
  passed: boolean;
  detail?: string;
  score?: number;
};
type Adapters = {
  summary?: SummaryWriter;
  selector?: MealSelector;
  mealVision?: MealVision;
  stackVision?: StackVision;
};
const missing = (feature: string) =>
  new Error(`Adaptador de ${feature} não configurado`);
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function evaluate(
  feature: EvalFeature,
  rawCases: unknown,
  adapters: Adapters,
  readImage: (path: string) => Promise<string> = async () => "",
): Promise<EvalResult[]> {
  if (feature === "workout_summary") {
    const { summary } = adapters;
    if (!summary) throw missing(feature);
    return Promise.all(
      caseSchemas.workout_summary.parse(rawCases).map(async (item) => {
        try {
          const copy = await summary(item.facts, item.language);
          // The adapter already rejects numbers and enforces lengths.
          return { name: item.name, passed: true, detail: copy.headline };
        } catch (error) {
          return { name: item.name, passed: false, detail: message(error) };
        }
      }),
    );
  }
  if (feature === "meal_plan") {
    const { selector } = adapters;
    if (!selector) throw missing(feature);
    return Promise.all(
      caseSchemas.meal_plan.parse(rawCases).map(async (item) => {
        const profile: NutritionProfile = item.profile;
        const target: Macros = item.target;
        const options = mealOptions(profile, target, item.training);
        try {
          const picked = await selector({
            styles: profile.styles,
            restrictions: profile.restrictions,
            slots: options.map(({ slot, options }) => ({
              slot,
              options: options.map(({ option, items }) => ({ option, items })),
            })),
          });
          const result = chooseMealPlan(profile, target, item.training, picked);
          return {
            name: item.name,
            passed: result.source === "selected",
            detail: `escolha ${picked.join(",")} → ${result.source}`,
          };
        } catch (error) {
          return { name: item.name, passed: false, detail: message(error) };
        }
      }),
    );
  }
  if (feature === "meal_photo") {
    const { mealVision } = adapters;
    if (!mealVision) throw missing(feature);
    const results: EvalResult[] = [];
    for (const item of caseSchemas.meal_photo.parse(rawCases)) {
      try {
        const found = await mealVision(await readImage(item.image));
        const hits = item.expected.filter((want) =>
          found.some((got) => got.foodId === want.foodId),
        );
        const gramsError = hits.map((want) => {
          const got = found.find((entry) => entry.foodId === want.foodId);
          return Math.abs((got?.grams ?? 0) - want.grams) / want.grams;
        });
        const recall = item.expected.length
          ? hits.length / item.expected.length
          : 1;
        const error = gramsError.length
          ? gramsError.reduce((sum, value) => sum + value, 0) /
            gramsError.length
          : 1;
        results.push({
          name: item.name,
          passed: recall >= 0.8 && error <= 0.3,
          score: recall,
          detail: `recall ${(recall * 100).toFixed(0)}%, erro médio de gramas ${(error * 100).toFixed(0)}%`,
        });
      } catch (error) {
        results.push({
          name: item.name,
          passed: false,
          detail: message(error),
        });
      }
    }
    return results;
  }
  const { stackVision } = adapters;
  if (!stackVision) throw missing(feature);
  const results: EvalResult[] = [];
  for (const item of caseSchemas.stack_scan.parse(rawCases)) {
    try {
      const scan = await stackVision(await readImage(item.image));
      const values = [...new Set(scan.values)].sort((a, b) => a - b);
      const passed =
        scan.unit === item.expected.unit &&
        JSON.stringify(values) ===
          JSON.stringify([...item.expected.values].sort((a, b) => a - b));
      results.push({
        name: item.name,
        passed,
        detail: `${scan.unit}: ${values.join(", ")}`,
      });
    } catch (error) {
      results.push({ name: item.name, passed: false, detail: message(error) });
    }
  }
  return results;
}

if (import.meta.main) {
  const feature = process.argv[2];
  if (!feature || !(feature in caseSchemas)) {
    console.error(`Uso: bun run evals <${Object.keys(caseSchemas).join("|")}>`);
    process.exit(2);
  }
  const name = feature as EvalFeature;
  const folder = new URL(`../evals/${name}/`, import.meta.url);
  const cases: unknown = await Bun.file(new URL("cases.json", folder)).json();
  const key = process.env.OPENAI_API_KEY;
  const text = process.env.OPENAI_MODEL_TEXT;
  const vision = process.env.OPENAI_MODEL_VISION;
  if (!key) throw new Error("OPENAI_API_KEY ausente");
  const results = await evaluate(
    name,
    cases,
    {
      summary: text ? openAiSummary(key, text) : undefined,
      selector: text ? openAiMealSelector(key, text) : undefined,
      mealVision: vision ? openAiMealVision(key, vision) : undefined,
      stackVision: vision ? openAiStackVision(key, vision) : undefined,
    },
    async (image) =>
      Buffer.from(
        await Bun.file(new URL(image, folder)).arrayBuffer(),
      ).toString("base64"),
  );
  const passed = results.filter((item) => item.passed).length;
  for (const item of results)
    console.info(
      `${item.passed ? "ok  " : "FAIL"} ${item.name} — ${item.detail ?? ""}`,
    );
  console.info(
    `${prompts[name].version}: ${passed}/${results.length} (${results.length ? Math.round((passed / results.length) * 100) : 0}%)`,
  );
  if (!results.length) console.info("Sem casos rotulados para este recurso.");
}
