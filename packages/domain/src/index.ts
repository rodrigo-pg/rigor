import type {
  Block,
  Command,
  Equipment,
  Exercise,
  GymPreset,
  OnboardingInput,
  PlaceKind,
  Prescription,
  Program,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import { ladderOf } from "./calisthenics";
import { libraryExercises } from "./exercise-library";
import { cleanFocus, focusPacks, spreadDays } from "./focus";
import { intervalRounds, planHybrid } from "./hybrid";
import { roundStack, stackLoads } from "./stack";
import { estimatedLoad, type LoadProfile } from "./starting-load";
import { isTimed, startingHold } from "./timed";

export { cleanFocus, focusPacks, spreadDays } from "./focus";
export { holdLimits, isTimed, startingHold, timedExercises } from "./timed";

export const e1rm = (load: number, reps: number, rir = 0) =>
  load * (1 + (reps + rir) / 30);
export const kg = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const plateSizes = [1.25, 2.5, 5, 10, 15, 20, 25];
export const gymEquipment: Record<GymPreset, Equipment[]> = {
  full: [
    "barbell",
    "dumbbells",
    "bench",
    "bands",
    "rack",
    "leg_press",
    "pulldown",
    "cable",
    "leg_curl",
    "leg_extension",
    "smith",
  ],
  small: ["dumbbells", "bench", "bands", "pulldown", "leg_extension"],
  home: ["dumbbells", "bands"],
};
export function plates(target: number, inventory: readonly number[], bar = 20) {
  const sums = new Map<number, number[]>([[0, []]]);
  const limit = Math.max(0, (target * 1.01 - bar) / 2);
  for (const plate of [...inventory].sort((a, b) => b - a)) {
    if (!plateSizes.includes(plate)) continue;
    for (const [sum, used] of [...sums]) {
      const next = sum + plate;
      if (next > limit) continue;
      const candidate = [...used, plate];
      const existing = sums.get(next);
      const firstDifference = existing
        ? candidate.findIndex((value, i) => value !== existing[i])
        : -1;
      if (
        !existing ||
        candidate.length < existing.length ||
        (candidate.length === existing.length &&
          firstDifference >= 0 &&
          (candidate[firstDifference] ?? 0) > (existing[firstDifference] ?? 0))
      )
        sums.set(next, candidate);
    }
  }
  const best = Math.max(...sums.keys());
  return { loadKg: bar + 2 * best, perSide: sums.get(best) ?? [] };
}

function exercise(
  id: string,
  name: string,
  muscle: string,
  pattern: string,
  equipment: Equipment[],
  loadKind: Exercise["loadKind"],
  ...steps: string[]
): Exercise {
  return { id, name, muscle, pattern, equipment, loadKind, steps };
}
export const exercises: Exercise[] = [
  exercise(
    "bench-press",
    "Supino reto",
    "Peito",
    "push",
    ["barbell", "bench", "rack"],
    "bar",
    "Apoie os pés no chão e firme as escápulas.",
    "Desça a barra com controle. Retorne sem perder o apoio.",
  ),
  exercise(
    "barbell-row",
    "Remada curvada",
    "Costas",
    "pull",
    ["barbell"],
    "bar",
    "Incline o tronco sem arredondar as costas.",
    "Puxe a barra em direção à cintura.",
  ),
  exercise(
    "squat",
    "Agachamento livre",
    "Pernas",
    "squat",
    ["barbell", "rack"],
    "bar",
    "Firme os pés e estabilize o tronco.",
    "Flexione quadris e joelhos até uma amplitude confortável.",
  ),
  exercise(
    "deadlift",
    "Levantamento terra",
    "Posterior",
    "hinge",
    ["barbell"],
    "bar",
    "Posicione a barra sobre o meio do pé.",
    "Empurre o chão e estenda os quadris sem puxar com os braços.",
  ),
  exercise(
    "incline-press",
    "Supino inclinado c/ halteres",
    "Peito",
    "push",
    ["dumbbells", "bench"],
    "dumbbell",
    "Ajuste a inclinação do banco antes de pegar os halteres.",
    "Desça os halteres sob controle e suba sem bater um no outro.",
  ),
  exercise(
    "pulldown",
    "Puxada pegada neutra",
    "Costas",
    "pull",
    ["pulldown"],
    "stack",
    "Ajuste o apoio das coxas.",
    "Leve os cotovelos para baixo sem balançar o tronco.",
  ),
  exercise(
    "stiff",
    "Stiff",
    "Posterior",
    "hinge",
    ["dumbbells"],
    "dumbbell",
    "Mantenha uma leve flexão dos joelhos.",
    "Leve os quadris para trás e mantenha os halteres perto das pernas.",
  ),
  exercise(
    "leg-press",
    "Leg press 45°",
    "Pernas",
    "squat",
    ["leg_press"],
    "stack",
    "Firme os pés na plataforma.",
    "Desça sem perder o contato do quadril com o banco.",
  ),
  exercise(
    "leg-curl",
    "Cadeira flexora",
    "Posterior",
    "hinge",
    ["leg_curl"],
    "stack",
    "Alinhe os joelhos ao eixo da máquina.",
    "Flexione os joelhos e controle a volta.",
  ),
  exercise(
    "leg-extension",
    "Cadeira extensora",
    "Pernas",
    "squat",
    ["leg_extension"],
    "stack",
    "Alinhe os joelhos ao eixo da máquina.",
    "Estenda os joelhos sem impulso.",
  ),
  exercise(
    "calf",
    "Panturrilha em pé",
    "Pernas",
    "calf",
    [],
    "body",
    "Segure num apoio estável.",
    "Eleve os calcanhares e desça devagar.",
  ),
  exercise(
    "push-up",
    "Flexão de braços",
    "Peito",
    "push",
    [],
    "body",
    "Alinhe cabeça, tronco e quadril.",
    "Flexione os cotovelos e suba mantendo a postura.",
  ),
  exercise(
    "one-arm-row",
    "Remada unilateral",
    "Costas",
    "pull",
    ["dumbbells"],
    "dumbbell",
    "Apoie a mão livre numa superfície firme.",
    "Remate com o cotovelo próximo ao tronco sem girar o corpo.",
  ),
  exercise(
    "split-squat",
    "Agachamento dividido",
    "Pernas",
    "squat",
    [],
    "body",
    "Adote uma base dividida estável.",
    "Flexione os joelhos sem perder o equilíbrio.",
  ),
  exercise(
    "bridge",
    "Ponte de glúteos",
    "Posterior",
    "hinge",
    [],
    "body",
    "Deite com os pés apoiados e joelhos flexionados.",
    "Eleve o quadril sem arquear a lombar.",
  ),
  exercise(
    "lateral-raise",
    "Elevação lateral",
    "Ombros",
    "overhead",
    ["dumbbells"],
    "dumbbell",
    "Eleve os braços até uma altura confortável.",
    "Desça sem soltar o peso.",
  ),
  exercise(
    "curl",
    "Rosca direta",
    "Braços",
    "curl",
    ["dumbbells"],
    "dumbbell",
    "Mantenha os cotovelos junto ao tronco.",
    "Flexione os braços e desça devagar.",
  ),
  exercise(
    "smith-squat",
    "Agachamento no smith",
    "Pernas",
    "squat",
    ["smith"],
    "bar",
    "Ajuste os travamentos antes da série.",
    "Desça de forma controlada.",
  ),
  ...libraryExercises,
];
export function canUse(
  ex: Exercise,
  input: Pick<OnboardingInput, "equipment" | "injuries">,
) {
  return (
    ex.equipment.every((item) => input.equipment.includes(item)) &&
    !input.injuries.some(
      (injury) =>
        injury.trialExerciseId !== ex.id &&
        injury.triggers.some(
          (trigger) =>
            (trigger === "deep_flexion" ? "squat" : trigger) === ex.pattern,
        ),
    )
  );
}
export function warmupSets(
  item: Prescription,
  inventory: readonly number[] = [],
) {
  if (
    item.role !== "main" ||
    item.loadKg < 40 ||
    item.exercise.loadKind === "body"
  )
    return [];
  const kind = item.exercise.loadKind;
  const round = (load: number) =>
    kind === "bar"
      ? plates(load, inventory).loadKg
      : kind === "stack" && item.stackKg?.length
        ? roundStack(load, item.stackKg)
        : Math.floor(load / (kind === "stack" ? 5 : 2)) *
          (kind === "stack" ? 5 : 2);
  const ramps = [
    { loadKg: round(item.loadKg * 0.5), reps: 5 },
    { loadKg: round(item.loadKg * 0.75), reps: 3 },
  ];
  const result = kind === "bar" ? [{ loadKg: 20, reps: 10 }, ...ramps] : ramps;
  // Keep two sets even when the available plates only allow an empty bar.
  return result.filter(
    ({ loadKg }, index) =>
      loadKg > 0 &&
      loadKg < item.loadKg &&
      (index !== 1 || kind !== "bar" || loadKg > 20),
  );
}
export function estimateDuration(
  items: readonly Prescription[],
  inventory: readonly number[] = [],
) {
  return Math.ceil(
    items.reduce(
      (acc, ex) =>
        acc +
        ex.sets * (40 + ex.restSec) +
        90 +
        60 * warmupSets(ex, inventory).length,
      0,
    ) / 60,
  );
}
export function fitDuration(
  items: readonly Prescription[],
  minutes: number,
  inventory: readonly number[] = [],
) {
  const next = items.map((item) => ({ ...item }));
  // Regular accessories give way first; priority ones (core base, focus)
  // only after them.
  const trim = (priority: boolean) => {
    const acc = next
      .filter(
        (item) =>
          item.role === "accessory" &&
          Boolean(item.priority) === priority &&
          item.sets > 2,
      )
      .sort((a, b) => b.sets - a.sets)[0];
    if (acc) {
      acc.sets--;
      return true;
    }
    const last = next
      .map(
        (item) =>
          item.role === "accessory" && Boolean(item.priority) === priority,
      )
      .lastIndexOf(true);
    if (last < 0) return false;
    next.splice(last, 1);
    return true;
  };
  while (estimateDuration(next, inventory) > minutes) {
    if (trim(false) || trim(true)) continue;
    const secondary = next.find(
      (item) => item.role === "secondary" && item.sets > 2,
    );
    if (!secondary) break;
    secondary.sets--;
  }
  return next;
}
const patterns: Record<string, string[]> = {
  Superior: ["push", "pull", "push", "pull", "overhead", "triceps", "curl"],
  Inferior: ["squat", "hinge", "squat", "hinge", "calf"],
  "Corpo inteiro": ["squat", "push", "pull", "hinge", "calf"],
  Empurrar: ["push", "push", "overhead", "triceps"],
  Puxar: ["pull", "pull", "hinge", "curl"],
  Pernas: ["squat", "hinge", "squat", "calf"],
};
// Core options in order of preference; holds (plank…) are timed sets.
const coreBeginner = [
  "plank",
  "dead-bug",
  "crunch",
  "side-plank",
  "bird-dog",
  "reverse-crunch",
];
const coreTrained = [
  "cable-crunch",
  "hanging-knee-raise",
  "ab-wheel-barbell",
  "side-plank",
  "reverse-crunch",
  "pallof-press",
  "band-pallof-press",
  "crunch",
  "russian-twist",
  "dead-bug",
];
/**
 * Days that get the core base: twice a week (ACSM 2009: 2–3 days per muscle
 * group), preferring lower-body and full-body days, as far apart as possible.
 */
export function coreDays(split: readonly string[], times = 2) {
  return spreadDays(split, ["Inferior", "Pernas", "Corpo inteiro"], times);
}
/**
 * Extra exercises for the chosen focus areas: day index → exercises with the
 * reps (or seconds) to use. Skips areas hidden by an injury.
 */
export function focusPlan(
  split: readonly string[],
  input: OnboardingInput,
  beginner: boolean,
) {
  const plan = new Map<number, { options: Exercise[]; reps: number }[]>();
  for (const area of cleanFocus(input.focus)) {
    if (area === "core") continue;
    const pack = focusPacks[area];
    if (input.injuries.some((injury) => injury.region === pack.injury))
      continue;
    const rotations = (beginner && pack.beginner) || pack.rotations;
    // Days already holding an extra go last, so two areas spread out.
    const days = spreadDays(split, pack.days, 2, new Set(plan.keys()));
    days.forEach((day, turn) => {
      const options = (rotations[turn % rotations.length] ?? []).flatMap(
        (id) => {
          const found = exercises.find((item) => item.id === id);
          return found && canUse(found, input) ? [found] : [];
        },
      );
      if (!options.length) return;
      plan.set(day, [...(plan.get(day) ?? []), { options, reps: pack.reps }]);
    });
  }
  return plan;
}
export function startingPrescription(
  ex: Exercise,
  input: Pick<OnboardingInput, "lifts" | "injuries" | "plates" | "stacks"> &
    LoadProfile,
  slot: Pick<Prescription, "role" | "sets" | "reps" | "restSec">,
): Prescription {
  const baseline = Object.entries(input.lifts).find(
    ([id]) => id === ex.id,
  )?.[1];
  const fallback = ex.loadKind === "bar" ? 20 : ex.loadKind === "body" ? 0 : 2;
  const target = baseline
    ? e1rm(baseline.loadKg, baseline.reps) / (1 + (slot.reps + 3) / 30)
    : Math.max(fallback, estimatedLoad(ex, input, slot.reps) ?? fallback);
  const trial = input.injuries.some(
    (injury) => injury.trialExerciseId === ex.id,
  );
  const safeTarget = trial ? target * 0.7 : target;
  const loadKg =
    ex.loadKind === "bar"
      ? plates(safeTarget, input.plates).loadKg
      : ex.loadKind === "dumbbell"
        ? Math.max(2, Math.floor(safeTarget / 2) * 2)
        : roundStack(
            // Unconfigured machines: whole 5 kg steps above 20 kg.
            safeTarget >= 20
              ? Math.floor(safeTarget / 5) * 5
              : Math.floor(safeTarget),
            stackLoads(ex, input.stacks) ?? [],
          );
  return {
    exercise: ex,
    ...slot,
    loadKg,
    stackKg: stackLoads(ex, input.stacks),
    ruleId: trial ? "injury_trial" : "first_session",
    ...(trial ? { rir: 3 } : {}),
  };
}
/**
 * Fits a whole day (lifting + cardio + mobility) into `minutes`. Mobility
 * keeps its time (up to a third of the session); a cardio-only day gives the
 * rest to cardio; on lifting days a cardio finisher shrinks first (dropped
 * under 10 min) and lifting fits what is left.
 */
export function fitDay(
  day: TrainingDay,
  minutes: number,
  inventory: readonly number[] = [],
): TrainingDay {
  const mobility = (day.blocks ?? []).filter(
    (block) => block.kind === "mobility",
  );
  const mobilityMin = mobility.reduce(
    (sum, block) => sum + Math.min(block.minutes, Math.floor(minutes / 3)),
    0,
  );
  const lifting = day.exercises.length > 0;
  // The planned lifting keeps its place (trimmed only if it alone overflows);
  // a cardio finisher gets just the time that is really left.
  const liftUsed = lifting
    ? estimateDuration(
        fitDuration(day.exercises, minutes - mobilityMin, inventory),
        inventory,
      )
    : 0;
  let room = minutes - mobilityMin - liftUsed;
  const blocks = (day.blocks ?? []).flatMap((block): Block[] => {
    if (block.kind === "mobility")
      return [
        { ...block, minutes: Math.min(block.minutes, Math.floor(minutes / 3)) },
      ];
    const time = lifting ? Math.min(block.minutes, room) : room;
    if (time < 10) return [];
    room -= time;
    return [
      block.intensity === "intervals"
        ? { ...block, minutes: time, rounds: intervalRounds(time) }
        : { ...block, minutes: time },
    ];
  });
  const extra = blocks.reduce((sum, block) => sum + block.minutes, 0);
  const exercises = fitDuration(
    day.exercises,
    Math.max(15, minutes - extra),
    inventory,
  );
  return {
    ...day,
    exercises,
    ...(day.blocks ? { blocks } : {}),
    durationMin: estimateDuration(exercises, inventory) + extra,
  };
}
/** Builds the plan: lifting only, or the hybrid week when modalities are set. */
export function makeProgram(input: OnboardingInput): Program {
  const modalities = input.modalities ?? [];
  return modalities.length &&
    !(modalities.length === 1 && modalities[0] === "strength")
    ? planHybrid(input, makeStrengthProgram)
    : makeStrengthProgram(input);
}
export function makeStrengthProgram(input: OnboardingInput): Program {
  const beginner =
    input.experience === "new" || input.experience === "beginner";
  const week = [...new Set(input.days)]
    .sort((a, b) => a - b)
    .slice(0, beginner ? 5 : 6);
  const split =
    week.length <= 2 || (week.length === 3 && beginner)
      ? week.map(() => "Corpo inteiro")
      : week.length === 3
        ? ["Superior", "Inferior", "Corpo inteiro"]
        : week.length === 4
          ? ["Superior", "Inferior", "Superior", "Inferior"]
          : beginner
            ? ["Superior", "Inferior", "Superior", "Inferior", "Corpo inteiro"]
            : week.length === 5
              ? ["Empurrar", "Puxar", "Pernas", "Superior", "Inferior"]
              : ["Empurrar", "Puxar", "Pernas", "Empurrar", "Puxar", "Pernas"];
  const title = [...new Set(split)].join(" / ");
  const focus = cleanFocus(input.focus);
  const withCore = coreDays(split, focus.includes("core") ? 3 : 2);
  const extras = focusPlan(split, input, beginner);
  const usedCore = new Set<string>();
  return {
    name: title,
    weeks: 8,
    deloadWeek: 6,
    days: week.map((weekday, index) => {
      const focus = split[index] ?? "Corpo inteiro";
      const selected: Prescription[] = [];
      for (const pattern of patterns[focus] ?? []) {
        const ex = exercises.find(
          (item) =>
            item.pattern === pattern &&
            canUse(item, input) &&
            !selected.some((row) => row.exercise.id === item.id),
        );
        if (!ex) continue;
        const role =
          selected.length === 0
            ? "main"
            : selected.length === 1
              ? "secondary"
              : "accessory";
        const reps =
          input.goal === "strength"
            ? role === "main"
              ? 5
              : role === "secondary"
                ? 8
                : 10
            : role === "main"
              ? input.goal === "health"
                ? 10
                : 8
              : role === "secondary"
                ? 10
                : 12;
        selected.push(
          startingPrescription(ex, input, {
            role,
            sets: role === "main" && !beginner ? 4 : 3,
            reps,
            restSec: role === "main" ? 150 : role === "secondary" ? 120 : 75,
          }),
        );
      }
      // Core base: one rep-based core exercise, a different one each day;
      // stability drills for beginners, loaded/hanging work after that.
      if (withCore.includes(index)) {
        const order = beginner ? coreBeginner : coreTrained;
        const options = order.flatMap((id) => {
          const ex = exercises.find((item) => item.id === id);
          return ex && canUse(ex, input) ? [ex] : [];
        });
        const core =
          options.find((item) => !usedCore.has(item.id)) ?? options[0];
        if (core) {
          usedCore.add(core.id);
          selected.push({
            ...startingPrescription(core, input, {
              role: "accessory",
              sets: 3,
              // Timed holds: `reps` carries the seconds.
              reps: isTimed(core.id) ? startingHold(beginner) : 12,
              restSec: 60,
            }),
            priority: true,
          });
        }
      }
      // Chosen focus areas: priority accessories, skipped if already in the day.
      for (const extra of extras.get(index) ?? []) {
        // First option not already in the day (e.g. lateral raise as the
        // day's overhead exercise).
        const exercise = extra.options.find(
          (item) => !selected.some((row) => row.exercise.id === item.id),
        );
        if (!exercise) continue;
        selected.push({
          ...startingPrescription(exercise, input, {
            role: "accessory",
            sets: 3,
            reps: isTimed(exercise.id) ? startingHold(beginner) : extra.reps,
            restSec: 60,
          }),
          priority: true,
        });
      }
      const fitted = fitDuration(selected, input.durationMin, input.plates);
      return {
        label: String.fromCharCode(65 + index),
        weekday,
        focus,
        exercises: fitted,
        durationMin: estimateDuration(fitted, input.plates),
      };
    }),
  };
}
/** Equipment of the ready-made places in "Treinar em outro lugar". */
export const placeEquipment: Record<PlaceKind, Equipment[]> = {
  hotel: ["dumbbells", "bench", "bands"],
  dumbbells: ["dumbbells", "bands"],
  bodyweight: [],
};
/**
 * Adapts a planned day to another place: exercises the place can't do
 * become another of the same movement (same muscle first) that it can;
 * without one, they are left out. Substitutes start from their own history
 * in `prescribeDay`, so the plan's progression is untouched.
 */
export function adaptDay(
  day: TrainingDay,
  kit: Pick<OnboardingInput, "equipment"> &
    Partial<Pick<OnboardingInput, "plates" | "stacks">>,
  input: OnboardingInput,
): TrainingDay {
  const profile = {
    ...input,
    equipment: kit.equipment,
    plates: kit.plates ?? [],
    stacks: kit.stacks ?? {},
  };
  // Exercises the place can do stay; only the others look for a substitute.
  const used = new Set(
    day.exercises
      .filter((item) => canUse(item.exercise, profile))
      .map((item) => item.exercise.id),
  );
  const beginner =
    input.experience === "new" || input.experience === "beginner";
  const adapted = day.exercises.flatMap((item): Prescription[] => {
    if (canUse(item.exercise, profile)) return [item];
    const options = exercises.filter(
      (ex) =>
        ex.pattern === item.exercise.pattern &&
        !used.has(ex.id) &&
        canUse(ex, profile),
    );
    // Same muscle first; a loaded exercise prefers a loaded substitute
    // (dumbbells before push-ups at a hotel gym).
    // Body-weight ladders: trained people skip the first step (knee
    // push-up, bridge…); only advanced ones start at the top (nordic curl…).
    const easy = (ex: Exercise) => {
      const ladder = ladderOf(ex.id);
      if (!ladder) return false;
      const step = ladder.indexOf(ex.id);
      return (
        (!beginner && step === 0) ||
        (input.experience !== "advanced" && step === ladder.length - 1)
      );
    };
    const score = (ex: Exercise) =>
      (ex.muscle === item.exercise.muscle ? 0 : 2) +
      (item.exercise.loadKind !== "body" && ex.loadKind === "body" ? 1 : 0) +
      (easy(ex) ? 0.5 : 0);
    const next = [...options].sort((a, b) => score(a) - score(b))[0];
    if (!next) return [];
    used.add(next.id);
    const reps =
      isTimed(next.id) === isTimed(item.exercise.id)
        ? item.reps
        : isTimed(next.id)
          ? startingHold(beginner)
          : 12;
    return [
      {
        ...startingPrescription(next, profile, {
          role: item.role,
          sets: item.sets,
          reps,
          restSec: item.restSec,
        }),
        ...(item.priority ? { priority: true } : {}),
      },
    ];
  });
  return { ...day, exercises: adapted };
}
/**
 * Workouts done in the current plan (since `program.startedAt`): the index
 * of today's day is this count modulo the number of days. Without a start
 * date (older plans), every completed workout counts.
 */
export function planProgress(
  history: readonly Pick<Session, "startedAt" | "completedAt">[],
  startedAt?: string,
) {
  return history.filter(
    (session) =>
      session.completedAt && (!startedAt || session.startedAt >= startedAt),
  ).length;
}
export function availableSwaps(
  session: Session,
  exerciseId: string,
  input: Pick<OnboardingInput, "equipment" | "injuries">,
) {
  const original = session.day.exercises.find(
    (item) => item.exercise.id === exerciseId,
  );
  return original
    ? exercises.filter(
        (ex) =>
          ex.pattern === original.exercise.pattern &&
          canUse(ex, input) &&
          !session.day.exercises.some((item) => item.exercise.id === ex.id),
      )
    : [];
}
export function sessionSetLimit(session: Session, item: Prescription) {
  const id = item.exercise.id;
  return (
    item.sets +
    (Object.hasOwn(session.extraSets ?? {}, id)
      ? (session.extraSets?.[id] ?? 0)
      : 0)
  );
}
export function canAddSessionSet(session: Session, item: Prescription) {
  const id = item.exercise.id;
  const limit = sessionSetLimit(session, item);
  return (
    !session.completedAt &&
    !session.abandonedAt &&
    limit < Math.min(20, item.sets + 2) &&
    !session.pain.includes(id) &&
    !session.skipped?.includes(id) &&
    !session.efforts[id] &&
    Array.from({ length: limit }, (_, index) => index + 1).every((set) =>
      session.entries.some(
        (entry) => entry.exerciseId === id && entry.set === set,
      ),
    )
  );
}
export function applyCommand(
  session: Session,
  cmd: Command,
  profile: Pick<OnboardingInput, "equipment" | "injuries" | "stacks">,
): Session {
  if (session.completedAt || session.abandonedAt)
    throw new Error("Treino já encerrado.");
  if (cmd.type === "abandon")
    return { ...session, abandonedAt: cmd.occurredAt };
  if (cmd.type === "complete") {
    if (!session.entries.length && !Object.keys(session.blockLogs ?? {}).length)
      throw new Error("Registre pelo menos uma série.");
    return { ...session, completedAt: cmd.occurredAt };
  }
  if (cmd.type === "skip_block") {
    if (
      !session.day.blocks?.some((block) => block.id === cmd.blockId) ||
      session.blockLogs?.[cmd.blockId]
    )
      throw new Error("Bloco indisponível.");
    return {
      ...session,
      skipped: [...new Set([...(session.skipped ?? []), cmd.blockId])],
    };
  }
  if (cmd.type === "log_block") {
    const block = session.day.blocks?.find((item) => item.id === cmd.blockId);
    if (
      !block ||
      !Number.isInteger(cmd.minutes) ||
      cmd.minutes < 1 ||
      cmd.minutes > 300 ||
      !Number.isInteger(cmd.rpe) ||
      cmd.rpe < 1 ||
      cmd.rpe > 10 ||
      (cmd.distanceKm !== undefined &&
        (!Number.isFinite(cmd.distanceKm) ||
          cmd.distanceKm <= 0 ||
          cmd.distanceKm > 300))
    )
      throw new Error("Registro inválido.");
    return {
      ...session,
      blockLogs: {
        ...session.blockLogs,
        [block.id]: {
          minutes: cmd.minutes,
          rpe: cmd.rpe,
          ...(cmd.distanceKm !== undefined
            ? { distanceKm: Math.round(cmd.distanceKm * 100) / 100 }
            : {}),
        },
      },
    };
  }
  const id =
    cmd.type === "log_set" || cmd.type === "update_set"
      ? cmd.entry.exerciseId
      : cmd.exerciseId;
  const current = session.day.exercises.find((item) => item.exercise.id === id);
  if (!current) throw new Error("Exercício fora da sessão.");
  if (cmd.type === "skip_exercise") {
    return {
      ...session,
      skipped: [...new Set([...(session.skipped ?? []), id])],
    };
  }
  const limit = sessionSetLimit(session, current);
  if (cmd.type === "add_set") {
    if (!canAddSessionSet(session, current))
      throw new Error("Série extra indisponível para este exercício.");
    return {
      ...session,
      extraSets: { ...session.extraSets, [id]: limit - current.sets + 1 },
    };
  }
  if (cmd.type === "delete_set") {
    if (
      !session.entries.some(
        (entry) => entry.exerciseId === id && entry.set === cmd.set,
      )
    )
      throw new Error("Série não encontrada.");
    const entries = session.entries.flatMap((entry) =>
      entry.exerciseId !== id
        ? [entry]
        : entry.set === cmd.set
          ? []
          : [
              {
                ...entry,
                set: entry.set > cmd.set ? entry.set - 1 : entry.set,
              },
            ],
    );
    const efforts = { ...session.efforts };
    delete efforts[id];
    return { ...session, entries, efforts };
  }
  if (cmd.type === "log_set" || cmd.type === "update_set") {
    if (
      !Number.isInteger(cmd.entry.set) ||
      cmd.entry.set < 1 ||
      cmd.entry.set > limit ||
      !Number.isInteger(cmd.entry.reps) ||
      cmd.entry.reps < 1 ||
      cmd.entry.reps > 99 ||
      !Number.isFinite(cmd.entry.loadKg) ||
      cmd.entry.loadKg < 0 ||
      cmd.entry.loadKg > 1000 ||
      (cmd.type === "log_set" &&
        (session.pain.includes(id) || session.skipped?.includes(id)))
    )
      throw new Error("Série inválida.");
    const exists = session.entries.some(
      (entry) => entry.exerciseId === id && entry.set === cmd.entry.set,
    );
    if (cmd.type === "update_set" && !exists)
      throw new Error("Série não encontrada.");
    const efforts = { ...session.efforts };
    if (exists) delete efforts[id];
    return {
      ...session,
      efforts,
      entries: [
        ...session.entries.filter(
          (item) => item.exerciseId !== id || item.set !== cmd.entry.set,
        ),
        cmd.entry,
      ],
    };
  }
  if (cmd.type === "set_effort") {
    if (!session.entries.some((item) => item.exerciseId === id))
      throw new Error("Registre a série antes do esforço.");
    return { ...session, efforts: { ...session.efforts, [id]: cmd.effort } };
  }
  if (cmd.type === "report_pain")
    return { ...session, pain: [...new Set([...session.pain, id])] };
  const replacement = availableSwaps(session, id, profile).find(
    (item) => item.id === cmd.replacementId,
  );
  if (!replacement || session.entries.some((item) => item.exerciseId === id))
    throw new Error("Troca indisponível após registrar séries.");
  return {
    ...session,
    day: {
      ...session.day,
      exercises: session.day.exercises.map((item) =>
        item.exercise.id === id
          ? {
              ...item,
              exercise: replacement,
              loadKg:
                replacement.loadKind === "bar"
                  ? 20
                  : replacement.loadKind === "body"
                    ? 0
                    : roundStack(
                        2,
                        stackLoads(replacement, profile.stacks) ?? [],
                      ),
              stackKg: stackLoads(replacement, profile.stacks),
            }
          : item,
      ),
    },
  };
}
export const sessionVolume = (session: Session) =>
  session.entries.reduce(
    (volume, entry) => volume + entry.loadKg * entry.reps,
    0,
  );
