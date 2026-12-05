import { and, count, desc, eq, isNull } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { comments, posts, reports } from "./feed-schema";
import { groups } from "./schema";

const missing = () =>
  new AppError(404, "SOCIAL_MODERATION_NOT_FOUND", "Revisão não encontrada.");
async function assertOwner(
  db: Db | Tx,
  userId: string,
  groupId: string,
  lock = false,
) {
  const lookup = db
    .select({ id: groups.id })
    .from(groups)
    .where(and(eq(groups.id, groupId), eq(groups.owner, userId)));
  const [group] = await (lock ? lookup.for("update") : lookup);
  if (!group) throw missing();
}
export async function moderationQueue(db: Db, userId: string, groupId: string) {
  await assertOwner(db, userId, groupId);
  const rows = await db
    .select({
      postId: posts.id,
      targetId: reports.targetId,
      postBody: posts.body,
      postHidden: posts.hidden,
      postAuthor: posts.author,
      commentId: comments.id,
      commentBody: comments.body,
      commentHidden: comments.hidden,
      commentAuthor: comments.author,
      total: count(reports.id),
    })
    .from(reports)
    .innerJoin(posts, eq(reports.postId, posts.id))
    .innerJoin(
      groups,
      and(eq(groups.id, posts.groupId), eq(groups.owner, userId)),
    )
    .leftJoin(
      comments,
      and(eq(reports.targetId, comments.id), eq(comments.postId, posts.id)),
    )
    .where(and(eq(posts.groupId, groupId), isNull(reports.reviewedAt)))
    .groupBy(posts.id, reports.targetId, comments.id)
    .orderBy(desc(count(reports.id)), desc(reports.targetId))
    .limit(50);
  return {
    items: rows.flatMap((row) => {
      const isPost = row.targetId === row.postId;
      if (!isPost && !row.commentId) return [];
      return [
        {
          postId: row.postId,
          targetId: row.targetId,
          kind: isPost ? ("post" as const) : ("comment" as const),
          body: (isPost ? row.postBody : row.commentBody) ?? "",
          hidden: (isPost ? row.postHidden : row.commentHidden) ?? false,
          mine: (isPost ? row.postAuthor : row.commentAuthor) === userId,
          total: row.total,
        },
      ];
    }),
  };
}
export async function reviewReports(
  db: Db,
  userId: string,
  groupId: string,
  postId: string,
  targetId: string,
  decision: "hide" | "keep",
) {
  return db.transaction(async (tx) => {
    await assertOwner(tx, userId, groupId, true);
    const [post] = await tx
      .select()
      .from(posts)
      .where(and(eq(posts.id, postId), eq(posts.groupId, groupId)))
      .for("update");
    if (!post) throw missing();
    const commentCondition = and(
      eq(comments.id, targetId),
      eq(comments.postId, postId),
    );
    const target =
      targetId === postId
        ? post
        : (await tx.select().from(comments).where(commentCondition))[0];
    if (!target) throw missing();
    if (decision === "keep" && target.author === userId)
      throw new AppError(
        403,
        "SOCIAL_MODERATION_CONFLICT",
        "Você não pode aprovar seu próprio conteúdo denunciado.",
      );
    const resolved = await tx
      .update(reports)
      .set({ decision, reviewedAt: new Date() })
      .where(
        and(
          eq(reports.postId, postId),
          eq(reports.targetId, targetId),
          isNull(reports.reviewedAt),
        ),
      )
      .returning({ id: reports.id });
    if (!resolved.length) throw missing();
    const hidden = decision === "hide";
    if (targetId === postId)
      await tx.update(posts).set({ hidden }).where(eq(posts.id, postId));
    else await tx.update(comments).set({ hidden }).where(commentCondition);
    return { ok: true as const };
  });
}
