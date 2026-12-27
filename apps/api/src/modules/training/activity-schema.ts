import type { ActivityType } from "@rigor/domain/activities";
import {
  date,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

/** Activities outside the plan (docs/09 §9): cardio minutes and streak only. */
export const activities = pgTable(
  "activities",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().$type<ActivityType>().notNull(),
    day: date().notNull(),
    minutes: integer().notNull(),
    rpe: integer().notNull(),
    distanceKm: real("distance_km"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("activities_user_day_idx").on(t.userId, t.day)],
).enableRLS();
