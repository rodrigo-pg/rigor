import {
  adaptDay,
  applyCommand,
  estimateDuration,
  fitDay,
  planProgress,
  sessionVolume,
} from "@rigor/domain";
import { blockMinutes } from "@rigor/domain/hybrid";
import { adjustForRecovery, prescribeDay } from "@rigor/domain/progression";
import { recordMetrics } from "@rigor/domain/records";
import {
  expireSession,
  sessionDeadline,
  sessionLifetimeMs,
} from "@rigor/domain/session-lifetime";
import type {
  Command,
  Equipment,
  Session,
  SessionPlace,
  StackValues,
} from "@rigor/shared-types";
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lte,
} from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { commands, sessions } from "../../platform/schema";
import { publish } from "../../platform/work";
import { lockUser } from "../identity";
import { getProgram } from "../programming";

export * from "./activities";
export * from "./summary";

export async function today(db: Db | Tx, userId: string) {
  const { inventory: _, ...result } = await prescription(db, userId);
  return result;
}
/** Kit of the place where today's session happens, when not the usual gym. */
export type PlaceKit = {
  kind: SessionPlace["kind"];
  name?: string;
  gymId?: string;
  equipment: Equipment[];
  plates?: number[];
  stacks?: StackValues;
};
async function prescription(
  db: Db | Tx,
  userId: string,
  place?: PlaceKit,
  /** Day the app showed (index in the plan); used when valid. */
  dayIndex?: number,
) {
  const plan = await getProgram(db, userId);
  if (!plan)
    throw new AppError(
      404,
      "PROGRAM_NOT_FOUND",
      "Monte um plano antes de começar.",
    );
  const recent = await db
    .select({ position: sessions.position, data: sessions.data })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)))
    .orderBy(desc(sessions.position))
    .limit(100);
  const position = (recent[0]?.position ?? -1) + 1;
  const total = plan.program.days.length;
  // The cycle counts workouts since this plan started (a redone onboarding
  // starts at day A); the app sends the day it showed so both always agree.
  const done = planProgress(
    recent.map((row) => row.data),
    plan.program.startedAt,
  );
  const index =
    dayIndex !== undefined && Number.isInteger(dayIndex) && dayIndex < total
      ? dayIndex
      : done % total;
  const planned = plan.program.days[index];
  // Another place: the day's exercises adapt to its equipment.
  const day =
    planned && place ? adaptDay(planned, place, plan.profile) : planned;
  if (!day)
    throw new AppError(422, "TRAINING_NO_DAY", "Não há treino planejado.");
  const week = Math.min(plan.program.weeks, Math.floor(done / total) + 1);
  const inventory = place ? (place.plates ?? []) : plan.profile.plates;
  const history = recent.map((row) => row.data);
  const draft = adjustForRecovery(
    prescribeDay(
      day,
      history,
      inventory,
      week === plan.program.deloadWeek,
      place?.equipment ?? plan.profile.equipment,
    ),
    history,
    Date.now(),
  );
  return {
    day: {
      ...draft,
      durationMin:
        estimateDuration(draft.exercises, inventory) + blockMinutes(draft),
    },
    position,
    week,
    inventory,
  };
}
export async function getSession(db: Db | Tx, userId: string, id: string) {
  const row = (
    await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, userId), eq(sessions.id, id)))
  )[0];
  if (!row)
    throw new AppError(
      404,
      "TRAINING_SESSION_NOT_FOUND",
      "Treino não encontrado.",
    );
  return expireSession(row.data, Date.now());
}
async function recordExpiry(
  tx: Tx,
  userId: string,
  data: Session,
  now: number,
) {
  const expired = expireSession(data, now);
  if (expired === data || !expired.abandonedAt) return data;
  const occurredAt = new Date(expired.abandonedAt);
  await tx
    .update(sessions)
    .set({ data: expired, abandonedAt: occurredAt })
    .where(and(eq(sessions.userId, userId), eq(sessions.id, data.id)));
  await publish(tx, {
    id: crypto.randomUUID(),
    type: "training.session_abandoned",
    userId,
    payload: { sessionId: data.id, reason: "timeout" },
    occurredAt,
  });
  return expired;
}
export async function expireInactiveSessions(db: Db, now = Date.now()) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(sessions)
      .where(
        and(
          isNull(sessions.completedAt),
          isNull(sessions.abandonedAt),
          lte(sessions.createdAt, new Date(now - sessionLifetimeMs)),
        ),
      )
      .limit(100)
      .for("update", { skipLocked: true });
    for (const row of rows) await recordExpiry(tx, row.userId, row.data, now);
    return rows.length;
  });
}
export async function hasActiveSession(db: Db | Tx, userId: string) {
  const [row] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.completedAt),
        isNull(sessions.abandonedAt),
        gt(sessions.createdAt, new Date(Date.now() - sessionLifetimeMs)),
      ),
    )
    .limit(1);
  return Boolean(row);
}
export async function startSession(
  db: Db,
  userId: string,
  id: string,
  duration?: number,
  gate?: (
    tx: Tx,
  ) => Promise<{ countsForQuota: boolean; gymId?: string; place?: PlaceKit }>,
  dayIndex?: number,
) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const previous = (
      await tx.select().from(sessions).where(eq(sessions.id, id))
    )[0];
    if (previous) {
      if (previous.userId !== userId)
        throw new AppError(
          409,
          "TRAINING_ID_CONFLICT",
          "Não deu para usar esse identificador.",
        );
      return expireSession(previous.data, Date.now());
    }
    const active = (
      await tx
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, userId),
            isNull(sessions.completedAt),
            isNull(sessions.abandonedAt),
          ),
        )
        .limit(1)
        .for("update")
    )[0];
    if (active) {
      const state = await recordExpiry(tx, userId, active.data, Date.now());
      if (!state.abandonedAt) return state;
    }
    const access = await gate?.(tx);
    const place = access?.place;
    const { day, position, inventory } = await prescription(
      tx,
      userId,
      place,
      dayIndex,
    );
    // Lifting, cardio and mobility fit the chosen time together.
    const fitted = duration ? fitDay(day, duration, inventory) : day;
    const { exercises } = fitted;
    if (!exercises.length && !fitted.blocks?.length)
      throw new AppError(
        422,
        "TRAINING_NO_EXERCISES",
        "Não há exercícios compatíveis neste dia.",
      );
    const data: Session = {
      id,
      startedAt: new Date().toISOString(),
      ...(place
        ? place.gymId
          ? { gymId: place.gymId }
          : {}
        : access?.gymId
          ? { gymId: access.gymId }
          : {}),
      ...(place
        ? {
            place: {
              kind: place.kind,
              ...(place.name ? { name: place.name } : {}),
              equipment: place.equipment,
            },
          }
        : {}),
      day: {
        ...fitted,
        durationMin:
          estimateDuration(exercises, inventory) + blockMinutes(fitted),
      },
      entries: [],
      efforts: {},
      pain: [],
    };
    await tx.insert(sessions).values({
      id,
      userId,
      data,
      position,
      countsForQuota: access?.countsForQuota ?? false,
    });
    await publish(tx, {
      id: crypto.randomUUID(),
      type: "training.session_started",
      userId,
      payload: { sessionId: id },
      occurredAt: new Date(data.startedAt),
    });
    return data;
  });
}
export async function sync(
  db: Db,
  userId: string,
  id: string,
  batch: Command[],
) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const row = (
      await tx
        .select()
        .from(sessions)
        .where(and(eq(sessions.userId, userId), eq(sessions.id, id)))
        .for("update")
    )[0];
    if (!row)
      throw new AppError(
        404,
        "TRAINING_SESSION_NOT_FOUND",
        "Treino não encontrado.",
      );
    const plan = await getProgram(tx, userId);
    if (!plan)
      throw new AppError(404, "PROGRAM_NOT_FOUND", "Plano não encontrado.");
    const expired = await recordExpiry(tx, userId, row.data, Date.now());
    const timeout = expired.abandonedReason === "timeout";
    if (timeout) {
      const [replacement] = await tx
        .select({ id: sessions.id })
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, userId),
            gt(sessions.createdAt, row.createdAt),
          ),
        )
        .limit(1);
      if (replacement) return expired;
    }
    let data = timeout
      ? { ...expired, abandonedAt: undefined, abandonedReason: undefined }
      : expired;
    for (const cmd of batch) {
      if (timeout && Date.parse(cmd.occurredAt) >= sessionDeadline(data))
        continue;
      const inserted = await tx
        .insert(commands)
        .values({ sessionId: id, clientId: cmd.clientId })
        .onConflictDoNothing()
        .returning({ id: commands.clientId });
      if (!inserted.length) continue;
      if (
        Date.parse(cmd.occurredAt) < Date.parse(data.startedAt) - 300_000 ||
        Date.parse(cmd.occurredAt) > Date.now() + 300_000
      )
        throw new AppError(
          422,
          "TRAINING_INVALID_TIME",
          "Horário do registro fora da sessão.",
        );
      try {
        data = applyCommand(data, cmd, plan.profile);
      } catch (err) {
        throw new AppError(
          422,
          "TRAINING_INVALID_COMMAND",
          err instanceof Error ? err.message : "Comando inválido.",
        );
      }
      let prs = 0;
      if (cmd.type === "complete") {
        const prior = await tx
          .select({ data: sessions.data })
          .from(sessions)
          .where(
            and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)),
          );
        for (const record of recordMetrics(
          data,
          prior.map((row) => row.data),
        )) {
          if (record.metric !== "heaviest" && record.metric !== "e1rm")
            continue;
          prs++;
          await publish(tx, {
            id: crypto.randomUUID(),
            type: "training.pr_achieved",
            userId,
            payload: { sessionId: id, ...record },
            occurredAt: new Date(cmd.occurredAt),
          });
        }
      }
      const event =
        cmd.type === "complete"
          ? {
              type: "training.session_completed",
              payload: {
                sessionId: id,
                volumeKg: sessionVolume(data),
                prs,
                durationSeconds: Math.max(
                  0,
                  Math.round(
                    (Date.parse(cmd.occurredAt) - Date.parse(data.startedAt)) /
                      1000,
                  ),
                ),
              },
            }
          : cmd.type === "abandon"
            ? { type: "training.session_abandoned", payload: { sessionId: id } }
            : cmd.type === "report_pain"
              ? {
                  type: "training.pain_reported",
                  payload: { sessionId: id, exerciseId: cmd.exerciseId },
                }
              : null;
      if (event)
        await publish(tx, {
          ...event,
          id: crypto.randomUUID(),
          userId,
          occurredAt: new Date(cmd.occurredAt),
        });
    }
    if (timeout && !data.completedAt && !data.abandonedAt)
      data = {
        ...data,
        abandonedAt: expired.abandonedAt,
        abandonedReason: "timeout",
      };
    await tx
      .update(sessions)
      .set({
        data,
        completedAt: data.completedAt ? new Date(data.completedAt) : null,
        abandonedAt: data.abandonedAt ? new Date(data.abandonedAt) : null,
      })
      .where(and(eq(sessions.userId, userId), eq(sessions.id, id)));
    return data;
  });
}
export async function completedCount(
  db: Db,
  userId: string,
  from: Date,
  to: Date,
) {
  const [value] = await db
    .select({ total: count() })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        gte(sessions.completedAt, from),
        lte(sessions.completedAt, to),
      ),
    );
  return value?.total ?? 0;
}
export async function quotaUsed(db: Db | Tx, userId: string) {
  const [result] = await db
    .select({ value: count() })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        eq(sessions.countsForQuota, true),
        isNotNull(sessions.completedAt),
      ),
    );
  return result?.value ?? 0;
}
export async function exportSessions(db: Db | Tx, userId: string) {
  return (
    await db
      .select({ data: sessions.data })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(sessions.id)
  ).map(({ data }) => data);
}
export async function history(db: Db, userId: string) {
  const rows = await db
    .select({ data: sessions.data })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)))
    .orderBy(desc(sessions.position))
    .limit(100);
  return { items: rows.map((row) => row.data) };
}
/** Heaviest-load records set by a completed session, compared with the owner's earlier sessions. */
export async function sessionLoadRecords(
  db: Db | Tx,
  userId: string,
  sessionId: string,
) {
  const rows = await db
    .select({ data: sessions.data })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)));
  const current = rows.find((row) => row.data.id === sessionId)?.data;
  if (!current) return [];
  return recordMetrics(
    current,
    rows.map((row) => row.data),
  )
    .filter((record) => record.metric === "heaviest")
    .map((record) => ({
      exerciseId: record.exerciseId,
      name:
        current.day.exercises.find(
          (item) => item.exercise.id === record.exerciseId,
        )?.exercise.name ?? record.exerciseId,
      loadKg: record.value,
    }));
}
