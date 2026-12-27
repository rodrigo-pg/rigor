import { asc, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../../platform/db";
import { foodTable } from "./food-schema";

const row = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  kcal: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number(),
});
export const normalizeFoodName = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export type CatalogFood = z.infer<typeof row>;
let taco: Promise<CatalogFood[]> | undefined;
/** The TACO table shipped with the API (same rows the seed loads), cached. */
export function tacoFoods() {
  taco ??= Bun.file(new URL("../../../seed/taco.json", import.meta.url))
    .json()
    .then((raw: unknown) => z.array(row).parse(raw));
  return taco;
}
/** Idempotent upsert of the TACO table shipped in apps/api/seed/taco.json. */
export async function seedFoods(db: Db) {
  const raw: unknown = await Bun.file(
    new URL("../../../seed/taco.json", import.meta.url),
  ).json();
  const items = z.array(row).parse(raw);
  for (let index = 0; index < items.length; index += 200) {
    const batch = items.slice(index, index + 200).map((item) => ({
      ...item,
      search: normalizeFoodName(item.name),
      source: "taco" as const,
    }));
    await db
      .insert(foodTable)
      .values(batch)
      .onConflictDoUpdate({
        target: foodTable.id,
        set: {
          name: sql`excluded.name`,
          category: sql`excluded.category`,
          kcal: sql`excluded.kcal`,
          protein: sql`excluded.protein`,
          carbs: sql`excluded.carbs`,
          fat: sql`excluded.fat`,
          fiber: sql`excluded.fiber`,
        },
      });
  }
  return items.length;
}
export async function searchFoods(db: Db, query: string, limit = 20) {
  const terms = normalizeFoodName(query)
    .split(/\s+/)
    .filter((term) => term.length >= 2)
    .slice(0, 5);
  if (!terms.length) return { items: [] };
  const items = await db
    .select({
      id: foodTable.id,
      name: foodTable.name,
      category: foodTable.category,
      kcal: foodTable.kcal,
      protein: foodTable.protein,
      carbs: foodTable.carbs,
      fat: foodTable.fat,
    })
    .from(foodTable)
    .where(
      sql`${foodTable.source} = 'taco' and ${sql.join(
        terms.map(
          (term) =>
            sql`${foodTable.search} like ${`%${term.replace(/[%_\\]/g, "")}%`}`,
        ),
        sql` and `,
      )}`,
    )
    .orderBy(sql`length(${foodTable.name})`, asc(foodTable.name))
    .limit(limit);
  return { items };
}
