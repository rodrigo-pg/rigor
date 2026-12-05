import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { analyzeMealPhoto } from "./photo";
import { profiles } from "./schema";

export const mealPhotos = pgTable("meal_photo_analyses", {
  id: uuid().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  path: text().notNull().unique(),
  slot: text(),
  status: text({ enum: ["upload", "processing", "ready", "failed"] }).notNull(),
  result: jsonb().$type<Awaited<ReturnType<typeof analyzeMealPhoto>>>(),
  error: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
}).enableRLS();
