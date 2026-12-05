import { describe, expect, test } from "bun:test";
import type {
  OnboardingInput,
  Prescription,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import {
  applyCommand,
  e1rm,
  estimateDuration,
  exercises,
  fitDuration,
  gymEquipment,
  makeProgram,
  plates,
  sessionVolume,
  warmupSets,
} from "./index";
import { adjustForRecovery, prescribeDay } from "./progression";
import { recordMetrics } from "./records";

test("warmup uses available loads and adds time without changing working sets", () => {
  const inventory = [1.25, 2.5, 5, 10, 20, 25];
  const sixty = { ...base, loadKg: 60 };
  expect(warmupSets(sixty, inventory)).toEqual([
    { loadKg: 20, reps: 10 },
    { loadKg: 30, reps: 5 },
    { loadKg: 45, reps: 3 },
  ]);
  expect(warmupSets(sixty, [])).toEqual([
    { loadKg: 20, reps: 10 },
    { loadKg: 20, reps: 3 },
  ]);
  expect(warmupSets({ ...sixty, loadKg: 39 }, inventory)).toEqual([]);
  expect(warmupSets({ ...sixty, role: "secondary" }, inventory)).toEqual([]);
  expect(estimateDuration([sixty], inventory)).toBe(
    Math.ceil((sixty.sets * (40 + sixty.restSec) + 90) / 60) + 3,
  );
});

const profile: OnboardingInput = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "male",
  age: 29,
  heightCm: 178,
  weightKg: 82.5,
  days: [1, 2, 4, 5],
  durationMin: 60,
  gymName: "Academia do bairro",
  preset: "full",
  equipment: gymEquipment.full,
  plates: [1.25, 2.5, 5, 10, 20, 25],
  injuries: [],
  lifts: {},
};
const squat = exercises.find((item) => item.id === "squat");
if (!squat) throw new Error("Seed missing");
const base: Prescription = {
  exercise: squat,
  loadKg: 90,
  reps: 6,
  sets: 4,
  restSec: 150,
  role: "main",
  ruleId: "first_session",
};
const day: TrainingDay = {
  label: "A",
  focus: "Inferior",
  weekday: 1,
  durationMin: 60,
  exercises: [base],
};
const stamp = "2026-02-20T00:00:00Z";
const session = (prescription = base, reps = [6, 6, 6, 7]): Session => ({
  id: "session",
  day: { ...day, exercises: [prescription] },
  startedAt: stamp,
  entries: reps.map((count, i) => ({
    exerciseId: "squat",
    loadKg: prescription.loadKg,
    reps: count,
    set: i + 1,
  })),
  efforts: { squat: "ideal" },
  pain: [],
});

test("distingue carga, força estimada, repetições e volume de histórico posterior", () => {
  const before = { ...session(base, [6]), id: "before", completedAt: stamp };
  const current = {
    ...session(base, [8, 6]),
    entries: [
      { exerciseId: "squat", loadKg: 90, reps: 8, set: 1 },
      { exerciseId: "squat", loadKg: 95, reps: 6, set: 2 },
    ],
    completedAt: "2026-02-21T00:00:00Z",
  };
  const later = {
    ...session({ ...base, loadKg: 140 }),
    id: "later",
    completedAt: "2026-02-22T00:00:00Z",
  };
  expect(recordMetrics(current, [before, later])).toEqual([
    { exerciseId: "squat", metric: "heaviest", value: 95, previous: 90 },
    { exerciseId: "squat", metric: "e1rm", value: 114, previous: 108 },
    {
      exerciseId: "squat",
      metric: "volume_session",
      value: 1290,
      previous: 540,
    },
    {
      exerciseId: "squat",
      metric: "reps_at_load",
      value: 8,
      previous: 6,
      loadKg: 90,
    },
  ]);
  expect(recordMetrics(current, [later])).toEqual([]);
});

describe("motor de treino", () => {
  test("estimates e1RM with RIR and rounds by available plate pairs", () => {
    expect(e1rm(80, 6)).toBe(96);
    expect(e1rm(80, 6, 3)).toBe(104);
    expect(plates(92.5, [25, 20, 15, 10, 5, 2.5, 1.25])).toEqual({
      loadKg: 92.5,
      perSide: [25, 10, 1.25],
    });
    expect(plates(18, [5])).toEqual({ loadKg: 20, perSide: [] });
    expect(plates(40, [5, 5])).toEqual({ loadKg: 40, perSide: [5, 5] });
  });
  test("fits accessories first without mutating the main exercise", () => {
    const original = [
      base,
      { ...base, sets: 4, role: "secondary" } as const,
      ...Array.from(
        { length: 3 },
        () => ({ ...base, sets: 4, restSec: 90, role: "accessory" }) as const,
      ),
    ];
    const fitted = fitDuration(original, 40);
    expect(fitted[0]).toEqual(base);
    expect(estimateDuration(fitted)).toBeLessThanOrEqual(40);
    expect(original[4]?.sets).toBe(4);
  });
  test("program size, equipment and pain constraints", () => {
    expect(makeProgram(profile).days.map((item) => item.focus)).toEqual([
      "Superior",
      "Inferior",
      "Superior",
      "Inferior",
    ]);
    const home = { ...profile, preset: "home" as const, equipment: [] };
    const items = makeProgram({
      ...home,
      injuries: [
        { region: "Joelho", side: "both", triggers: ["deep_flexion"] },
      ],
    }).days.flatMap((item) => item.exercises);
    expect(items.length).toBeGreaterThan(0);
    expect(
      items.every(
        (item) =>
          item.exercise.equipment.length === 0 &&
          item.exercise.pattern !== "squat",
      ),
    ).toBe(true);
  });
  test("progresses to 92.5 with 1.25 plates and delays a jump without them", () => {
    const first = prescribeDay(day, [session()], profile.plates).exercises[0];
    expect(first).toMatchObject({
      loadKg: 92.5,
      reps: 6,
      ruleId: "hit_target_ideal",
    });
    const large = prescribeDay(day, [session()], [2.5, 5, 10, 20, 25])
      .exercises[0];
    expect(large).toMatchObject({
      loadKg: 90,
      reps: 7,
      ruleId: "jump_too_large",
    });
    const bridge = prescribeDay(
      day,
      [session(large, [7, 7, 7, 7])],
      [2.5, 5, 10, 20, 25],
    ).exercises[0];
    expect(bridge).toMatchObject({
      loadKg: 90,
      reps: 8,
      ruleId: "jump_too_large",
    });
    const after = prescribeDay(
      day,
      [session(bridge, [8, 8, 8, 8])],
      [2.5, 5, 10, 20, 25],
    ).exercises[0];
    expect(after).toMatchObject({ loadKg: 95, reps: 6 });
  });
  test("ranged progression increases reps before increasing load and resets to the lower bound", () => {
    const exercise = { ...base, role: "secondary" as const };
    const rangedDay = { ...day, exercises: [exercise] };
    expect(
      prescribeDay(rangedDay, [session(exercise, [6, 6, 6, 6])], profile.plates)
        .exercises[0],
    ).toMatchObject({ loadKg: 90, reps: 7, ruleId: "progressing_reps" });
    expect(
      prescribeDay(
        rangedDay,
        [session({ ...exercise, reps: 10 }, [10, 10, 10, 10])],
        profile.plates,
      ).exercises[0],
    ).toMatchObject({ loadKg: 92.5, reps: 6, ruleId: "hit_target_ideal" });
  });
  test("rebuilds after three stable load transitions, without lowering twice in a row", () => {
    const history = Array.from({ length: 4 }, (_, i) => ({
      ...session(),
      id: `stable-${i}`,
      efforts: { squat: "hard" as const },
    }));
    const rebuilt = prescribeDay(day, history, profile.plates).exercises[0];
    expect(rebuilt).toMatchObject({ loadKg: 80, ruleId: "stalled" });
    expect(
      prescribeDay(day, [session(rebuilt), ...history], profile.plates)
        .exercises[0]?.ruleId,
    ).not.toBe("stalled");
  });
  test("reduces only one set per muscle after six hard sets within 48 hours", () => {
    const now = Date.parse("2026-02-21T00:00:00Z");
    const hard = {
      ...session(base, [6, 6, 6]),
      completedAt: stamp,
      efforts: { squat: "hard" as const },
    };
    const target = { ...day, exercises: [base, base] };
    const history = [hard, { ...hard, id: "second" }];
    expect(
      adjustForRecovery(target, history, now).exercises.map(
        (item) => item.sets,
      ),
    ).toEqual([3, 4]);
    expect(adjustForRecovery(target, [hard, hard], now)).toEqual(target);
    expect(adjustForRecovery(target, history, now + 86_400_000)).toEqual(
      target,
    );
  });
  test("misfires once then reduces; pain suppresses the exercise", () => {
    const miss = prescribeDay(
      day,
      [session(base, [6, 6, 6, 5])],
      profile.plates,
    ).exercises[0];
    expect(miss).toMatchObject({ loadKg: 90, ruleId: "missed_once" });
    const twice = prescribeDay(
      day,
      [session(miss, [6, 6, 6, 5])],
      profile.plates,
    ).exercises[0];
    expect(twice?.loadKg).toBeLessThan(90);
    expect(
      prescribeDay(day, [{ ...session(), pain: ["squat"] }], profile.plates)
        .exercises,
    ).toEqual([]);
    expect(
      prescribeDay(day, [session()], profile.plates, true).exercises[0],
    ).toMatchObject({ sets: 2, ruleId: "deload_week" });
  });
  test("extra sets require completing the plan and do not change progression targets", () => {
    const key = { clientId: "extra", occurredAt: stamp };
    const add = { ...key, type: "add_set" as const, exerciseId: "squat" };
    const original = { ...session(), efforts: {} };
    expect(() =>
      applyCommand(
        { ...original, entries: original.entries.slice(0, 3) },
        add,
        profile,
      ),
    ).toThrow("Série extra indisponível");
    const reserved = applyCommand(original, add, profile);
    expect(reserved.extraSets).toEqual({ squat: 1 });
    expect(reserved.day).toEqual(original.day);
    expect(() => applyCommand(reserved, add, profile)).toThrow(
      "Série extra indisponível",
    );
    const logged = applyCommand(
      reserved,
      {
        ...key,
        type: "log_set",
        entry: { exerciseId: "squat", set: 5, loadKg: 40, reps: 1 },
      },
      profile,
    );
    expect(logged.entries).toHaveLength(5);
    expect(
      prescribeDay(
        day,
        [{ ...logged, efforts: { squat: "ideal" } }],
        profile.plates,
      ).exercises[0]?.loadKg,
    ).toBe(92.5);
    const second = applyCommand(logged, add, profile);
    const done = applyCommand(
      second,
      {
        ...key,
        type: "log_set",
        entry: { exerciseId: "squat", set: 6, loadKg: 40, reps: 1 },
      },
      profile,
    );
    expect(() => applyCommand(done, add, profile)).toThrow(
      "Série extra indisponível",
    );
  });
  test("commands update series and prevent edits to a finished session", () => {
    const open = { ...session(), entries: [], efforts: {} };
    const key = { clientId: "command", occurredAt: stamp };
    expect(() =>
      applyCommand(open, { ...key, type: "complete" }, profile),
    ).toThrow();
    const first = applyCommand(
      open,
      {
        ...key,
        type: "log_set",
        entry: { exerciseId: "squat", set: 1, loadKg: 90, reps: 6 },
      },
      profile,
    );
    const changed = applyCommand(
      first,
      {
        ...key,
        type: "update_set",
        entry: { exerciseId: "squat", set: 1, loadKg: 90, reps: 7 },
      },
      profile,
    );
    expect(sessionVolume(changed)).toBe(630);
    expect(open.entries).toEqual([]);
    expect(() =>
      applyCommand(
        open,
        {
          ...key,
          type: "update_set",
          entry: first.entries[0] ?? {
            exerciseId: "squat",
            set: 1,
            loadKg: 90,
            reps: 6,
          },
        },
        profile,
      ),
    ).toThrow("Série não encontrada.");
    const removed = applyCommand(
      session(),
      { ...key, type: "delete_set", exerciseId: "squat", set: 2 },
      profile,
    );
    expect(removed.entries.map(({ set, reps }) => [set, reps])).toEqual([
      [1, 6],
      [2, 6],
      [3, 7],
    ]);
    expect(removed.efforts.squat).toBeUndefined();
    const skipped = applyCommand(
      changed,
      { ...key, type: "skip_exercise", exerciseId: "squat" },
      profile,
    );
    expect(skipped.skipped).toEqual(["squat"]);
    expect(skipped.entries).toEqual(changed.entries);
    expect(skipped.pain).toEqual([]);
    expect(() =>
      applyCommand(
        skipped,
        {
          ...key,
          type: "log_set",
          entry: { exerciseId: "squat", set: 2, loadKg: 90, reps: 6 },
        },
        profile,
      ),
    ).toThrow("Série inválida.");
    const done = applyCommand(changed, { ...key, type: "complete" }, profile);
    expect(done.completedAt).toBe(stamp);
    expect(() =>
      applyCommand(
        done,
        { ...key, type: "report_pain", exerciseId: "squat" },
        profile,
      ),
    ).toThrow();
  });
});
