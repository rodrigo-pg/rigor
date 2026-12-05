import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import { foodTable } from "./food-schema";
import { normalizeFoodName } from "./foods";

const productSchema = z.object({
  status: z.literal(1),
  product: z.object({
    product_name: z.string().trim().min(1).max(120),
    nutriments: z.object({
      "energy-kcal_100g": z.number().min(0).max(900),
      proteins_100g: z.number().min(0).max(100),
      carbohydrates_100g: z.number().min(0).max(100),
      fat_100g: z.number().min(0).max(100),
    }),
  }),
});
type Food = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
const cacheTtlMs = 3_600_000;
export async function barcodeLookup(
  db: Db,
  code: string,
  request: (url: string, options?: RequestInit) => Promise<Response> = fetch,
): Promise<Food> {
  const id = `off:${code}`;
  const [saved] = await db
    .select({
      name: foodTable.name,
      kcal: foodTable.kcal,
      protein: foodTable.protein,
      carbs: foodTable.carbs,
      fat: foodTable.fat,
    })
    .from(foodTable)
    .where(
      and(
        eq(foodTable.id, id),
        eq(foodTable.source, "off"),
        gt(foodTable.barcodeCachedAt, new Date(Date.now() - cacheTtlMs)),
      ),
    );
  if (saved) return saved;
  const missing = () =>
    new AppError(
      404,
      "NUTRITION_PRODUCT_NOT_FOUND",
      "Produto não encontrado ou sem tabela nutricional completa.",
    );
  let response: Response;
  try {
    response = await request(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,nutriments`,
      {
        headers: { "User-Agent": "Rigor/0.1 (https://rigor.app)" },
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    throw new AppError(
      503,
      "NUTRITION_LOOKUP_UNAVAILABLE",
      "Consulta indisponível.",
    );
  }
  if (response.status === 404) throw missing();
  if (!response.ok)
    throw new AppError(
      503,
      "NUTRITION_LOOKUP_UNAVAILABLE",
      "Consulta indisponível.",
    );
  const parsed = productSchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!parsed.success) throw missing();
  const product = parsed.data.product;
  const facts = product.nutriments;
  const item = {
    name: product.product_name.slice(0, 100),
    kcal: facts["energy-kcal_100g"],
    protein: facts.proteins_100g,
    carbs: facts.carbohydrates_100g,
    fat: facts.fat_100g,
  };
  const values = {
    ...item,
    search: normalizeFoodName(item.name),
    barcodeCachedAt: new Date(),
  };
  const [stored] = await db
    .insert(foodTable)
    .values({ id, source: "off", category: "Industrializados", ...values })
    .onConflictDoUpdate({ target: foodTable.id, set: values })
    .returning({
      name: foodTable.name,
      kcal: foodTable.kcal,
      protein: foodTable.protein,
      carbs: foodTable.carbs,
      fat: foodTable.fat,
    });
  return stored ?? item;
}
