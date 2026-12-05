import { pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { users } from "../../platform/schema";
export const blocks = pgTable(
  "social_blocks",
  {
    id: uuid().defaultRandom().unique().notNull(),
    blocker: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blocked: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.blocker, t.blocked] })],
).enableRLS();
