import { eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import type { Auth } from "../../platform/http";
import { users } from "../../platform/schema";

export {
  type AuthAdmin,
  deleteAccount,
  type EmailLookup,
  isDeleting,
  supabaseAdmin,
  supabaseEmailLookup,
} from "./accounts";
export { type AppleClient, appleClient, storeApple } from "./apple";
export {
  type ConsentPurpose,
  consentPurposes,
  hasConsent,
  listConsents,
  recordConsent,
  transferConsents,
} from "./consents";
export {
  deviceTokens,
  forgetDevices,
  pushAudience,
  registerDevice,
  removeDevice,
} from "./devices";
export {
  claimExport,
  exportCleanupJob,
  exportEmailJob,
  exportJob,
  failExport,
  finishExport,
  forgetExport,
  getExport,
  readyExportOwner,
  requestExport,
  scheduleExportDeletion,
} from "./exports";
export { notificationJobs, queueNotification } from "./notifications";

export async function ensureUser(db: Db | Tx, auth: Auth) {
  await db
    .insert(users)
    .values({ id: auth.userId, isAnonymous: auth.isAnonymous })
    .onConflictDoNothing();
  if (!auth.isAnonymous)
    await db
      .update(users)
      .set({ isAnonymous: false })
      .where(eq(users.id, auth.userId));
}
export async function lockUser(tx: Tx, id: string) {
  return (
    await tx.select().from(users).where(eq(users.id, id)).for("update")
  )[0];
}
export async function markClaimed(tx: Tx, id: string) {
  await tx.update(users).set({ claimed: true }).where(eq(users.id, id));
}
