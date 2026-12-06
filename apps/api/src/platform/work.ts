import { and, asc, eq, lte } from "drizzle-orm";
import type { Db, Tx } from "./db";
import { createLogger, errorDetails } from "./logger";
import { reportEvent } from "./observability";
import { jobs, outbox, processedEvents } from "./work-schema";

type NewEvent = Pick<
  typeof outbox.$inferInsert,
  "id" | "type" | "userId" | "payload" | "occurredAt"
>;
type NewJob = Pick<
  typeof jobs.$inferInsert,
  "type" | "payload" | "runAt" | "dedupeKey" | "maxAttempts"
>;
type Event = typeof outbox.$inferSelect;
type Job = typeof jobs.$inferSelect;
type EventHandler = {
  name: string;
  run: (tx: Tx, event: Event) => Promise<void>;
};
type JobHandler = (tx: Tx, job: Job) => Promise<void>;
type Dead = (entry: {
  queue: "outbox" | "jobs";
  id: string;
  type: string;
  attempts: number;
}) => void;
const jobLog = createLogger("Jobs");
const eventLog = createLogger("Events");
const failure = (error: unknown) => {
  const { error: name, message } = errorDetails(error);
  return { error: name, message };
};
const delay = (attempts: number) => 60_000 * 2 ** Math.min(attempts - 1, 10);
const reportDead: Dead = (entry) => reportEvent("worker_dead", entry);
export async function publish(tx: Tx, event: NewEvent) {
  await tx
    .insert(outbox)
    .values(event)
    .onConflictDoNothing({ target: outbox.id });
}
export async function enqueue(tx: Tx, job: NewJob) {
  await tx.insert(jobs).values(job).onConflictDoNothing();
}

// Handlers perform transactional database effects only. External delivery must be a
// separate idempotent job/provider operation, not protected by this receipt alone.
export async function dispatchEvent(
  db: Db,
  handlers: ReadonlyMap<string, readonly EventHandler[]>,
  now = new Date(),
  onDead = reportDead,
) {
  const result = await db.transaction(async (tx) => {
    const [event] = await tx
      .select()
      .from(outbox)
      .where(and(eq(outbox.status, "pending"), lte(outbox.nextAttemptAt, now)))
      .orderBy(asc(outbox.nextAttemptAt), asc(outbox.id))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!event) return;
    const begin = performance.now();
    try {
      await tx.transaction(async (work) => {
        for (const handler of handlers.get(event.type) ?? []) {
          const added = await work
            .insert(processedEvents)
            .values({ eventId: event.id, handler: handler.name })
            .onConflictDoNothing()
            .returning({ id: processedEvents.eventId });
          if (added.length) await handler.run(work, event);
        }
      });
      await tx
        .update(outbox)
        .set({ status: "dispatched", lastError: null })
        .where(eq(outbox.id, event.id));
      eventLog.log(
        `${event.type} entregue em ${Math.round(performance.now() - begin)}ms`,
        { handlers: handlers.get(event.type)?.length ?? 0, event: event.id },
      );
      return { event, dead: false };
    } catch (error) {
      const attempts = event.attempts + 1;
      const dead = attempts >= 8;
      const retryAt = new Date(now.getTime() + delay(attempts));
      const fields = { event: event.id, ...failure(error) };
      if (dead)
        eventLog.error(
          `${event.type} falhou ${attempts}x e foi para dead`,
          undefined,
          fields,
        );
      else
        eventLog.warn(
          `${event.type} falhou (tentativa ${attempts}/8), nova tentativa ${retryAt.toISOString()}`,
          fields,
        );
      await tx
        .update(outbox)
        .set({
          status: dead ? "dead" : "pending",
          attempts,
          lastError: "EVENT_HANDLER_FAILED",
          nextAttemptAt: retryAt,
        })
        .where(eq(outbox.id, event.id));
      return { event: { ...event, attempts }, dead };
    }
  });
  if (result?.dead)
    onDead({
      queue: "outbox",
      id: result.event.id,
      type: result.event.type,
      attempts: result.event.attempts,
    });
  return Boolean(result);
}

export async function runJob(
  db: Db,
  handlers: ReadonlyMap<string, JobHandler>,
  now = new Date(),
  onDead = reportDead,
) {
  const result = await db.transaction(async (tx) => {
    const [job] = await tx
      .select()
      .from(jobs)
      .where(and(eq(jobs.status, "queued"), lte(jobs.runAt, now)))
      .orderBy(asc(jobs.runAt), asc(jobs.id))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!job) return;
    const attempts = job.attempts + 1;
    const handler = handlers.get(job.type);
    const begin = performance.now();
    try {
      if (!handler) throw new Error("Missing handler");
      await tx.transaction(async (work) => {
        await handler(work, job);
      });
      await tx
        .update(jobs)
        .set({ status: "done", attempts, lastError: null })
        .where(eq(jobs.id, job.id));
      jobLog.log(
        `${job.type} concluído em ${Math.round(performance.now() - begin)}ms`,
        { attempt: attempts, job: job.id },
      );
      return { job, dead: false, attempts };
    } catch (error) {
      const dead = !handler || attempts >= job.maxAttempts;
      const retryAt = new Date(now.getTime() + delay(attempts));
      const fields = {
        job: job.id,
        ...(handler ? failure(error) : { error: "JOB_HANDLER_MISSING" }),
      };
      if (dead)
        jobLog.error(
          `${job.type} falhou ${attempts}x e foi para dead`,
          undefined,
          fields,
        );
      else
        jobLog.warn(
          `${job.type} falhou (tentativa ${attempts}/${job.maxAttempts}), nova tentativa ${retryAt.toISOString()}`,
          fields,
        );
      await tx
        .update(jobs)
        .set({
          status: dead ? "dead" : "queued",
          attempts,
          lastError: handler ? "JOB_HANDLER_FAILED" : "JOB_HANDLER_MISSING",
          runAt: retryAt,
        })
        .where(eq(jobs.id, job.id));
      return { job, dead, attempts };
    }
  });
  if (result?.dead)
    onDead({
      queue: "jobs",
      id: result.job.id,
      type: result.job.type,
      attempts: result.attempts,
    });
  return Boolean(result);
}
