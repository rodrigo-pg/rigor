import { sessionVolume } from "@rigor/domain";
import { and, count, desc, eq, isNull, lt, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import type { ObjectStorage } from "../../platform/storage";
import { getSession } from "../training";
import { blocks } from "./block-schema";
import { comments, posts, reactions, reports } from "./feed-schema";
import { follows, profiles } from "./follow-schema";
import { groups, members } from "./schema";
import { screenImage, screenText, type TextScreening } from "./text-screening";

const mediaPath = (id: string) => `posts/${id}.jpg`;
const isJpeg = (bytes: Buffer) =>
  bytes.length >= 4 &&
  bytes[0] === 255 &&
  bytes[1] === 216 &&
  bytes.at(-2) === 255 &&
  bytes.at(-1) === 217;

const visibleAuthor = (
  author: typeof posts.author | typeof comments.author | ReturnType<typeof sql>,
  viewer: string,
) =>
  sql<boolean>`not exists (select 1 from ${blocks} b where (b.blocker = ${viewer} and b.blocked = ${author}) or (b.blocked = ${viewer} and b.blocker = ${author}))`;

const canSee = (viewer: string) =>
  sql<boolean>`((${posts.groupId} is not null and exists (select 1 from group_members gm where gm.group_id = ${posts.groupId} and gm.user_id = ${viewer}))
    or (${posts.groupId} is null and (${posts.author} = ${viewer} or exists (select 1 from ${follows} f where f.follower = ${viewer} and f.followee = ${posts.author}))))`;
const nameOf = (
  person: ReturnType<typeof sql> | typeof posts.author | typeof comments.author,
) =>
  sql<string>`coalesce((select m.alias from group_members m where m.group_id = ${posts.groupId} and m.user_id = ${person}), (select sp.display_name from ${profiles} sp where sp.user_id = ${person}), 'Ex-integrante')`;

const missing = () =>
  new AppError(404, "SOCIAL_POST_NOT_FOUND", "Publicação não encontrada.");
async function access(db: Db | Tx, userId: string, id: string) {
  const [post] = await db
    .select({ author: posts.author, groupId: posts.groupId })
    .from(posts)
    .where(
      and(
        eq(posts.id, id),
        eq(posts.hidden, false),
        canSee(userId),
        visibleAuthor(posts.author, userId),
      ),
    );
  if (!post) throw missing();
  return post;
}
export async function feed(
  db: Db,
  userId: string,
  cursor?: string,
  storage?: ObjectStorage,
) {
  const rows = await db
    .select({
      id: posts.id,
      // null = posted to followers; clients label it in their language.
      group: groups.name,
      author: nameOf(posts.author),
      mine: sql<boolean>`${posts.author} = ${userId}`,
      body: posts.body,
      workout: posts.workout,
      records: posts.records,
      image: posts.image,
      createdAt: posts.createdAt,
      reactions: sql<number>`(select count(*)::int from reactions r where r.post_id = ${posts.id})`,
      reacted: sql<boolean>`exists(select 1 from reactions r where r.post_id = ${posts.id} and r.user_id = ${userId})`,
      comments: sql<number>`(select count(*)::int from comments c where c.post_id = ${posts.id} and not c.hidden and ${visibleAuthor(sql`c.author`, userId)})`,
    })
    .from(posts)
    .leftJoin(groups, eq(groups.id, posts.groupId))
    .where(
      and(
        eq(posts.hidden, false),
        canSee(userId),
        visibleAuthor(posts.author, userId),
        cursor ? lt(posts.id, cursor) : undefined,
      ),
    )
    .orderBy(desc(posts.id))
    .limit(21);
  const items = await Promise.all(
    rows.slice(0, 20).map(async ({ image, ...post }) => ({
      ...post,
      imageUrl:
        image && storage
          ? await storage.sign(mediaPath(post.id)).catch(() => null)
          : null,
      createdAt: post.createdAt.toISOString(),
    })),
  );
  return {
    items,
    nextCursor: rows.length > 20 ? (items.at(-1)?.id ?? null) : null,
  };
}
export async function publish(
  db: Db,
  userId: string,
  input: { groupId?: string; body: string; sessionId?: string; jpeg?: string },
  screening?: TextScreening,
  storage?: ObjectStorage,
) {
  if (input.groupId) {
    const [member] = await db
      .select({ id: members.userId })
      .from(members)
      .where(
        and(eq(members.groupId, input.groupId), eq(members.userId, userId)),
      );
    if (!member) throw missing();
  } else {
    const [profile] = await db
      .select({ id: profiles.userId })
      .from(profiles)
      .where(eq(profiles.userId, userId));
    if (!profile)
      throw new AppError(
        422,
        "SOCIAL_PROFILE_REQUIRED",
        "Crie seu perfil social para publicar para seguidores.",
      );
  }
  const body = input.body.trim();
  const session = input.sessionId
    ? await getSession(db, userId, input.sessionId)
    : null;
  const bytes = input.jpeg ? Buffer.from(input.jpeg, "base64") : undefined;
  if (bytes && (!isJpeg(bytes) || bytes.length > 735_000))
    throw new AppError(
      422,
      "SOCIAL_INVALID_IMAGE",
      "Envie uma foto JPEG de até 735 kB.",
    );
  if (bytes && !storage)
    throw new AppError(
      503,
      "PHOTO_STORAGE_UNAVAILABLE",
      "O envio de fotos está indisponível.",
    );
  if ((session && !session.completedAt) || (!session && !body && !bytes))
    throw new AppError(
      422,
      "SOCIAL_INVALID_POST",
      "Escreva uma mensagem ou anexe um treino concluído.",
    );
  await screenText(body, screening);
  if (input.jpeg) await screenImage(input.jpeg, screening);
  const workout = session
    ? {
        focus: session.day.focus,
        volume: sessionVolume(session),
        sets: session.entries.length,
      }
    : null;
  const id = Bun.randomUUIDv7();
  await db.insert(posts).values({
    id,
    groupId: input.groupId ?? null,
    author: userId,
    body,
    workout,
    image: Boolean(bytes),
    hidden: Boolean(bytes),
  });
  if (bytes && storage) {
    try {
      await storage.put(mediaPath(id), new Uint8Array(bytes));
      await db.update(posts).set({ hidden: false }).where(eq(posts.id, id));
    } catch (error) {
      await db.delete(posts).where(eq(posts.id, id));
      throw error;
    }
  }
  return { id };
}
export async function listComments(db: Db, userId: string, id: string) {
  await access(db, userId, id);
  const items = await db
    .select({
      id: comments.id,
      body: comments.body,
      author: nameOf(comments.author),
      mine: sql<boolean>`${comments.author} = ${userId}`,
    })
    .from(comments)
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(
      and(
        eq(comments.postId, id),
        eq(comments.hidden, false),
        visibleAuthor(comments.author, userId),
      ),
    )
    .orderBy(desc(comments.id))
    .limit(50);
  return { items };
}
export async function comment(
  db: Db,
  userId: string,
  id: string,
  body: string,
  screening?: TextScreening,
) {
  await access(db, userId, id);
  const text = body.trim();
  if (!text)
    throw new AppError(422, "SOCIAL_INVALID_COMMENT", "Escreva um comentário.");
  await screenText(text, screening);
  const commentId = Bun.randomUUIDv7();
  await db
    .insert(comments)
    .values({ id: commentId, postId: id, author: userId, body: text });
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
export async function blockAuthor(
  db: Db,
  userId: string,
  id: string,
  commentId?: string,
) {
  return db.transaction(async (tx) => {
    const post = await access(tx, userId, id);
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
                visibleAuthor(comments.author, userId),
              ),
            )
        )[0]
      : post;
    if (!target || target.author === userId) throw missing();
    await tx
      .insert(blocks)
      .values({ blocker: userId, blocked: target.author })
      .onConflictDoNothing();
    await tx
      .delete(follows)
      .where(
        sql`(${follows.follower} = ${userId} and ${follows.followee} = ${target.author}) or (${follows.follower} = ${target.author} and ${follows.followee} = ${userId})`,
      );
    return { ok: true as const };
  });
}
export async function listBlocks(db: Db, userId: string) {
  const items = await db
    .select({
      id: blocks.id,
      alias: sql<string>`coalesce((select b.alias from group_members b join group_members a on a.group_id=b.group_id where a.user_id=${userId} and b.user_id=${blocks.blocked} order by b.joined_at desc limit 1),'Integrante bloqueado')`,
    })
    .from(blocks)
    .where(eq(blocks.blocker, userId))
    .orderBy(blocks.id);
  return { items };
}
export async function unblock(db: Db, userId: string, id: string) {
  await db
    .delete(blocks)
    .where(and(eq(blocks.id, id), eq(blocks.blocker, userId)));
  return { ok: true as const };
}
export async function removePost(
  db: Db,
  userId: string,
  id: string,
  storage?: ObjectStorage,
) {
  return db.transaction(async (tx) => {
    const result = await tx
      .delete(posts)
      .where(and(eq(posts.id, id), eq(posts.author, userId)))
      .returning({ id: posts.id, image: posts.image });
    const [removed] = result;
    if (!removed) throw missing();
    if (removed.image) {
      if (!storage)
        throw new AppError(
          503,
          "PHOTO_STORAGE_UNAVAILABLE",
          "O armazenamento de fotos está indisponível.",
        );
      await storage.remove(mediaPath(id));
    }
    return { ok: true as const };
  });
}
/** Removes stored post images before the account rows are deleted. */
export async function deleteUserPostMedia(
  tx: Tx,
  userId: string,
  storage?: ObjectStorage,
) {
  const rows = await tx
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.author, userId), eq(posts.image, true)));
  if (rows.length && !storage)
    throw new AppError(
      503,
      "PHOTO_STORAGE_UNAVAILABLE",
      "O armazenamento de fotos está indisponível.",
    );
  for (const row of rows) await storage?.remove(mediaPath(row.id));
}
export async function report(
  db: Db,
  userId: string,
  id: string,
  commentId?: string,
) {
  return db.transaction(async (tx) => {
    await tx
      .select({ id: posts.id })
      .from(posts)
      .where(eq(posts.id, id))
      .for("update");
    const post = await access(tx, userId, id);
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
                visibleAuthor(comments.author, userId),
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
      .where(
        and(
          eq(reports.postId, id),
          eq(reports.targetId, targetId),
          isNull(reports.reviewedAt),
        ),
      );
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
