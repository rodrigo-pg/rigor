import type { Equipment, GymPreset } from "@rigor/shared-types";
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const gyms = pgTable(
  "gyms",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    preset: text().$type<GymPreset>().notNull(),
    equipment: jsonb().$type<Equipment[]>().notNull(),
    plates: jsonb().$type<number[]>().notNull(),
    active: boolean().notNull().default(false),
  },
  (t) => [index("gyms_user_idx").on(t.userId)],
).enableRLS();
