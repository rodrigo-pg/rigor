import { randomBytes } from "node:crypto";
import {
  type ChallengeMetric,
  challengeWinners,
  gymKey,
  validChallengeTarget,
} from "@rigor/domain/challenge";
import { and, count, eq, gt, isNull, lte, notExists, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { publish as publishEvent } from "../../platform/work";
import { queueNotification } from "../identity";
import { challengeSessions, groups, members } from "./schema";

export {
  blockAuthor,
  comment,
  deleteUserPostMedia,
  feed,
  listBlocks,
  listComments,
  publish,
  react,
  removePost,
  report,
  unblock,
} from "./feed";
export {
  exportSocial,
  findProfile,
  follow,
  handlePattern,
  myProfile,
  postSessionRecords,
  saveProfile,
} from "./follows";
export { moderationQueue, reviewReports } from "./moderation";
export { openAiTextScreening, type TextScreening } from "./text-screening";

const missing = () =>
  new AppError(
    404,
    "SOCIAL_GROUP_NOT_FOUND",
    "Grupo ou convite não encontrado.",
  );
export async function listGroups(db: Db | Tx, id: string) {
  const items = await db
    .select({
      id: groups.id,
      name: groups.name,
      target: groups.target,
      metric: groups.metric,
    })
    .from(members)
    .innerJoin(groups, eq(members.groupId, groups.id))
    .where(eq(members.userId, id))
    .limit(100);
  return { items };
}
export async function createGroup(
  db: Db,
  userId: string,
  input: {
    name: string;
    alias: string;
    target: number;
    metric?: ChallengeMetric;
    /** Owner's active gym; when present the group is suggested to that gym. */
    gymName?: string;
  },
) {
  const discoverable = input.gymName ? gymKey(input.gymName) : null;
  if (input.gymName !== undefined && !discoverable)
    throw new AppError(
      422,
      "SOCIAL_GYM_NOT_SUGGESTIBLE",
      "Cadastre o nome da sua academia para sugerir o grupo.",
    );
  const metric = input.metric ?? "sessions";
  if (!validChallengeTarget(metric, input.target))
    throw new AppError(
      422,
      "SOCIAL_CHALLENGE_TARGET",
      "Meta inválida para este desafio.",
    );
  const id = Bun.randomUUIDv7();
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + 30 * 86_400_000);
  await db.transaction(async (tx) => {
    await tx.insert(groups).values({
      id,
      owner: userId,
      name: input.name.trim(),
      target: input.target,
      metric,
      gymKey: discoverable,
      invite: randomBytes(12).toString("hex"),
      startsAt,
      endsAt,
    });
    await tx.insert(members).values({
      groupId: id,
      userId,
      alias: input.alias.trim(),
      rankKey: Bun.randomUUIDv7(),
    });
  });
  return { id };
}
const maxMembers = 50;
export async function suggestedGroups(
  db: Db,
  userId: string,
  gymName?: string,
) {
  const key = gymName ? gymKey(gymName) : null;
  if (!key) return { items: [] };
  const items = await db
    .select({
      id: groups.id,
      name: groups.name,
      metric: groups.metric,
      target: groups.target,
      endsAt: groups.endsAt,
      members: count(members.userId),
    })
    .from(groups)
    .innerJoin(members, eq(members.groupId, groups.id))
    .where(
      and(
        eq(groups.gymKey, key),
        isNull(groups.closedAt),
        gt(groups.endsAt, new Date()),
        notExists(
          db
            .select({ one: sql`1` })
            .from(members)
            .where(
              and(eq(members.groupId, groups.id), eq(members.userId, userId)),
            ),
        ),
      ),
    )
    .groupBy(groups.id)
    .having(sql`count(${members.userId}) < ${maxMembers}`)
    .orderBy(groups.endsAt)
    .limit(10);
  return {
    items: items.map((item) => ({
      ...item,
      endsAt: item.endsAt.toISOString(),
    })),
  };
}
export async function joinSuggestedGroup(
  db: Db,
  userId: string,
  id: string,
  alias: string,
  gymName?: string,
) {
  const key = gymName ? gymKey(gymName) : null;
  const [group] = await db
    .select({ invite: groups.invite })
    .from(groups)
    .where(and(eq(groups.id, id), eq(groups.gymKey, key ?? "")));
  if (!key || !group) throw missing();
  return joinGroup(db, userId, group.invite, alias);
}
export async function joinGroup(
  db: Db,
  userId: string,
  code: string,
  alias: string,
) {
  return db.transaction(async (tx) => {
    const [group] = await tx
      .select({ id: groups.id, endsAt: groups.endsAt })
      .from(groups)
      .where(eq(groups.invite, code))
      .for("update");
    if (!group || group.endsAt.getTime() <= Date.now()) throw missing();
    const [existing] = await tx
      .select()
      .from(members)
      .where(and(eq(members.userId, userId), eq(members.groupId, group.id)));
    if (existing) return { id: group.id };
    const [total] = await tx
      .select({ value: count() })
      .from(members)
      .where(eq(members.groupId, group.id));
    if ((total?.value ?? 0) >= maxMembers)
      throw new AppError(409, "SOCIAL_GROUP_FULL", "Este grupo está cheio.");
    await tx.insert(members).values({
      userId,
      groupId: group.id,
      alias: alias.trim(),
      rankKey: Bun.randomUUIDv7(),
    });
    return { id: group.id };
  });
}
export async function recordChallengeSession(
  tx: Tx,
  userId: string,
  sessionId: string,
  at: Date,
  totals: { volumeKg: number; prs: number } = { volumeKg: 0, prs: 0 },
) {
  const stamp = at.toISOString();
  await tx
    .insert(challengeSessions)
    .select(
      tx
        .select({
          groupId: members.groupId,
          userId: members.userId,
          sessionId: sql<string>`${sessionId}::uuid`.as("session_id"),
          volumeKg: sql<number>`${totals.volumeKg}::real`.as("volume_kg"),
          prs: sql<number>`${totals.prs}::integer`.as("prs"),
        })
        .from(members)
        .innerJoin(groups, eq(groups.id, members.groupId))
        .where(
          and(
            eq(members.userId, userId),
            sql`${stamp}::timestamptz between greatest(${members.joinedAt}, ${groups.startsAt}) and ${groups.endsAt}`,
          ),
        ),
    )
    .onConflictDoNothing();
}
/** Closes one batch; valid historical completions may still sync afterward. */
async function memberScores(
  db: Db | Tx,
  groupId: string,
  metric: ChallengeMetric,
) {
  const roster = await db
    .select({
      userId: members.userId,
      alias: members.alias,
      rankKey: members.rankKey,
      sessions: count(challengeSessions.sessionId),
      volumeKg: sql<number>`coalesce(sum(${challengeSessions.volumeKg}), 0)::float8`,
      prs: sql<number>`coalesce(sum(${challengeSessions.prs}), 0)::int`,
    })
    .from(members)
    .leftJoin(
      challengeSessions,
      and(
        eq(challengeSessions.groupId, members.groupId),
        eq(challengeSessions.userId, members.userId),
      ),
    )
    .where(eq(members.groupId, groupId))
    .groupBy(members.userId, members.alias, members.rankKey);
  const score = {
    sessions: "sessions",
    volume_kg: "volumeKg",
    prs: "prs",
  } as const;
  return roster.map((member) => ({
    userId: member.userId,
    alias: member.alias,
    rankKey: member.rankKey,
    total: Math.round(Number(member[score[metric]]) * 10) / 10,
  }));
}
export async function closeExpiredChallenges(db: Db, now: Date) {
  return db.transaction(async (tx) => {
    const expired = await tx
      .select({ id: groups.id, metric: groups.metric, target: groups.target })
      .from(groups)
      .where(and(isNull(groups.closedAt), lte(groups.endsAt, now)))
      .orderBy(groups.endsAt, groups.id)
      .limit(25)
      .for("update", { skipLocked: true });
    for (const { id, metric, target } of expired) {
      const roster = await memberScores(tx, id, metric);
      for (const userId of challengeWinners(roster, target)) {
        await publishEvent(tx, {
          id: crypto.randomUUID(),
          type: "social.challenge_won",
          userId,
          payload: { groupId: id },
          occurredAt: now,
        });
      }
      for (const { userId } of roster) {
        await queueNotification(tx, userId, `challenge-closed:${id}`, {
          kind: "challenge_closed",
          route: `/social/grupo/${id}`,
        });
      }
      await tx.update(groups).set({ closedAt: now }).where(eq(groups.id, id));
    }
    return expired.length;
  });
}
export async function groupDetail(db: Db, userId: string, id: string) {
  const [result] = await db
    .select({ group: groups })
    .from(members)
    .innerJoin(groups, eq(members.groupId, groups.id))
    .where(and(eq(members.userId, userId), eq(members.groupId, id)));
  if (!result) throw missing();
  const group = result.group;
  const ranking = (await memberScores(db, id, group.metric)).map((member) => ({
    alias: member.alias,
    rankKey: member.rankKey,
    mine: member.userId === userId,
    total: member.total,
  }));
  ranking.sort(
    (a, b) => b.total - a.total || a.rankKey.localeCompare(b.rankKey),
  );
  return {
    id,
    name: group.name,
    target: group.target,
    metric: group.metric,
    endsAt: group.endsAt.toISOString(),
    closedAt: group.closedAt?.toISOString() ?? null,
    invite: group.owner === userId ? group.invite : null,
    ranking,
  };
}
export async function leaveGroup(db: Db, userId: string, id: string) {
  await db.transaction(async (tx) => {
    const [group] = await tx
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .for("update");
    if (!group) throw missing();
    if (group.owner === userId) {
      const [replacement] = await tx
        .select()
        .from(members)
        .where(and(eq(members.groupId, id)))
        .orderBy(members.joinedAt)
        .limit(2)
        .then((rows) => [rows.find((row) => row.userId !== userId)]);
      if (replacement)
        await tx
          .update(groups)
          .set({
            owner: replacement.userId,
            invite: randomBytes(12).toString("hex"),
          })
          .where(eq(groups.id, id));
      else {
        await tx.delete(groups).where(eq(groups.id, id));
        return;
      }
    }
    await tx
      .delete(members)
      .where(and(eq(members.groupId, id), eq(members.userId, userId)));
  });
  return { ok: true as const };
}
