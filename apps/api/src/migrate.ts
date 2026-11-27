import { migrate } from "drizzle-orm/postgres-js/migrator";
import { migrationUrl } from "./platform/config";
import { connect } from "./platform/db";

const db = connect(migrationUrl());
try {
  await migrate(db, {
    migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
  });
} finally {
  await db.$client.end();
}
