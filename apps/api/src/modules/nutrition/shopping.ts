import { shoppingList } from "@rigor/domain/meal-plan";
import { offsetDate } from "@rigor/domain/nutrition-review";
import { and, eq, gte, lte } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { dailyPlans, shoppingChecks } from "./meal-plan-schema";

async function readList(db: Db | Tx, userId: string, week: string) {
  if (new Date(`${week}T00:00:00Z`).getUTCDay() !== 1)
    throw new AppError(422, "INVALID_WEEK_START", "Escolha uma segunda-feira.");
  const end = offsetDate(week, 6);
  const [days, checked] = await Promise.all([
    db
      .select({ plan: dailyPlans.plan })
      .from(dailyPlans)
      .where(
        and(
          eq(dailyPlans.userId, userId),
          gte(dailyPlans.day, week),
          lte(dailyPlans.day, end),
        ),
      ),
    db
      .select({ food: shoppingChecks.food })
      .from(shoppingChecks)
      .where(
        and(eq(shoppingChecks.userId, userId), eq(shoppingChecks.week, week)),
      ),
  ]);
  const selected = new Set(checked.map(({ food }) => food));
  return {
    week,
    end,
    days: days.length,
    items: shoppingList(days.map(({ plan }) => plan)).map((item) => ({
      ...item,
      checked: selected.has(item.id),
    })),
  };
}
export const getShoppingList = readList;
export async function checkShoppingItem(
  db: Db,
  userId: string,
  week: string,
  food: string,
  checked: boolean,
) {
  return db.transaction(async (tx) => {
    const list = await readList(tx, userId, week);
    if (!list.items.some((item) => item.id === food))
      throw new AppError(
        404,
        "SHOPPING_ITEM_NOT_FOUND",
        "Item não encontrado.",
      );
    if (checked)
      await tx
        .insert(shoppingChecks)
        .values({ userId, week, food })
        .onConflictDoNothing();
    else
      await tx
        .delete(shoppingChecks)
        .where(
          and(
            eq(shoppingChecks.userId, userId),
            eq(shoppingChecks.week, week),
            eq(shoppingChecks.food, food),
          ),
        );
    return { ok: true as const };
  });
}
