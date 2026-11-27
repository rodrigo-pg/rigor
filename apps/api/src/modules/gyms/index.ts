import { plateSizes } from "@rigor/domain";
import type { Equipment, GymPreset } from "@rigor/shared-types";
import { and, eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError } from "../../platform/http";
import { lockUser } from "../identity";
import { getProgram, updateProgramGym } from "../programming";
import { hasActiveSession } from "../training";
import { gyms } from "./schema";

type Input = {
  name: string;
  preset: GymPreset;
  equipment: Equipment[];
  plates: number[];
};
const missing = () =>
  new AppError(404, "GYM_NOT_FOUND", "Academia não encontrada.");
async function assertIdle(tx: Tx, userId: string) {
  if (await hasActiveSession(tx, userId))
    throw new AppError(
      409,
      "GYM_TRAINING_ACTIVE",
      "Conclua o treino antes de trocar a academia ativa.",
    );
}
const owner = (userId: string, id: string) =>
  and(eq(gyms.userId, userId), eq(gyms.id, id));
async function initial(tx: Tx, userId: string) {
  const rows = await tx.select().from(gyms).where(eq(gyms.userId, userId));
  if (rows.length) return rows;
  const profile = (await getProgram(tx, userId))?.profile;
  if (!profile) return [];
  return tx
    .insert(gyms)
    .values({
      id: Bun.randomUUIDv7(),
      userId,
      name: profile.gymName,
      preset: profile.preset,
      equipment: profile.equipment,
      plates: profile.plates,
      active: true,
    })
    .returning();
}
export async function listGyms(db: Db, userId: string) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const rows = await initial(tx, userId);
    return { items: rows.map(({ userId: _, ...item }) => item) };
  });
}
export async function saveGym(
  db: Db,
  userId: string,
  input: Input,
  id?: string,
) {
  if (
    input.name.trim().length < 2 ||
    input.plates.some((value) => !plateSizes.includes(value))
  )
    throw new AppError(400, "GYM_INVALID", "Confira os dados da academia.");
  const data = { ...input, name: input.name.trim() };
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const rows = await initial(tx, userId);
    if (id) {
      const current = rows.find((row) => row.id === id);
      if (!current) throw missing();
      if (current.active) {
        await assertIdle(tx, userId);
        await updateProgramGym(tx, userId, data);
      }
      await tx.update(gyms).set(data).where(owner(userId, id));
      return { id };
    }
    if (rows.length >= 30)
      throw new AppError(422, "GYM_LIMIT", "Limite de academias atingido.");
    if (!rows.length) await updateProgramGym(tx, userId, data);
    const created = Bun.randomUUIDv7();
    await tx
      .insert(gyms)
      .values({ ...data, id: created, userId, active: !rows.length });
    return { id: created };
  });
}
export async function activateGym(db: Db, userId: string, id: string) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [current] = await tx.select().from(gyms).where(owner(userId, id));
    if (!current) throw missing();
    if (current.active) return { ok: true as const };
    await assertIdle(tx, userId);
    await updateProgramGym(tx, userId, current);
    await tx.update(gyms).set({ active: false }).where(eq(gyms.userId, userId));
    await tx.update(gyms).set({ active: true }).where(owner(userId, id));
    return { ok: true as const };
  });
}
export async function removeGym(db: Db, userId: string, id: string) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [current] = await tx.select().from(gyms).where(owner(userId, id));
    if (!current) throw missing();
    if (current.active)
      throw new AppError(
        409,
        "GYM_ACTIVE",
        "Ative outra academia antes de excluir esta.",
      );
    await tx.delete(gyms).where(owner(userId, id));
    return { ok: true as const };
  });
}
