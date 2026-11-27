import { randomBytes } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import type { Db } from "../../platform/db";
import { AppError } from "../../platform/http";
import { completedCount } from "../training";
import { groups, members } from "./schema";

export {
  comment,
  feed,
  listComments,
  publish,
  react,
  removePost,
  report,
} from "./feed";

const missing = () =>
  new AppError(
    404,
    "SOCIAL_GROUP_NOT_FOUND",
    "Grupo ou convite não encontrado.",
  );
export async function listGroups(db: Db, id: string) {
  const items = await db
    .select({ id: groups.id, name: groups.name, target: groups.target })
    .from(members)
    .innerJoin(groups, eq(members.groupId, groups.id))
    .where(eq(members.userId, id))
    .limit(100);
  return { items };
}
export async function createGroup(
  db: Db,
  userId: string,
  input: { name: string; alias: string; target: number },
) {
  const id = Bun.randomUUIDv7();
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + 30 * 86_400_000);
  await db.transaction(async (tx) => {
    await tx.insert(groups).values({
      id,
      owner: userId,
      name: input.name.trim(),
      target: input.target,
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
    if ((total?.value ?? 0) >= 50)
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
export async function groupDetail(db: Db, userId: string, id: string) {
  const [result] = await db
    .select({ group: groups })
    .from(members)
    .innerJoin(groups, eq(members.groupId, groups.id))
    .where(and(eq(members.userId, userId), eq(members.groupId, id)));
  if (!result) throw missing();
  const group = result.group;
  const roster = await db.select().from(members).where(eq(members.groupId, id));
  const ranking = await Promise.all(
    roster.map(async (member) => ({
      alias: member.alias,
      rankKey: member.rankKey,
      mine: userId === member.userId,
      total: await completedCount(
        db,
        member.userId,
        new Date(Math.max(member.joinedAt.getTime(), group.startsAt.getTime())),
        group.endsAt,
      ),
    })),
  );
  ranking.sort(
    (a, b) => b.total - a.total || a.rankKey.localeCompare(b.rankKey),
  );
  return {
    id,
    name: group.name,
    target: group.target,
    endsAt: group.endsAt.toISOString(),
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
