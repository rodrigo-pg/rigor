import type {
  OnboardingInput,
  Prescription,
  Program,
} from "@rigor/shared-types";
import {
  canUse,
  estimateDuration,
  exercises,
  fitDuration,
  makeProgram,
  startingPrescription,
} from "./index";

type Slot = {
  exerciseId: string;
  sets: number;
  reps: number;
  restSec: number;
  role: Prescription["role"];
};
export type CreatorPlan = {
  id: string;
  title: string;
  creator: { name: string; role: string; fictional: true };
  summary: string;
  tag: string;
  goal: OnboardingInput["goal"];
  weeks: number;
  daysPerWeek: number;
  sessionMin: number;
  premium: true;
  phases: {
    title: string;
    weekFrom: number;
    weekTo: number;
    description: string;
  }[];
  days: { title: string; focus: string; slots: Slot[] }[];
};
const slot = (
  exerciseId: string,
  sets: number,
  reps: number,
  role: Prescription["role"] = "accessory",
  restSec = role === "main" ? 150 : role === "secondary" ? 120 : 75,
): Slot => ({ exerciseId, sets, reps, restSec, role });

export const creatorPlans: CreatorPlan[] = [
  {
    id: "gluteo-de-aco",
    title: "Glúteo de aço",
    creator: { name: "Lia Moreno", role: "Treinadora", fictional: true },
    summary: "Ênfase em glúteos e posteriores com progressão em três fases.",
    tag: "3 fases",
    goal: "hypertrophy",
    weeks: 10,
    daysPerWeek: 4,
    sessionMin: 55,
    premium: true,
    phases: [
      {
        title: "Base",
        weekFrom: 1,
        weekTo: 3,
        description: "Técnica e volume moderado",
      },
      {
        title: "Volume",
        weekFrom: 4,
        weekTo: 7,
        description: "Mais séries, foco em glúteo e posteriores",
      },
      {
        title: "Intensidade",
        weekFrom: 8,
        weekTo: 10,
        description: "Cargas altas, menos reps",
      },
    ],
    days: [
      {
        title: "Inferior A",
        focus: "Glúteos",
        slots: [
          slot("squat", 4, 8, "main"),
          slot("bridge", 3, 12, "secondary"),
          slot("leg-curl", 3, 12),
          slot("calf", 3, 15),
        ],
      },
      {
        title: "Superior A",
        focus: "Superior",
        slots: [
          slot("bench-press", 3, 8, "main"),
          slot("barbell-row", 3, 10, "secondary"),
          slot("lateral-raise", 3, 15),
          slot("curl", 3, 12),
        ],
      },
      {
        title: "Inferior B",
        focus: "Posteriores",
        slots: [
          slot("deadlift", 3, 6, "main"),
          slot("split-squat", 3, 10, "secondary"),
          slot("stiff", 3, 10),
          slot("leg-extension", 3, 12),
        ],
      },
      {
        title: "Superior B",
        focus: "Superior",
        slots: [
          slot("incline-press", 3, 10, "main"),
          slot("pulldown", 3, 10, "secondary"),
          slot("one-arm-row", 3, 12),
          slot("push-up", 2, 12),
        ],
      },
    ],
  },
  {
    id: "forca-5x5",
    title: "Força 5×5",
    creator: { name: "Caio Prado", role: "Treinador", fictional: true },
    summary: "Básicos com barra, cinco séries de cinco e progressão linear.",
    tag: "Força",
    goal: "strength",
    weeks: 12,
    daysPerWeek: 3,
    sessionMin: 60,
    premium: true,
    phases: [
      {
        title: "Adaptação",
        weekFrom: 1,
        weekTo: 4,
        description: "Cargas confortáveis e técnica",
      },
      {
        title: "Progressão",
        weekFrom: 5,
        weekTo: 10,
        description: "Saltos pequenos a cada sessão",
      },
      {
        title: "Consolidação",
        weekFrom: 11,
        weekTo: 12,
        description: "Mantém as cargas e reduz o volume",
      },
    ],
    days: [
      {
        title: "Treino A",
        focus: "Corpo inteiro",
        slots: [
          slot("squat", 5, 5, "main", 180),
          slot("bench-press", 5, 5, "secondary", 180),
          slot("barbell-row", 5, 5),
        ],
      },
      {
        title: "Treino B",
        focus: "Corpo inteiro",
        slots: [
          slot("squat", 5, 5, "main", 180),
          slot("incline-press", 5, 5, "secondary", 180),
          slot("deadlift", 1, 5),
        ],
      },
      {
        title: "Treino C",
        focus: "Corpo inteiro",
        slots: [
          slot("squat", 5, 5, "main", 180),
          slot("bench-press", 5, 5, "secondary", 180),
          slot("pulldown", 3, 8),
        ],
      },
    ],
  },
];

/** Builds a creator plan for the user's gym and restrictions; incompatible exercises use the closest allowed movement. */
export function programFromCreatorPlan(
  plan: CreatorPlan,
  input: OnboardingInput,
): Program {
  const days = [...new Set(input.days)].sort((a, b) => a - b);
  return {
    name: plan.title,
    creatorPlanId: plan.id,
    weeks: plan.weeks,
    deloadWeek: plan.weeks - 1,
    days: plan.days.map((day, index) => {
      const selected: Prescription[] = [];
      for (const item of day.slots) {
        const wanted = exercises.find(
          (exercise) => exercise.id === item.exerciseId,
        );
        if (!wanted) continue;
        const usable = (id: string) =>
          !selected.some((row) => row.exercise.id === id);
        const exercise =
          canUse(wanted, input) && usable(wanted.id)
            ? wanted
            : exercises.find(
                (candidate) =>
                  candidate.pattern === wanted.pattern &&
                  canUse(candidate, input) &&
                  usable(candidate.id),
              );
        if (exercise)
          selected.push(startingPrescription(exercise, input, item));
      }
      const fitted = fitDuration(
        selected,
        Math.max(input.durationMin, plan.sessionMin),
        input.plates,
      );
      return {
        label: String.fromCharCode(65 + index),
        weekday: days[index % Math.max(1, days.length)] ?? index + 1,
        focus: day.focus,
        exercises: fitted,
        durationMin: estimateDuration(fitted, input.plates),
      };
    }),
  };
}
export function rebuildProgram(
  current: Program | undefined,
  input: OnboardingInput,
) {
  const plan = creatorPlans.find((item) => item.id === current?.creatorPlanId);
  const next = plan ? programFromCreatorPlan(plan, input) : makeProgram(input);
  // A rebuild (gym, injury) keeps the plan's place in the cycle.
  return current?.startedAt ? { ...next, startedAt: current.startedAt } : next;
}
