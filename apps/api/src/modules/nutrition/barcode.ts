import { z } from "zod";
import { AppError } from "../../platform/http";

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
const cache = new Map<string, { item: Food; expiresAt: number }>();
export async function barcodeLookup(code: string): Promise<Food> {
  const saved = cache.get(code);
  if (saved && saved.expiresAt > Date.now()) return saved.item;
  const missing = () =>
    new AppError(
      404,
      "NUTRITION_PRODUCT_NOT_FOUND",
      "Produto não encontrado ou sem tabela nutricional completa.",
    );
  let response: Response;
  try {
    response = await fetch(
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
  if (cache.size >= 500) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(code, { item, expiresAt: Date.now() + 3_600_000 });
  return item;
}
