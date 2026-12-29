import { applyCommand, estimateDuration, fitDay } from "@rigor/domain";
import { blockMinutes } from "@rigor/domain/hybrid";
import type {
  Command,
  Equipment,
  OnboardingInput,
  PlaceKind,
  Session,
  StackValues,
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
  /** Local pause: the clock stops while paused (ms epoch). */
  pausedAt?: number;
  /** Total paused time already closed, in ms. */
  pausedMs?: number;
  /** Step chosen in the workout ("lifting" or a block id); unset = plan order. */
  focus?: string;
  /** Guided timer of the block being done (survives leaving the screen). */
  blockTimer?: BlockTimer;
};
export type BlockTimer = {
  blockId: string;
  /** Running since (ms epoch); unset = paused. */
  startedAt?: number;
  /** Time already counted before `startedAt`, in ms. */
  elapsedMs: number;
  /** Skipped phases: position = real time + offset (only real time is logged). */
  offsetMs?: number;
};
/**
 * "Treinar em outro lugar": where the next sessions happen until `until`
 * (local date, inclusive). Today only, or "Modo viagem" for several days.
 */
export type Place = {
  kind: PlaceKind | "gym";
  gymId?: string;
  name?: string;
  equipment: Equipment[];
  plates?: number[];
  stacks?: StackValues;
  until: string;
  travel: boolean;
};
type WorkoutState = {
  active?: LocalSession;
  history: Session[];
  duration?: number;
  place?: Place;
  syncing: boolean;
  syncError?: string;
};
export const workouts = create<WorkoutState>()(
  persist<
    WorkoutState,
    [],
    [],
    Pick<WorkoutState, "active" | "history" | "duration" | "place">
  >(() => ({ history: [], syncing: false }), {
    name: "rigor-workouts-v1",
    storage: createJSONStorage(() => storage),
    partialize: ({ active, history, duration, place }) => ({
      active,
      history,
      duration,
      place,
    }),
  }),
);
const pad = (value: number) => String(value).padStart(2, "0");
/** Local calendar date (YYYY-MM-DD) `days` from now. */
export function localDay(days = 0, now = new Date()) {
  const date = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
  );
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
/** The place in use today, or undefined once its last day has passed. */
export function currentPlace(place: Place | undefined, now = new Date()) {
  return place && place.until >= localDay(0, now) ? place : undefined;
}
export function adjusted(
  day: TrainingDay,
  duration?: number,
  inventory: readonly number[] = [],
): TrainingDay {
  // Lifting, cardio and mobility fit the chosen time together.
  if (duration) return fitDay(day, duration, inventory);
  return {
    ...day,
    durationMin: estimateDuration(day.exercises, inventory) + blockMinutes(day),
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
/** First cardio/mobility block not logged yet (done after lifting). */
export function nextBlock(session: Session) {
  return session.day.blocks?.find(
    (block) =>
      !session.blockLogs?.[block.id] && !session.skipped?.includes(block.id),
  );
}
export function nextExercise(session: Session) {
  return session.day.exercises.find(
    (item) =>
      !session.efforts[item.exercise.id] &&
      !session.pain.includes(item.exercise.id) &&
      !session.skipped?.includes(item.exercise.id),
  );
}
/** True while there is a workout started and not finished or cancelled. */
export function inProgress(active: WorkoutState["active"]) {
  return Boolean(
    active && !active.session.completedAt && !active.session.abandonedAt,
  );
}
/** Workout time in seconds, excluding pauses. */
export function elapsed(active: LocalSession, now = Date.now()) {
  const paused =
    (active.pausedMs ?? 0) + (active.pausedAt ? now - active.pausedAt : 0);
  return Math.max(
    0,
    Math.floor((now - Date.parse(active.session.startedAt) - paused) / 1000),
  );
}
/** Pauses or resumes the workout clock (local only). */
export function togglePause(now = Date.now()) {
  const active = workouts.getState().active;
  if (!active) return;
  workouts.setState({
    active: active.pausedAt
      ? {
          ...active,
          pausedAt: undefined,
          pausedMs: (active.pausedMs ?? 0) + (now - active.pausedAt),
        }
      : { ...active, pausedAt: now },
  });
}
/** Cancels the workout in progress (recorded as abandoned). */
export function cancelWorkout() {
  void import("./block-cues").then((cues) => cues.cancelBlockCues());
  command({ type: "abandon" });
}

/** Logged cardio minutes and distance in a session. */
export function cardioTotals(session: Session) {
  let minutes = 0;
  let km = 0;
  for (const block of session.day.blocks ?? []) {
    const log = session.blockLogs?.[block.id];
    if (block.kind !== "cardio" || !log) continue;
    minutes += log.minutes;
    km += log.distanceKm ?? 0;
  }
  return { minutes, km: Math.round(km * 10) / 10 };
}

/** Chooses which step of the workout to do now ("lifting" or a block id). */
export function setFocus(focus: string | undefined) {
  const active = workouts.getState().active;
  if (active) workouts.setState({ active: { ...active, focus } });
}
/** Seconds counted by a block timer. */
export function timerSeconds(timer: BlockTimer | undefined, now = Date.now()) {
  if (!timer) return 0;
  return Math.max(
    0,
    Math.floor(
      (timer.elapsedMs + (timer.startedAt ? now - timer.startedAt : 0)) / 1000,
    ),
  );
}
/** Where the guided sequence is, in seconds (real time plus skips). */
export function timerPosition(timer: BlockTimer | undefined, now = Date.now()) {
  return timerSeconds(timer, now) + Math.floor((timer?.offsetMs ?? 0) / 1000);
}
/** Starts, pauses or moves a block timer (local only). */
export function updateTimer(
  blockId: string,
  action: "start" | "pause" | { seek: number },
  now = Date.now(),
) {
  const active = workouts.getState().active;
  if (!active) return;
  const current =
    active.blockTimer?.blockId === blockId
      ? active.blockTimer
      : { blockId, elapsedMs: 0 };
  const elapsedMs =
    current.elapsedMs + (current.startedAt ? now - current.startedAt : 0);
  const offsetMs = current.offsetMs ?? 0;
  const next: BlockTimer =
    action === "start"
      ? { blockId, elapsedMs, offsetMs, startedAt: now }
      : action === "pause"
        ? { blockId, elapsedMs, offsetMs }
        : {
            blockId,
            elapsedMs,
            offsetMs: Math.max(0, action.seek * 1000 - elapsedMs),
            ...(current.startedAt ? { startedAt: now } : {}),
          };
  workouts.setState({ active: { ...active, blockTimer: next } });
}
