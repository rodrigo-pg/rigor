import { and, desc, eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { type ConsentPurpose, consentPurposes, consents } from "./schema";

export { type ConsentPurpose, consentPurposes };
/** Append-only consent ledger: the latest row per purpose is the current state. */
export async function recordConsent(
  db: Db | Tx,
  userId: string,
  purpose: ConsentPurpose,
  granted: boolean,
  version = "v1",
) {
  await db.insert(consents).values({ userId, purpose, granted, version });
}
export async function listConsents(db: Db | Tx, userId: string) {
  const rows = await db
    .select({
      purpose: consents.purpose,
      granted: consents.granted,
      version: consents.version,
      createdAt: consents.createdAt,
    })
    .from(consents)
    .where(eq(consents.userId, userId))
    .orderBy(desc(consents.createdAt), desc(consents.id));
  return {
    items: consentPurposes.map((purpose) => {
      const latest = rows.find((row) => row.purpose === purpose);
      return {
        purpose,
        granted: latest?.granted ?? false,
        version: latest?.version ?? null,
        updatedAt: latest?.createdAt.toISOString() ?? null,
      };
    }),
    history: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
export async function hasConsent(
  db: Db | Tx,
  userId: string,
  purpose: ConsentPurpose,
) {
  const [latest] = await db
    .select({ granted: consents.granted })
    .from(consents)
    .where(and(eq(consents.userId, userId), eq(consents.purpose, purpose)))
    .orderBy(desc(consents.createdAt), desc(consents.id))
    .limit(1);
  return latest?.granted ?? false;
}
/** Moves an anonymous session's consent history to the account that claimed it. */
export async function transferConsents(tx: Tx, from: string, to: string) {
  await tx
    .update(consents)
    .set({ userId: to })
    .where(eq(consents.userId, from));
}
