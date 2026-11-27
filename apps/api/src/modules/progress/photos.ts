import { and, count, desc, eq, lt } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { isDeleting, lockUser } from "../identity";
import { photos } from "./photo-schema";

type Input = {
  pose: "front" | "side" | "back";
  takenOn: string;
  jpeg: string;
  consent: "v1";
};
export type PhotoStorage = {
  put: (path: string, bytes: Uint8Array<ArrayBuffer>) => Promise<void>;
  sign: (path: string) => Promise<string>;
  remove: (path: string) => Promise<void>;
};
const path = (userId: string, id: string) => `${userId}/${id}.jpg`;
const unavailable = () =>
  new AppError(
    503,
    "PHOTO_STORAGE_UNAVAILABLE",
    "O armazenamento privado de fotos está indisponível.",
  );
export function supabasePhotoStorage(url: string, key: string): PhotoStorage {
  const root = `${url.replace(/\/$/, "")}/storage/v1`;
  const request = async (
    endpoint: string,
    method: string,
    body?: string | Uint8Array<ArrayBuffer>,
    type = "application/json",
  ) => {
    const response = await fetch(`${root}${endpoint}`, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        apikey: key,
        "content-type": type,
        "cache-control": "no-store",
      },
      body,
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!response?.ok) throw unavailable();
    return response;
  };
  return {
    async put(path, bytes) {
      await request(
        `/object/progress-photos/${path}`,
        "POST",
        bytes,
        "image/jpeg",
      );
    },
    async sign(path) {
      const response = await request(
        `/object/sign/progress-photos/${path}`,
        "POST",
        JSON.stringify({ expiresIn: 300 }),
      );
      const json: unknown = await response.json().catch(() => null);
      if (
        !json ||
        typeof json !== "object" ||
        !("signedURL" in json) ||
        typeof json.signedURL !== "string" ||
        !json.signedURL.startsWith("/object/sign/progress-photos/")
      )
        throw unavailable();
      return `${root}${json.signedURL}`;
    },
    async remove(path) {
      await request(
        "/object/progress-photos",
        "DELETE",
        JSON.stringify({ prefixes: [path] }),
      );
    },
  };
}
export async function photoMetadata(db: Db | Tx, userId: string) {
  return db
    .select({ id: photos.id, pose: photos.pose, takenOn: photos.takenOn })
    .from(photos)
    .where(and(eq(photos.userId, userId), eq(photos.ready, true)))
    .orderBy(desc(photos.takenOn), desc(photos.createdAt));
}
export async function listPhotos(
  db: Db,
  userId: string,
  storage?: PhotoStorage,
) {
  const rows = await photoMetadata(db, userId);
  if (!storage && rows.length) throw unavailable();
  const items = [];
  if (storage)
    for (let i = 0; i < rows.length; i += 6)
      items.push(
        ...(await Promise.all(
          rows.slice(i, i + 6).map(async (row) => ({
            ...row,
            url: await storage.sign(path(userId, row.id)),
          })),
        )),
      );
  return { items };
}
export async function addPhoto(
  db: Db,
  userId: string,
  input: Input,
  storage?: PhotoStorage,
) {
  if (!storage) throw unavailable();
  const bytes = Buffer.from(input.jpeg, "base64");
  if (
    bytes.length < 4 ||
    bytes.length > 735_000 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw new AppError(
      422,
      "INVALID_PHOTO",
      "Envie uma imagem JPEG de até 735 kB.",
    );
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    if (!(await lockUser(tx, userId)) || (await isDeleting(tx, userId)))
      throw new AppError(403, "ACCOUNT_DELETING", "Conta indisponível.");
    const [total] = await tx
      .select({ total: count() })
      .from(photos)
      .where(eq(photos.userId, userId));
    if ((total?.total ?? 0) >= 120)
      throw new AppError(
        409,
        "PHOTO_LIMIT",
        "Exclua uma foto antes de adicionar outra.",
      );
    await tx.insert(photos).values({
      id,
      userId,
      pose: input.pose,
      takenOn: input.takenOn,
      consentVersion: input.consent,
    });
  });
  try {
    await db.transaction(async (tx) => {
      if (!(await lockUser(tx, userId)) || (await isDeleting(tx, userId)))
        throw new AppError(403, "ACCOUNT_DELETING", "Conta indisponível.");
      const [reserved] = await tx
        .select({ id: photos.id })
        .from(photos)
        .where(
          and(
            eq(photos.userId, userId),
            eq(photos.id, id),
            eq(photos.ready, false),
          ),
        );
      if (!reserved)
        throw new AppError(
          409,
          "PHOTO_UPLOAD_EXPIRED",
          "O envio expirou. Escolha a foto novamente.",
        );
      await storage.put(path(userId, id), new Uint8Array(bytes));
      await tx
        .update(photos)
        .set({ ready: true })
        .where(and(eq(photos.userId, userId), eq(photos.id, id)));
    });
  } catch (error) {
    await deletePhoto(db, userId, id, storage).catch(() => undefined);
    throw error;
  }
  return { id };
}
export async function deletePhoto(
  db: Db,
  userId: string,
  id: string,
  storage?: PhotoStorage,
) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const filter = and(eq(photos.userId, userId), eq(photos.id, id));
    if (!(await tx.select({ id: photos.id }).from(photos).where(filter))[0])
      throw new AppError(404, "PHOTO_NOT_FOUND", "Foto não encontrada.");
    if (!storage) throw unavailable();
    await storage.remove(path(userId, id));
    await tx.delete(photos).where(filter);
    return { ok: true as const };
  });
}
export async function purgeIncompletePhotos(
  db: Db,
  storage: PhotoStorage,
  now = new Date(),
) {
  const cutoff = new Date(now.getTime() - 60 * 60 * 1000);
  const pending = and(eq(photos.ready, false), lt(photos.createdAt, cutoff));
  const rows = await db
    .select({ id: photos.id, userId: photos.userId })
    .from(photos)
    .where(pending)
    .limit(20);
  for (const item of rows)
    await db.transaction(async (tx) => {
      if (!(await lockUser(tx, item.userId))) return;
      const match = and(
        eq(photos.id, item.id),
        eq(photos.userId, item.userId),
        pending,
      );
      if (!(await tx.select({ id: photos.id }).from(photos).where(match))[0])
        return;
      await storage.remove(path(item.userId, item.id));
      await tx.delete(photos).where(match);
    });
}
export async function deleteUserPhotos(
  tx: Tx,
  userId: string,
  storage?: PhotoStorage,
) {
  const rows = await tx
    .select({ id: photos.id })
    .from(photos)
    .where(eq(photos.userId, userId));
  if (!storage && rows.length) throw unavailable();
  if (storage)
    for (let i = 0; i < rows.length; i += 6)
      await Promise.all(
        rows.slice(i, i + 6).map(({ id }) => storage.remove(path(userId, id))),
      );
}
