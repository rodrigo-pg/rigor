import type { Equipment, GymPreset, StackValues } from "@rigor/shared-types";
import {
  boolean,
  index,
  jsonb,
  numeric,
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
    stacks: jsonb().$type<StackValues>().notNull().default({}),
    active: boolean().notNull().default(false),
    // Optional, rounded to ~100 m (LGPD minimization); never the user's live position.
    approxLat: numeric("approx_lat", {
      precision: 6,
      scale: 3,
      mode: "number",
    }),
    approxLng: numeric("approx_lng", {
      precision: 6,
      scale: 3,
      mode: "number",
    }),
  },
  (t) => [index("gyms_user_idx").on(t.userId)],
).enableRLS();
