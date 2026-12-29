import { plateSizes } from "@rigor/domain";
import {
  type ApproxLocation,
  approxLocation,
  nearestGym,
} from "@rigor/domain/location";
import { normalizeStack, stackEquipment } from "@rigor/domain/stack";
import type { Equipment, GymPreset, StackValues } from "@rigor/shared-types";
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
  stacks?: StackValues;
};

export {
  assertStackPhoto,
  openAiStackVision,
  readStack,
  type StackVision,
} from "./scan";

export async function ownsGym(db: Db, userId: string, id: string) {
  const [row] = await db
    .select({ id: gyms.id })
    .from(gyms)
    .where(owner(userId, id));
  return Boolean(row);
}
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
      stacks: profile.stacks ?? {},
      active: true,
    })
    .returning();
}
// Called with the user row already locked by the training start transaction.
export async function activeGymId(tx: Tx, userId: string) {
  return (await initial(tx, userId)).find((row) => row.active)?.id;
}
export async function activeGymName(tx: Tx, userId: string) {
  const gym = (await initial(tx, userId)).find((row) => row.active);
  return gym && gym.preset !== "home" ? gym.name : undefined;
}
/** One saved gym's kit, for training there once ("Treinar em outro lugar"). */
export async function gymKit(tx: Tx, userId: string, id: string) {
  const gym = (await initial(tx, userId)).find((row) => row.id === id);
  if (!gym) throw missing();
  return {
    id: gym.id,
    name: gym.name,
    equipment: gym.equipment,
    plates: gym.plates,
    stacks: gym.stacks,
  };
}
export async function listGyms(db: Db, userId: string) {
  return db.transaction((tx) => exportGyms(tx, userId));
}
/** Gyms inside the caller's transaction (also used by the data export). */
export async function exportGyms(tx: Tx, userId: string) {
  await lockUser(tx, userId);
  const rows = await initial(tx, userId);
  return {
    items: rows.map(({ userId: _, approxLat, approxLng, ...item }) => ({
      ...item,
      location: located(approxLat, approxLng),
    })),
  };
}
const located = (
  lat: number | null,
  lng: number | null,
): ApproxLocation | null =>
  lat === null || lng === null ? null : { lat, lng };
const invalidLocation = () =>
  new AppError(400, "GYM_INVALID_LOCATION", "Localização inválida.");
/** Saves (rounded to ~100 m) or clears the gym's approximate location. */
export async function setGymLocation(
  db: Db,
  userId: string,
  id: string,
  input: { lat: number; lng: number } | null,
) {
  const location = input ? approxLocation(input) : null;
  if (input && !location) throw invalidLocation();
  const updated = await db
    .update(gyms)
    .set({ approxLat: location?.lat ?? null, approxLng: location?.lng ?? null })
    .where(owner(userId, id))
    .returning({ id: gyms.id });
  if (!updated.length) throw missing();
  return { location };
}
/**
 * Suggests switching to a saved, non-active gym near the given position. The
 * position is only compared in memory and is never stored or logged.
 */
export async function nearbyGym(
  db: Db,
  userId: string,
  input: { lat: number; lng: number },
) {
  const here = approxLocation(input);
  if (!here) throw invalidLocation();
  const rows = await db
    .select({
      id: gyms.id,
      name: gyms.name,
      active: gyms.active,
      approxLat: gyms.approxLat,
      approxLng: gyms.approxLng,
    })
    .from(gyms)
    .where(eq(gyms.userId, userId));
  const near = nearestGym(
    rows.map((row) => ({
      ...row,
      location: located(row.approxLat, row.approxLng),
    })),
    here,
  );
  return {
    gym: near && !near.active ? { id: near.id, name: near.name } : null,
  };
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
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const rows = await initial(tx, userId);
    const current = id ? rows.find((row) => row.id === id) : undefined;
    if (id && !current) throw missing();
    const provided = input.stacks ?? current?.stacks;
    const stacks: StackValues = {};
    for (const piece of stackEquipment) {
      const values = provided?.[piece];
      if (!values?.length || !input.equipment.includes(piece)) continue;
      const normalized = normalizeStack(values, "kg");
      if (!normalized.length)
        throw new AppError(
          400,
          "GYM_INVALID_STACK",
          "Confira a faixa de cargas.",
        );
      stacks[piece] = normalized;
    }
    const data = { ...input, stacks, name: input.name.trim() };
    if (id && current) {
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
/** After a claim replaces the plan, the gym from the adopted onboarding becomes the active one. */
export async function adoptProfileGym(
  tx: Tx,
  userId: string,
  profile: {
    gymName: string;
    preset: GymPreset;
    equipment: Equipment[];
    plates: number[];
    stacks?: StackValues;
  },
) {
  const rows = await tx
    .select({ id: gyms.id, name: gyms.name, preset: gyms.preset })
    .from(gyms)
    .where(eq(gyms.userId, userId));
  if (!rows.length) return;
  const data = {
    name: profile.gymName,
    preset: profile.preset,
    equipment: profile.equipment,
    plates: profile.plates,
    stacks: profile.stacks ?? {},
  };
  await tx.update(gyms).set({ active: false }).where(eq(gyms.userId, userId));
  // Redoing onboarding with the same place reuses that gym (and its records)
  // instead of piling up copies of "Minha academia".
  const same = rows.find(
    (row) =>
      row.preset === profile.preset &&
      row.name.trim().toLowerCase() === profile.gymName.trim().toLowerCase(),
  );
  if (same) {
    await tx
      .update(gyms)
      .set({ ...data, active: true })
      .where(owner(userId, same.id));
    return;
  }
  await tx.insert(gyms).values({
    id: Bun.randomUUIDv7(),
    userId,
    ...data,
    active: true,
  });
}
