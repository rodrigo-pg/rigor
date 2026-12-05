import { seedFoods } from "./modules/nutrition";
import { migrationUrl } from "./platform/config";
import { connect } from "./platform/db";

const db = connect(migrationUrl());
try {
  console.info(
    JSON.stringify({
      message: "Alimentos TACO atualizados",
      total: await seedFoods(db),
    }),
  );
} finally {
  await db.$client.end({ timeout: 5 });
}
