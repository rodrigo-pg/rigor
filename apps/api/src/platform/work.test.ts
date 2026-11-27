import { expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connect } from "./db";
import { users } from "./schema";
import { dispatchEvent, enqueue, publish, runJob } from "./work";
import { jobs, outbox, processedEvents } from "./work-schema";

const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "outbox is atomic, receipts deduplicate, and jobs back off",
  async () => {
    if (!url) return;
    const db = connect(url);
    await migrate(db, {
      migrationsFolder: new URL("../../drizzle", import.meta.url).pathname,
    });
    const userId = crypto.randomUUID();
    const type = `test.${userId}`;
    const now = new Date("2000-01-01T12:00:00Z");
    const event = {
      id: crypto.randomUUID(),
      type,
      userId,
      occurredAt: now,
      payload: {},
    };
    const rolledBack = { ...event, id: crypto.randomUUID() };
    try {
      await db.insert(users).values({ id: userId, isAnonymous: false });
      await expect(
        db.transaction(async (tx) => {
          await publish(tx, rolledBack);
          throw new Error("rollback");
        }),
      ).rejects.toThrow("rollback");
      expect(
        await db.select().from(outbox).where(eq(outbox.id, rolledBack.id)),
      ).toHaveLength(0);
      await db.transaction(async (tx) => {
        await publish(tx, event);
        await publish(tx, event);
        await tx
          .update(outbox)
          .set({ nextAttemptAt: now })
          .where(eq(outbox.id, event.id));
      });
      let handled = 0;
      const handlers = new Map([
        [
          type,
          [
            {
              name: "test",
              run: async () => {
                handled++;
              },
            },
          ],
        ],
      ]);
      await Promise.all([
        dispatchEvent(db, handlers, now),
        dispatchEvent(db, handlers, now),
      ]);
      expect(handled).toBe(1);
      expect(
        await db
          .select()
          .from(processedEvents)
          .where(eq(processedEvents.eventId, event.id)),
      ).toHaveLength(1);
      await db
        .update(outbox)
        .set({ status: "pending" })
        .where(eq(outbox.id, event.id));
      await dispatchEvent(db, handlers, now);
      expect(handled).toBe(1);
      await db.transaction(async (tx) => {
        const job = {
          type,
          payload: {},
          runAt: now,
          dedupeKey: type,
          maxAttempts: 2,
        };
        await enqueue(tx, job);
        await enqueue(tx, job);
      });
      const jobHandlers = new Map([
        [
          type,
          async () => {
            throw new Error("private payload");
          },
        ],
      ]);
      await runJob(db, jobHandlers, now, () => {});
      await runJob(db, jobHandlers, now, () => {});
      const filtered = () => db.select().from(jobs).where(eq(jobs.type, type));
      expect(await filtered()).toMatchObject([
        { attempts: 1, status: "queued" },
      ]);
      await runJob(db, jobHandlers, new Date(now.getTime() + 60000), () => {});
      expect(await filtered()).toMatchObject([
        { attempts: 2, status: "dead", lastError: "JOB_HANDLER_FAILED" },
      ]);
    } finally {
      await db.delete(jobs).where(eq(jobs.type, type));
      await db.delete(users).where(eq(users.id, userId));
      await db.$client.end();
    }
  },
);
