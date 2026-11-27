import {
  boolean,
  date,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const photos = pgTable(
  "progress_photos",
  {
    id: uuid().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pose: text({ enum: ["front", "side", "back"] }).notNull(),
    takenOn: date("taken_on").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    consentVersion: text("consent_version").notNull(),
    ready: boolean().default(false).notNull(),
  },
  (t) => [index().on(t.userId, t.takenOn)],
).enableRLS();
