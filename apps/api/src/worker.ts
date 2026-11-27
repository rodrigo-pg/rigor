import { lt } from "drizzle-orm";
import {
  purgeIncompletePhotos,
  supabasePhotoStorage,
} from "./modules/progress";
import { expireInactiveSessions } from "./modules/training";
import { loadConfig } from "./platform/config";
import { connect } from "./platform/db";
import { dispatchEvent, runJob } from "./platform/work";
import { idempotencyKeys } from "./platform/work-schema";

const env = loadConfig();
const db = connect(env.DATABASE_URL);
const photoStorage = env.SUPABASE_SERVICE_ROLE_KEY
  ? supabasePhotoStorage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
  : undefined;
let stopped = false;
let nextCleanup = 0;
let nextTrainingSweep = 0;
process.once("SIGINT", () => {
  stopped = true;
});
process.once("SIGTERM", () => {
  stopped = true;
});
try {
  while (!stopped) {
    try {
      const now = Date.now();
      if (now >= nextCleanup) {
        await db
          .delete(idempotencyKeys)
          .where(
            lt(idempotencyKeys.createdAt, new Date(now - 48 * 60 * 60 * 1000)),
          );
        nextCleanup = now + 30 * 60 * 1000;
        if (photoStorage)
          await purgeIncompletePhotos(db, photoStorage, new Date(now)).catch(
            () =>
              console.error(
                JSON.stringify({ event: "progress_photo_cleanup_failed" }),
              ),
          );
      }
      if (now >= nextTrainingSweep) {
        const processed = await expireInactiveSessions(db, now);
        nextTrainingSweep = now + (processed >= 100 ? 1000 : 30 * 60 * 1000);
      }
      const event = await dispatchEvent(db, new Map());
      const job = await runJob(db, new Map());
      if (!event && !job) await Bun.sleep(1000);
    } catch {
      console.error(JSON.stringify({ event: "worker_poll_failed" }));
      await Bun.sleep(5000);
    }
  }
} finally {
  await db.$client.end({ timeout: 5 });
}
