import type { CatalogId, SupplementUnit } from "@rigor/domain/supplements";
import {
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";

/** Supplements the person takes (health data: health_data consent). */
export const supplements = pgTable(
  "supplements",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    dose: real().notNull(),
    unit: text().$type<SupplementUnit>().notNull(),
    reminderHour: integer("reminder_hour"),
    catalogId: text("catalog_id").$type<CatalogId>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("supplements_user_idx").on(t.userId)],
).enableRLS();
/** One row per supplement taken on a day. */
export const supplementLogs = pgTable(
  "supplement_logs",
  {
    supplementId: uuid("supplement_id")
      .notNull()
      .references(() => supplements.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.supplementId, t.day] }),
    index("supplement_logs_user_day_idx").on(t.userId, t.day),
  ],
).enableRLS();
