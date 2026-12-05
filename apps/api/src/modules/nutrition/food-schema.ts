import { index, pgTable, real, text, timestamp } from "drizzle-orm/pg-core";

export const foodTable = pgTable(
  "foods",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    search: text().notNull(),
    category: text().notNull(),
    source: text().$type<"taco" | "off">().notNull(),
    kcal: real().notNull(),
    protein: real().notNull(),
    carbs: real().notNull(),
    fat: real().notNull(),
    fiber: real(),
    barcodeCachedAt: timestamp("barcode_cached_at", { withTimezone: true }),
  },
  (t) => [index("foods_search_idx").on(t.search)],
).enableRLS();
