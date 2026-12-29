import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import type { SignedObjectStorage } from "../../platform/storage";
import { enqueue } from "../../platform/work";
import { status } from "../billing";
import { hasConsent, lockUser, recordConsent } from "../identity";
import { tacoFoods } from "./foods";
import { mealPhotos } from "./meal-photo-schema";
import { analyzeMealPhoto, type MealVision, mealNote } from "./photo";
import { profiles } from "./schema";

const analyze = "nutrition.analyze_meal_photo";
const cleanup = "nutrition.cleanup_meal_photo";
const uploadWindow = 2 * 60 * 60 * 1000;
const retention = 90 * 24 * 60 * 60 * 1000;
const unavailable = () =>
  new AppError(
    503,
    "NUTRITION_VISION_UNAVAILABLE",
    "Leitura por foto não configurada.",
  );
const notFound = () =>
  new AppError(404, "NUTRITION_PHOTO_NOT_FOUND", "Foto não encontrada.");

async function lockProfile(tx: Tx, userId: string) {
  const [profile] = await tx
    .select({ id: profiles.userId })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .for("update");
  if (!profile)
    throw new AppError(
      403,
      "NUTRITION_CONSENT_REQUIRED",
      "Configure a alimentação antes de analisar uma foto.",
    );
}
export async function reserveMealPhoto(
  db: Db,
  userId: string,
  storage?: SignedObjectStorage,
) {
  if (!storage) throw unavailable();
  const id = crypto.randomUUID();
  const createdAt = new Date();
  const path = `uploads/${createdAt.toISOString().slice(0, 7)}/${id}.jpg`;
  await db.transaction(async (tx) => {
    await lockProfile(tx, userId);
    await tx
      .insert(mealPhotos)
      .values({ id, userId, path, status: "upload", createdAt });
    await enqueue(tx, {
      type: cleanup,
      payload: { path },
      runAt: new Date(createdAt.getTime() + uploadWindow + 60_000),
    });
  });
  return { id, storagePath: path, uploadUrl: await storage.signUpload(path) };
}
export async function queueMealPhoto(
  db: Db,
  userId: string,
  path: string,
  slot: string,
  note?: string,
) {
  return db.transaction(async (tx) => {
    if (!(await lockUser(tx, userId))) throw notFound();
    await lockProfile(tx, userId);
    const [row] = await tx
      .select()
      .from(mealPhotos)
      .where(and(eq(mealPhotos.userId, userId), eq(mealPhotos.path, path)));
    if (!row) throw notFound();
    if (row.status !== "upload") return { id: row.id };
    if (Date.now() - row.createdAt.getTime() >= uploadWindow) throw notFound();
    await recordConsent(tx, userId, "ai_processing", true);
    await tx
      .update(mealPhotos)
      .set({ slot, status: "processing" })
      .where(eq(mealPhotos.id, row.id));
    // The description rides only in the job payload: never stored with the photo.
    const text = mealNote(note);
    await enqueue(tx, {
      type: analyze,
      payload: { id: row.id, userId, ...(text ? { note: text } : {}) },
    });
    return { id: row.id };
  });
}
/** Items the person flagged as wrong: the TACO id and what it really is. */
export type MealFix = { foodId: string; hint: string };
const fixes = z
  .array(z.object({ foodId: z.string().max(40), hint: z.string().max(80) }))
  .max(8);
/**
 * Analyzes the same photo again with the person's corrections. Only for a
 * finished analysis (the photo is kept for 90 days); counts toward the
 * daily AI limit like a new photo.
 */
export async function retryMealPhoto(
  db: Db,
  userId: string,
  id: string,
  corrections: MealFix[],
  note?: string,
) {
  const cleaned = corrections.flatMap(({ foodId, hint }) => {
    const text = mealNote(hint, 80);
    return text ? [{ foodId: foodId.slice(0, 40), hint: text }] : [];
  });
  if (!cleaned.length)
    throw new AppError(
      422,
      "NUTRITION_PHOTO_CORRECTION_REQUIRED",
      "Diga o que é o alimento errado.",
    );
  return db.transaction(async (tx) => {
    if (!(await lockUser(tx, userId))) throw notFound();
    await lockProfile(tx, userId);
    const [row] = await tx
      .select()
      .from(mealPhotos)
      .where(and(eq(mealPhotos.id, id), eq(mealPhotos.userId, userId)))
      .for("update");
    if (!row) throw notFound();
    if (row.status === "processing") return { id };
    if (
      row.status !== "ready" ||
      Date.now() - row.createdAt.getTime() >= retention
    )
      throw notFound();
    await tx
      .update(mealPhotos)
      .set({ status: "processing", result: null, error: null })
      .where(eq(mealPhotos.id, id));
    const text = mealNote(note);
    await enqueue(tx, {
      type: analyze,
      payload: {
        id,
        userId,
        ...(text ? { note: text } : {}),
        corrections: cleaned.slice(0, 8),
      },
    });
    return { id };
  });
}
export async function getMealPhoto(db: Db, userId: string, id: string) {
  const [row] = await db
    .select({
      status: mealPhotos.status,
      result: mealPhotos.result,
      error: mealPhotos.error,
    })
    .from(mealPhotos)
    .where(and(eq(mealPhotos.id, id), eq(mealPhotos.userId, userId)));
  if (!row || row.status === "upload") throw notFound();
  return row;
}

export async function scheduleMealPhotoDeletion(tx: Tx, userId: string) {
  const rows = await tx
    .select({ path: mealPhotos.path })
    .from(mealPhotos)
    .where(eq(mealPhotos.userId, userId));
  for (const { path } of rows)
    await enqueue(tx, { type: cleanup, payload: { path } });
}

/** Correction hints with the TACO name the model saw (ids it can't map are dropped). */
async function named(corrections: MealFix[]) {
  if (!corrections.length) return [];
  const foods = await tacoFoods();
  return corrections.flatMap(({ foodId, hint }) => {
    const food = foods.find((item) => item.id === foodId);
    return food ? [{ name: food.name, hint }] : [];
  });
}
export function mealPhotoJobs(
  storage?: SignedObjectStorage,
  vision?: MealVision,
  model?: string,
) {
  return new Map([
    [
      analyze,
      async (tx: Tx, job: { payload: unknown }) => {
        const { id, userId, note, corrections } = z
          .object({
            id: z.uuid(),
            userId: z.uuid(),
            note: z.string().max(200).optional(),
            corrections: fixes.optional(),
          })
          .parse(job.payload);
        if (!(await lockUser(tx, userId))) return;
        const [row] = await tx
          .select()
          .from(mealPhotos)
          .where(and(eq(mealPhotos.id, id), eq(mealPhotos.userId, userId)))
          .for("update");
        if (row?.status !== "processing") return;
        try {
          if (!storage || !vision) throw unavailable();
          if (
            !(await status(tx, userId, 0, {})).premium ||
            !(await hasConsent(tx, userId, "ai_processing"))
          )
            throw new AppError(
              403,
              "NUTRITION_CONSENT_REQUIRED",
              "Análise não autorizada.",
            );
          const jpeg = Buffer.from(
            await storage.download(row.path, 712500),
          ).toString("base64");
          const result = await analyzeMealPhoto(
            tx,
            userId,
            jpeg,
            vision,
            model,
            false,
            note,
            await named(corrections ?? []),
          );
          await tx
            .update(mealPhotos)
            .set({ status: "ready", result })
            .where(eq(mealPhotos.id, id));
        } catch (error) {
          if (!(error instanceof AppError)) throw error;
          await tx
            .update(mealPhotos)
            .set({ status: "failed", error: error.code })
            .where(eq(mealPhotos.id, id));
        }
      },
    ],
    [
      cleanup,
      async (tx: Tx, job: { payload: unknown }) => {
        const { path } = z
          .object({
            path: z
              .string()
              .regex(/^uploads\/\d{4}-\d{2}\/[a-f0-9-]{36}\.jpg$/),
          })
          .parse(job.payload);
        if (!storage) throw unavailable();
        const [row] = await tx
          .select()
          .from(mealPhotos)
          .where(eq(mealPhotos.path, path))
          .for("update");
        if (
          row?.status === "ready" &&
          row.createdAt.getTime() + retention > Date.now()
        ) {
          await enqueue(tx, {
            type: cleanup,
            payload: { path },
            runAt: new Date(row.createdAt.getTime() + retention),
          });
          return;
        }
        await storage.remove(path);
        if (row?.status === "upload")
          await tx.delete(mealPhotos).where(eq(mealPhotos.id, row.id));
        if (row?.status === "processing")
          await tx
            .update(mealPhotos)
            .set({ status: "failed", error: "NUTRITION_UPLOAD_EXPIRED" })
            .where(eq(mealPhotos.id, row.id));
      },
    ],
  ]);
}
