import { sessionVolume } from "@rigor/domain";
import { and, count, desc, eq, lt, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { getSession } from "../training";
import { comments, posts, reactions, reports } from "./feed-schema";
import { groups, members } from "./schema";

const missing = () =>
  new AppError(404, "SOCIAL_POST_NOT_FOUND", "Publicação não encontrada.");
async function access(db: Db | Tx, userId: string, id: string) {
  const [post] = await db
    .select({ author: posts.author, groupId: posts.groupId })
    .from(posts)
    .innerJoin(
      members,
      and(eq(members.groupId, posts.groupId), eq(members.userId, userId)),
    )
    .where(and(eq(posts.id, id), eq(posts.hidden, false)));
  if (!post) throw missing();
  return post;
}
export async function feed(db: Db, userId: string, cursor?: string) {
  const rows = await db
    .select({
      id: posts.id,
      group: groups.name,
      author: sql<string>`coalesce((select m.alias from group_members m where m.group_id = ${posts.groupId} and m.user_id = ${posts.author}), 'Ex-integrante')`,
      mine: sql<boolean>`${posts.author} = ${userId}`,
      body: posts.body,
      workout: posts.workout,
      createdAt: posts.createdAt,
      reactions: sql<number>`(select count(*)::int from reactions r where r.post_id = ${posts.id})`,
      reacted: sql<boolean>`exists(select 1 from reactions r where r.post_id = ${posts.id} and r.user_id = ${userId})`,
      comments: sql<number>`(select count(*)::int from comments c where c.post_id = ${posts.id} and not c.hidden)`,
    })
    .from(posts)
    .innerJoin(groups, eq(groups.id, posts.groupId))
    .innerJoin(
      members,
      and(eq(members.groupId, posts.groupId), eq(members.userId, userId)),
    )
    .where(
      and(eq(posts.hidden, false), cursor ? lt(posts.id, cursor) : undefined),
    )
    .orderBy(desc(posts.id))
    .limit(21);
  const items = rows
    .slice(0, 20)
    .map((post) => ({ ...post, createdAt: post.createdAt.toISOString() }));
  return {
    items,
    nextCursor: rows.length > 20 ? (items.at(-1)?.id ?? null) : null,
  };
}
export async function publish(
  db: Db,
  userId: string,
  input: { groupId: string; body: string; sessionId?: string },
) {
  const [member] = await db
    .select({ id: members.userId })
    .from(members)
    .where(and(eq(members.groupId, input.groupId), eq(members.userId, userId)));
  if (!member) throw missing();
  const body = input.body.trim();
  const session = input.sessionId
    ? await getSession(db, userId, input.sessionId)
    : null;
  if ((session && !session.completedAt) || (!session && !body))
    throw new AppError(
      422,
      "SOCIAL_INVALID_POST",
      "Escreva uma mensagem ou anexe um treino concluído.",
    );
  const workout = session
    ? {
        focus: session.day.focus,
        volume: sessionVolume(session),
        sets: session.entries.length,
      }
    : null;
  const id = Bun.randomUUIDv7();
  await db
    .insert(posts)
    .values({ id, groupId: input.groupId, author: userId, body, workout });
  return { id };
}
export async function listComments(db: Db, userId: string, id: string) {
  const post = await access(db, userId, id);
  const items = await db
    .select({
      id: comments.id,
      body: comments.body,
      author: sql<string>`coalesce(${members.alias}, 'Ex-integrante')`,
      mine: sql<boolean>`${comments.author} = ${userId}`,
    })
    .from(comments)
    .leftJoin(
      members,
      and(
        eq(members.groupId, post.groupId),
        eq(members.userId, comments.author),
      ),
    )
    .where(and(eq(comments.postId, id), eq(comments.hidden, false)))
    .orderBy(desc(comments.id))
    .limit(50);
  return { items };
}
export async function comment(
  db: Db,
  userId: string,
  id: string,
  body: string,
) {
  await access(db, userId, id);
  const commentId = Bun.randomUUIDv7();
  await db
    .insert(comments)
    .values({ id: commentId, postId: id, author: userId, body: body.trim() });
  return { id: commentId };
}
export async function react(
  db: Db,
  userId: string,
  id: string,
  active: boolean,
) {
  await access(db, userId, id);
  if (active)
    await db
      .insert(reactions)
      .values({ postId: id, userId })
      .onConflictDoNothing();
  else
    await db
      .delete(reactions)
      .where(and(eq(reactions.postId, id), eq(reactions.userId, userId)));
  return { ok: true as const };
}
export async function removePost(db: Db, userId: string, id: string) {
  const result = await db
    .delete(posts)
    .where(and(eq(posts.id, id), eq(posts.author, userId)))
    .returning({ id: posts.id });
  if (!result.length) throw missing();
  return { ok: true as const };
}
export async function report(
  db: Db,
  userId: string,
  id: string,
  commentId?: string,
) {
  return db.transaction(async (tx) => {
    const post = await access(tx, userId, id);
    await tx
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.id, id))
      .for("update");
    const target = commentId
      ? (
          await tx
            .select({ author: comments.author })
            .from(comments)
            .where(
              and(
                eq(comments.id, commentId),
                eq(comments.postId, id),
                eq(comments.hidden, false),
              ),
            )
        )[0]
      : post;
    if (!target || target.author === userId) throw missing();
    const targetId = commentId ?? id;
    await tx
      .insert(reports)
      .values({
        id: Bun.randomUUIDv7(),
        postId: id,
        targetId,
        reporter: userId,
      })
      .onConflictDoNothing();
    const [total] = await tx
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.targetId, targetId));
    if ((total?.value ?? 0) >= 3) {
      if (commentId)
        await tx
          .update(comments)
          .set({ hidden: true })
          .where(eq(comments.id, commentId));
      else await tx.update(posts).set({ hidden: true }).where(eq(posts.id, id));
    }
    return { ok: true as const };
  });
}
