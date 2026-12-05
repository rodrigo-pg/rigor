import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { publish } from "../../platform/work";
import { weights } from "./schema";

export {
  addPhoto,
  deletePhoto,
  deleteUserPhotos,
  listPhotos,
  type PhotoStorage,
  photoMetadata,
  purgeIncompletePhotos,
  supabasePhotoStorage,
} from "./photos";
export { hasGeneratedRecap, readRecap, saveRecap } from "./recaps";
export function listWeights(
  db: Db | Tx,
  userId: string,
  from = "1900-01-01",
  to = "9999-12-31",
) {
  return db
    .select({ day: weights.day, kg: weights.kg })
    .from(weights)
    .where(
      and(
        eq(weights.userId, userId),
        gte(weights.day, from),
        lte(weights.day, to),
      ),
    )
    .orderBy(asc(weights.day));
}
export async function saveWeight(
  db: Db,
  userId: string,
  day: string,
  kg: number,
) {
  await db.transaction(async (tx) => {
    const [changed] = await tx
      .insert(weights)
      .values({ userId, day, kg })
      .onConflictDoUpdate({
        target: [weights.userId, weights.day],
        set: { kg },
        setWhere: sql`${weights.kg} is distinct from excluded.kg`,
      })
      .returning({ day: weights.day });
    if (changed)
      await publishWeightChange(
        tx,
        userId,
        day,
        "progress.body_weight_recorded",
      );
  });
  return { day, kg };
}
function publishWeightChange(
  tx: Tx,
  userId: string,
  day: string,
  type: "progress.body_weight_recorded" | "progress.body_weight_removed",
) {
  return publish(tx, {
    id: crypto.randomUUID(),
    type,
    userId,
    payload: { day },
    occurredAt: new Date(),
  });
}
export async function deleteWeight(db: Db, userId: string, day: string) {
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(weights)
      .where(and(eq(weights.userId, userId), eq(weights.day, day)))
      .returning({ day: weights.day });
    if (removed)
      await publishWeightChange(
        tx,
        userId,
        day,
        "progress.body_weight_removed",
      );
  });
  return { ok: true as const };
}
