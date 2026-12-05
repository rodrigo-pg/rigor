import { applyCommand, estimateDuration, fitDuration } from "@rigor/domain";
import type {
  Command,
  OnboardingInput,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import * as Crypto from "expo-crypto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { track } from "../../lib/analytics";
import { storage } from "../../lib/storage";

export function id() {
  const time = Date.now().toString(16).padStart(12, "0");
  const random = Crypto.randomUUID();
  return `${time.slice(0, 8)}-${time.slice(8)}-7${random.slice(15)}`;
}
type LocalSession = {
  session: Session;
  profile: Pick<
    OnboardingInput,
    "equipment" | "injuries" | "plates" | "stacks"
  >;
  queue: Command[];
  remote: boolean;
  restUntil?: number;
};
type WorkoutState = {
  active?: LocalSession;
  history: Session[];
  duration?: number;
  syncing: boolean;
  syncError?: string;
};
export const workouts = create<WorkoutState>()(
  persist<
    WorkoutState,
    [],
    [],
    Pick<WorkoutState, "active" | "history" | "duration">
  >(() => ({ history: [], syncing: false }), {
    name: "rigor-workouts-v1",
    storage: createJSONStorage(() => storage),
    partialize: ({ active, history, duration }) => ({
      active,
      history,
      duration,
    }),
  }),
);
export function adjusted(
  day: TrainingDay,
  duration?: number,
  inventory: readonly number[] = [],
): TrainingDay {
  const exercises = duration
    ? fitDuration(day.exercises, duration, inventory)
    : day.exercises;
  return {
    ...day,
    exercises,
    durationMin: estimateDuration(exercises, inventory),
  };
}
export function command(
  payload: Command extends infer T
    ? T extends Command
      ? Omit<T, "clientId" | "occurredAt">
      : never
    : never,
  restUntil?: number,
) {
  const state = workouts.getState();
  const active = state.active;
  if (!active) throw new Error("Nenhum treino em andamento.");
  const cmd = {
    ...payload,
    clientId: id(),
    occurredAt: new Date().toISOString(),
  };
  const session = applyCommand(active.session, cmd, active.profile);
  if (cmd.type === "log_set") track("set_logged");
  if (cmd.type === "complete" && !active.session.completedAt)
    track("workout_completed", { sets: session.entries.length });
  const history = session.completedAt
    ? [session, ...state.history.filter((item) => item.id !== session.id)]
    : state.history;
  workouts.setState({
    active: {
      ...active,
      session,
      restUntil,
      queue: active.remote ? [...active.queue, cmd] : [],
    },
    history,
  });
}
export function nextExercise(session: Session) {
  return session.day.exercises.find(
    (item) =>
      !session.efforts[item.exercise.id] &&
      !session.pain.includes(item.exercise.id) &&
      !session.skipped?.includes(item.exercise.id),
  );
}
