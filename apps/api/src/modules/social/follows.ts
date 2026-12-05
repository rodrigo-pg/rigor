import { and, count, eq, sql } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { blocks } from "./block-schema";
import { comments, posts } from "./feed-schema";
import { follows, profiles } from "./follow-schema";

const missing = () =>
  new AppError(404, "SOCIAL_PROFILE_NOT_FOUND", "Perfil não encontrado.");
export const handlePattern = "^[a-z0-9._]{3,20}$";

export async function myProfile(db: Db | Tx, userId: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!profile) return { profile: null };
  const [[followers], [following]] = await Promise.all([
    db
      .select({ value: count() })
      .from(follows)
      .where(eq(follows.followee, userId)),
    db
      .select({ value: count() })
      .from(follows)
      .where(eq(follows.follower, userId)),
  ]);
  return {
    profile: {
      handle: profile.handle,
      displayName: profile.displayName,
      public: profile.public,
      autoPostRecords: profile.autoPostRecords,
      followers: followers?.value ?? 0,
      following: following?.value ?? 0,
    },
  };
}
export async function saveProfile(
  db: Db,
  userId: string,
  input: {
    handle: string;
    displayName: string;
    public: boolean;
    autoPostRecords?: boolean;
  },
) {
  const handle = input.handle.trim().toLowerCase();
  const displayName = input.displayName.trim();
  if (!new RegExp(handlePattern).test(handle) || displayName.length < 2)
    throw new AppError(
      400,
      "SOCIAL_PROFILE_INVALID",
      "Confira o nome de usuário e o nome exibido.",
    );
  const values = {
    handle,
    displayName,
    public: input.public,
    autoPostRecords: input.autoPostRecords ?? false,
  };
  try {
    await db
      .insert(profiles)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: profiles.userId, set: values });
  } catch (error) {
    const cause =
      error instanceof Error && error.cause instanceof Error
        ? error.cause
        : error;
    if (cause instanceof Error && "code" in cause && cause.code === "23505")
      throw new AppError(
        409,
        "SOCIAL_HANDLE_TAKEN",
        "Esse nome de usuário já está em uso.",
      );
    throw error;
  }
  return myProfile(db, userId);
}
async function target(db: Db, viewer: string, handle: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(
      and(
        eq(profiles.handle, handle.toLowerCase()),
        sql`not exists (select 1 from ${blocks} b where (b.blocker = ${viewer} and b.blocked = ${profiles.userId}) or (b.blocked = ${viewer} and b.blocker = ${profiles.userId}))`,
      ),
    );
  return profile;
}
export async function findProfile(db: Db, viewer: string, handle: string) {
  const profile = await target(db, viewer, handle);
  const [follow] = profile
    ? await db
        .select()
        .from(follows)
        .where(
          and(
            eq(follows.follower, viewer),
            eq(follows.followee, profile.userId),
          ),
        )
    : [];
  if (!profile || (!profile.public && !follow && profile.userId !== viewer))
    throw missing();
  return {
    handle: profile.handle,
    displayName: profile.displayName,
    following: Boolean(follow),
    mine: profile.userId === viewer,
  };
}
export async function follow(
  db: Db,
  viewer: string,
  handle: string,
  active: boolean,
) {
  const profile = await target(db, viewer, handle);
  if (!profile || profile.userId === viewer) throw missing();
  if (!active) {
    await db
      .delete(follows)
      .where(
        and(eq(follows.follower, viewer), eq(follows.followee, profile.userId)),
      );
    return { following: false };
  }
  if (!profile.public) throw missing();
  await db
    .insert(follows)
    .values({ follower: viewer, followee: profile.userId })
    .onConflictDoNothing();
  return { following: true };
}
/** Personal social data for the account export; other people's identities are not included. */
export async function exportSocial(db: Db | Tx, userId: string) {
  const [profile, following, followers, ownPosts, ownComments, blocked] =
    await Promise.all([
      myProfile(db, userId),
      db
        .select({ handle: profiles.handle })
        .from(follows)
        .innerJoin(profiles, eq(profiles.userId, follows.followee))
        .where(eq(follows.follower, userId)),
      db
        .select({ value: count() })
        .from(follows)
        .where(eq(follows.followee, userId)),
      db
        .select({
          id: posts.id,
          groupId: posts.groupId,
          body: posts.body,
          workout: posts.workout,
          records: posts.records,
          createdAt: posts.createdAt,
        })
        .from(posts)
        .where(eq(posts.author, userId)),
      db
        .select({
          id: comments.id,
          postId: comments.postId,
          body: comments.body,
        })
        .from(comments)
        .where(eq(comments.author, userId)),
      db
        .select({ value: count() })
        .from(blocks)
        .where(eq(blocks.blocker, userId)),
    ]);
  return {
    profile: profile.profile,
    following: following.map((row) => row.handle),
    followers: followers[0]?.value ?? 0,
    posts: ownPosts,
    comments: ownComments,
    blockedCount: blocked[0]?.value ?? 0,
  };
}
/** Opt-in: posts the session's new load records to followers once per session. */
export async function postSessionRecords(
  tx: Tx,
  userId: string,
  sessionId: string,
  records: { exerciseId: string; name: string; loadKg: number }[],
) {
  if (!records.length) return;
  const [profile] = await tx
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!profile?.autoPostRecords) return;
  const shown = records.slice(0, 3);
  // pt-BR body kept for exports and older clients; apps render `records`.
  const body = `Novo recorde: ${shown
    .map((item) => `${item.name} ${item.loadKg.toLocaleString("pt-BR")} kg`)
    .join(" · ")}`;
  await tx
    .insert(posts)
    .values({
      id: Bun.randomUUIDv7(),
      author: userId,
      body,
      records: shown.map(({ exerciseId, loadKg }) => ({ exerciseId, loadKg })),
      sourceSessionId: sessionId,
    })
    .onConflictDoNothing();
}
