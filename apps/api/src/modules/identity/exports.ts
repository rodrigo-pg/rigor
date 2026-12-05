import { and, desc, eq, gt, or } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { enqueue } from "../../platform/work";
import { dataExports } from "./export-schema";

export const exportJob = "account.export";
export const exportCleanupJob = "account.export_cleanup";
export const exportEmailJob = "account.export_email";
/** Archives are kept for seven days, as in docs/05-dados.md. */
export const exportRetentionMs = 7 * 86_400_000;
const missing = () =>
  new AppError(404, "ACCOUNT_EXPORT_NOT_FOUND", "Exportação não encontrada.");
const exportPath = (userId: string, id: string) => `${userId}/${id}.zip`;

/** One active archive per account: a pending or still-valid export is reused. */
export async function requestExport(tx: Tx, userId: string, now = new Date()) {
  const [current] = await tx
    .select({ id: dataExports.id, status: dataExports.status })
    .from(dataExports)
    .where(
      and(
        eq(dataExports.userId, userId),
        or(
          eq(dataExports.status, "processing"),
          and(eq(dataExports.status, "ready"), gt(dataExports.expiresAt, now)),
        ),
      ),
    )
    .orderBy(desc(dataExports.createdAt))
    .limit(1);
  if (current) return current;
  const id = crypto.randomUUID();
  await tx
    .insert(dataExports)
    .values({ id, userId, status: "processing", createdAt: now });
  await enqueue(tx, { type: exportJob, payload: { id, userId } });
  return { id, status: "processing" as const };
}
export async function getExport(db: Db, userId: string, id: string) {
  const [row] = await db
    .select()
    .from(dataExports)
    .where(and(eq(dataExports.id, id), eq(dataExports.userId, userId)));
  if (!row) throw missing();
  return row;
}
/** Locks a pending export for the worker; null when it no longer needs work. */
export async function claimExport(tx: Tx, userId: string, id: string) {
  const [row] = await tx
    .select()
    .from(dataExports)
    .where(and(eq(dataExports.id, id), eq(dataExports.userId, userId)))
    .for("update");
  return row?.status === "processing" ? { path: exportPath(userId, id) } : null;
}
export async function finishExport(
  tx: Tx,
  id: string,
  path: string,
  now = new Date(),
) {
  const expiresAt = new Date(now.getTime() + exportRetentionMs);
  await tx
    .update(dataExports)
    .set({ status: "ready", path, expiresAt })
    .where(eq(dataExports.id, id));
  await enqueue(tx, {
    type: exportCleanupJob,
    payload: { id, path },
    runAt: expiresAt,
  });
  await enqueue(tx, {
    type: exportEmailJob,
    payload: { id },
    dedupeKey: `${exportEmailJob}:${id}`,
  });
}
/** Owner of an export that is still ready to download, or null. */
export async function readyExportOwner(tx: Tx, id: string, now = new Date()) {
  const [row] = await tx
    .select({ userId: dataExports.userId })
    .from(dataExports)
    .where(
      and(
        eq(dataExports.id, id),
        eq(dataExports.status, "ready"),
        gt(dataExports.expiresAt, now),
      ),
    );
  return row?.userId ?? null;
}
export async function failExport(tx: Tx, id: string) {
  await tx
    .update(dataExports)
    .set({ status: "failed" })
    .where(eq(dataExports.id, id));
}
export async function forgetExport(tx: Tx, id: string) {
  await tx.delete(dataExports).where(eq(dataExports.id, id));
}
/** Before account deletion: object removal outlives the cascading rows. */
export async function scheduleExportDeletion(tx: Tx, userId: string) {
  const rows = await tx
    .select({ id: dataExports.id, path: dataExports.path })
    .from(dataExports)
    .where(eq(dataExports.userId, userId));
  for (const { id, path } of rows)
    await enqueue(tx, {
      type: exportCleanupJob,
      payload: { id, path: path ?? exportPath(userId, id) },
    });
}
