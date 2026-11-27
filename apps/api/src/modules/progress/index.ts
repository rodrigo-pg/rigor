import { and, asc, eq, gte, lte } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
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
  await db
    .insert(weights)
    .values({ userId, day, kg })
    .onConflictDoUpdate({ target: [weights.userId, weights.day], set: { kg } });
  return { day, kg };
}
export async function deleteWeight(db: Db, userId: string, day: string) {
  await db
    .delete(weights)
    .where(and(eq(weights.userId, userId), eq(weights.day, day)));
  return { ok: true as const };
}
