import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { users } from "../../platform/schema";
import { type AppleClient, revokeApple } from "./apple";
import { accountDeletions } from "./schema";

export type AuthAdmin = {
  remove: (id: string) => Promise<void>;
  appleSubject: (authorization: string, id: string) => Promise<string>;
};
export function supabaseAdmin(url: string, key: string): AuthAdmin {
  const base = `${url.replace(/\/$/, "")}/auth/v1`;
  const remote = async (
    path: string,
    authorization: string,
    method = "GET",
  ) => {
    try {
      return await fetch(`${base}${path}`, {
        method,
        headers: { apikey: key, authorization },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new AppError(
        503,
        "AUTH_SERVICE_UNAVAILABLE",
        "Serviço de conta indisponível.",
      );
    }
  };
  const identity = z.object({
    id: z.string(),
    identities: z
      .array(
        z.object({
          provider: z.string(),
          identity_data: z.object({ sub: z.string().optional() }).nullish(),
        }),
      )
      .optional(),
  });
  return {
    async remove(id) {
      const response = await remote(
        `/admin/users/${encodeURIComponent(id)}`,
        `Bearer ${key}`,
        "DELETE",
      );
      if (!response.ok && response.status !== 404)
        throw new AppError(
          503,
          "AUTH_DELETE_UNAVAILABLE",
          "A exclusão ainda não foi confirmada. Tente novamente.",
        );
    },
    async appleSubject(authorization, id) {
      const response = await remote("/user", authorization);
      if (!response.ok)
        throw new AppError(
          403,
          "AUTH_APPLE_REQUIRED",
          "Entre com Apple primeiro.",
        );
      const person = identity.safeParse(
        await response.json().catch(() => null),
      );
      const subject =
        person.success &&
        person.data.id === id &&
        person.data.identities?.find((item) => item.provider === "apple")
          ?.identity_data?.sub;
      if (!subject)
        throw new AppError(
          403,
          "AUTH_APPLE_REQUIRED",
          "Conta Apple não vinculada.",
        );
      return subject;
    },
  };
}
export async function isDeleting(db: Db | Tx, id: string) {
  return Boolean(
    (
      await db
        .select({ id: accountDeletions.userId })
        .from(accountDeletions)
        .where(eq(accountDeletions.userId, id))
    )[0],
  );
}
export async function deleteAccount(
  db: Db,
  id: string,
  admin?: AuthAdmin,
  apple?: AppleClient,
  beforeDelete?: (tx: Tx, id: string) => Promise<void>,
) {
  if (!admin)
    throw new AppError(
      503,
      "AUTH_DELETE_UNAVAILABLE",
      "A exclusão de conta está indisponível.",
    );
  await db
    .insert(accountDeletions)
    .values({ userId: id })
    .onConflictDoNothing();
  // Remove local data before deleting Auth so a remote success cannot leave personal rows behind.
  await revokeApple(db, id, apple);
  await db.transaction(async (tx) => {
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
      .for("update");
    await beforeDelete?.(tx, id);
    await tx.delete(users).where(eq(users.id, id));
  });
  await admin.remove(id);
  await db
    .update(accountDeletions)
    .set({ completedAt: new Date() })
    .where(eq(accountDeletions.userId, id));
  return { ok: true as const };
}
