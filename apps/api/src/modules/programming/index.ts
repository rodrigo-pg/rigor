import { makeProgram, plateSizes } from "@rigor/domain";
import {
  creatorPlans,
  programFromCreatorPlan,
  rebuildProgram,
} from "@rigor/domain/creator-plans";
import { needsLightDay } from "@rigor/domain/hybrid";
import {
  adaptInjuries,
  type InjuryResponse,
  injuryInterval,
} from "@rigor/domain/injury";
import type { Injury, OnboardingInput } from "@rigor/shared-types";
import { eq } from "drizzle-orm";
import type { Db, Tx } from "../../platform/db";
import { AppError, type Auth } from "../../platform/http";
import { programs } from "../../platform/schema";
import { lockUser } from "../identity";

export async function getProgram(db: Db | Tx, userId: string) {
  return (
    await db.select().from(programs).where(eq(programs.userId, userId))
  )[0];
}
/** Withdraws health consent: removes injury restrictions and rebuilds the plan without them. */
export async function revokeHealthData(tx: Tx, userId: string) {
  const current = await getProgram(tx, userId);
  if (!current) return;
  const profile = { ...current.profile, injuries: [] };
  await tx
    .update(programs)
    .set({
      profile,
      program: rebuildProgram(current.program, profile),
      healthConsentAt: null,
      injuryReviews: {},
    })
    .where(eq(programs.userId, userId));
}
/** Caller must hold the user lock and verify Premium in the same transaction. */
export async function startCreatorPlan(
  tx: Tx,
  userId: string,
  planId: string,
  hasActive: (tx: Tx) => Promise<boolean>,
) {
  const plan = creatorPlans.find((item) => item.id === planId);
  if (!plan)
    throw new AppError(404, "CREATOR_PLAN_NOT_FOUND", "Plano não encontrado.");
  const current = await getProgram(tx, userId);
  if (!current)
    throw new AppError(
      404,
      "PROGRAM_NOT_FOUND",
      "Monte seu perfil antes de escolher um plano.",
    );
  if (await hasActive(tx))
    throw new AppError(
      409,
      "TRAINING_IN_PROGRESS",
      "Finalize o treino antes de trocar de plano.",
    );
  const program = {
    ...programFromCreatorPlan(plan, current.profile),
    startedAt: new Date().toISOString(),
  };
  if (!program.days.some((day) => day.exercises.length || day.blocks?.length))
    throw new AppError(
      422,
      "PROGRAM_NO_EXERCISES",
      "Não há exercícios compatíveis.",
    );
  await tx.update(programs).set({ program }).where(eq(programs.userId, userId));
  return { ...program, profile: current.profile };
}
/** 7 days (6+ for beginners) need cardio or mobility for a light day. */
function requireLightDay(input: OnboardingInput) {
  if (
    needsLightDay(
      new Set(input.days).size,
      input.experience,
      input.modalities ?? ["strength"],
    )
  )
    throw new AppError(
      422,
      "ROUTINE_LIGHT_DAY_REQUIRED",
      "Com tantos dias na semana, escolha também cardio ou mobilidade para ter um dia leve.",
    );
}
export async function saveProgram(
  db: Db,
  auth: Auth,
  input: OnboardingInput,
  consent?: "v1",
) {
  if (input.injuries.length && !consent)
    throw new AppError(
      422,
      "HEALTH_CONSENT_REQUIRED",
      "Autorize o uso dos dados de saúde antes de informar lesões.",
    );
  if (input.plates.some((value) => !plateSizes.includes(value)))
    throw new AppError(400, "REQUEST_INVALID", "Anilha inválida.");
  requireLightDay(input);
  const program = makeProgram(input);
  if (!program.days.some((day) => day.exercises.length || day.blocks?.length))
    throw new AppError(
      422,
      "PROGRAM_NO_EXERCISES",
      "Não há exercícios compatíveis.",
    );
  return db.transaction(async (tx) => {
    if ((await lockUser(tx, auth.userId))?.claimed)
      throw new AppError(
        409,
        "AUTH_ALREADY_CLAIMED",
        "Esta sessão já foi vinculada.",
      );
    const current = await getProgram(tx, auth.userId);
    if (current) return current.program;
    const saved = { ...program, startedAt: new Date().toISOString() };
    await tx.insert(programs).values({
      userId: auth.userId,
      profile: input,
      program: saved,
      healthConsentAt: consent ? new Date() : null,
    });
    return saved;
  });
}
export async function checkInInjury(
  db: Db,
  userId: string,
  region: Injury["region"],
  answer: InjuryResponse,
  hasActive: (tx: Tx) => Promise<boolean>,
) {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const current = await getProgram(tx, userId);
    if (
      !current?.healthConsentAt ||
      !current.profile.injuries.some((injury) => injury.region === region)
    )
      throw new AppError(404, "INJURY_NOT_FOUND", "Restrição não encontrada.");
    if (await hasActive(tx))
      throw new AppError(
        409,
        "TRAINING_IN_PROGRESS",
        "Finalize o treino antes de atualizar a restrição.",
      );
    const now = new Date();
    const last = current.injuryReviews[region];
    if (last && now.getTime() - Date.parse(last.at) < injuryInterval)
      throw new AppError(
        409,
        "INJURY_CHECKIN_NOT_DUE",
        "O próximo check-in abre duas semanas após a última resposta.",
      );
    const injuries = adaptInjuries(current.profile, region, answer).map(
      (injury) =>
        injury.region === region
          ? { ...injury, lastCheckInAt: now.toISOString() }
          : injury,
    );
    const profile = { ...current.profile, injuries };
    const program =
      answer === "same"
        ? current.program
        : rebuildProgram(current.program, profile);
    await tx
      .update(programs)
      .set({
        program,
        profile,
        injuryReviews: {
          ...current.injuryReviews,
          [region]: { at: now.toISOString(), answer },
        },
      })
      .where(eq(programs.userId, userId));
    return { program, profile };
  });
}
/**
 * Changes the hybrid routine (modalities, priority, cardio type) and rebuilds
 * the week from the stored profile. Blocked while a workout is in progress.
 */
export async function updateRoutine(
  tx: Tx,
  userId: string,
  routine: Pick<OnboardingInput, "modalities"> &
    Partial<
      Pick<
        OnboardingInput,
        "priority" | "cardio" | "focus" | "days" | "durationMin"
      >
    >,
  hasActive: (tx: Tx) => Promise<boolean>,
) {
  const current = await getProgram(tx, userId);
  if (!current)
    throw new AppError(404, "PROGRAM_NOT_FOUND", "Monte seu plano primeiro.");
  if (await hasActive(tx))
    throw new AppError(
      409,
      "TRAINING_IN_PROGRESS",
      "Finalize o treino antes de trocar de plano.",
    );
  // Only the fields sent change; the rest of the profile stays.
  const profile: OnboardingInput = {
    ...current.profile,
    ...Object.fromEntries(
      Object.entries(routine).filter(([, value]) => value !== undefined),
    ),
  };
  requireLightDay(profile);
  // A new routine restarts the cycle at day A.
  const program = {
    ...makeProgram(profile),
    startedAt: new Date().toISOString(),
  };
  if (!program.days.some((day) => day.exercises.length || day.blocks?.length))
    throw new AppError(
      422,
      "PROGRAM_NO_EXERCISES",
      "Não há exercícios compatíveis.",
    );
  await tx
    .update(programs)
    .set({ profile, program })
    .where(eq(programs.userId, userId));
  return { ...program, profile };
}
export async function updateProgramGym(
  tx: Tx,
  userId: string,
  gym: {
    name: string;
    preset: OnboardingInput["preset"];
    equipment: OnboardingInput["equipment"];
    plates: number[];
    stacks?: OnboardingInput["stacks"];
  },
) {
  const active = await getProgram(tx, userId);
  if (!active)
    throw new AppError(
      404,
      "PROGRAM_NOT_FOUND",
      "Monte seu plano antes de escolher uma academia.",
    );
  const profile = {
    ...active.profile,
    gymName: gym.name,
    preset: gym.preset,
    equipment: gym.equipment,
    plates: gym.plates,
    stacks: gym.stacks ?? {},
  };
  const program = rebuildProgram(active.program, profile);
  if (!program.days.some((day) => day.exercises.length || day.blocks?.length))
    throw new AppError(
      422,
      "PROGRAM_NO_EXERCISES",
      "Não há exercícios compatíveis.",
    );
  await tx
    .update(programs)
    .set({ profile, program })
    .where(eq(programs.userId, userId));
}
export async function claimProgram(
  tx: Tx,
  from: string,
  to: string,
  strategy?: "keep_existing" | "use_new",
) {
  const old = await getProgram(tx, from);
  if (!old)
    throw new AppError(404, "PROGRAM_NOT_FOUND", "Plano não encontrado.");
  const existing = await getProgram(tx, to);
  if (existing && !strategy)
    throw new AppError(
      409,
      "AUTH_CLAIM_CONFLICT",
      "Você já tem um plano nesta conta. Escolha qual manter.",
    );
  if (existing && strategy === "keep_existing") {
    await tx.delete(programs).where(eq(programs.userId, from));
    return { ...existing, replaced: false };
  }
  if (existing) await tx.delete(programs).where(eq(programs.userId, to));
  await tx
    .update(programs)
    .set({ userId: to })
    .where(eq(programs.userId, from));
  return { ...old, replaced: Boolean(existing) };
}
