import { describe, expect, test } from "bun:test";
import type {
  OnboardingInput,
  Session,
  TrainingDay,
} from "@rigor/shared-types";
import {
  blockMinutes,
  defaultModalities,
  hybridMix,
  intervalRounds,
  prescribeBlocks,
  spread,
  weeklyActivity,
} from "./hybrid";
import { applyCommand, fitDay, makeProgram } from "./index";
import {
  itemSeconds,
  type MobilityItem,
  mobilityLibrary,
  mobilityRoutine,
} from "./mobility";
import { prescribeDay } from "./progression";

const base: OnboardingInput = {
  goal: "hypertrophy",
  experience: "intermediate",
  sex: "male",
  age: 30,
  heightCm: 180,
  weightKg: 80,
  days: [1, 2, 4, 5],
  durationMin: 60,
  gymName: "Academia",
  preset: "full",
  equipment: [
    "barbell",
    "dumbbells",
    "bench",
    "rack",
    "leg_press",
    "pulldown",
    "cable",
    "leg_curl",
    "leg_extension",
  ],
  plates: [1.25, 2.5, 5, 10, 20],
  injuries: [],
  lifts: {},
};
const kinds = (days: TrainingDay[]) =>
  days.map((day) =>
    day.exercises.length ? "R" : day.blocks?.[0]?.kind === "cardio" ? "C" : "M",
  );

describe("hybridMix", () => {
  test("lifting priority keeps one cardio day from 4 days on", () => {
    expect(hybridMix(4, ["strength", "cardio"], "strength")).toEqual({
      resistance: 3,
      cardio: 1,
      mobility: 0,
    });
    expect(hybridMix(3, ["strength", "cardio"], "strength").cardio).toBe(0);
  });
  test("cardio priority keeps up to two strength days", () => {
    expect(hybridMix(4, ["strength", "cardio"], "cardio")).toEqual({
      resistance: 2,
      cardio: 2,
      mobility: 0,
    });
    expect(hybridMix(6, ["strength", "cardio"], "cardio").resistance).toBe(2);
    expect(hybridMix(2, ["strength", "cardio"], "cardio")).toEqual({
      resistance: 1,
      cardio: 1,
      mobility: 0,
    });
  });
  test("mobility priority adds a mobility day; single modalities", () => {
    expect(
      hybridMix(4, ["strength", "cardio", "mobility"], "mobility"),
    ).toEqual({ resistance: 2, cardio: 1, mobility: 1 });
    expect(hybridMix(3, ["mobility"], "mobility").mobility).toBe(3);
    expect(hybridMix(3, ["cardio"], "cardio")).toEqual({
      resistance: 0,
      cardio: 3,
      mobility: 0,
    });
    expect(hybridMix(3, ["strength", "mobility"], "strength").resistance).toBe(
      3,
    );
  });
  test("spreads evenly", () => {
    expect(spread(2, 4)).toEqual([1, 3]);
    expect(spread(0, 4)).toEqual([]);
    expect(intervalRounds(60)).toBe(10);
    expect(intervalRounds(20)).toBe(4);
  });
});

describe("planHybrid via makeProgram", () => {
  test("lifting only keeps the original program", () => {
    const plain = makeProgram(base);
    expect(makeProgram({ ...base, modalities: ["strength"] })).toEqual(plain);
    expect(plain.days.every((day) => !day.blocks)).toBe(true);
  });
  test("strength + cardio + mobility: cardio day, mobility after each day", () => {
    const program = makeProgram({
      ...base,
      modalities: ["strength", "cardio", "mobility"],
      priority: "strength",
      cardio: "run",
    });
    expect(kinds(program.days)).toEqual(["R", "R", "C", "R"]);
    expect(program.name).toContain("+ Cardio + Mobilidade");
    expect(program.days.map((day) => day.label)).toEqual(["A", "B", "C", "D"]);
    for (const day of program.days)
      expect(day.blocks?.some((block) => block.kind === "mobility")).toBe(true);
    // Easy finisher only after upper-body lifting.
    const upper = program.days.find((day) => day.focus === "Superior");
    const lower = program.days.find((day) => day.focus === "Inferior");
    expect(upper?.blocks?.[0]?.kind).toBe("cardio");
    expect(lower?.blocks?.some((block) => block.kind === "cardio")).toBe(false);
    expect(blockMinutes(upper ?? { blocks: [] })).toBe(23);
  });
  test("cardio priority: one interval day, never before a leg day", () => {
    const program = makeProgram({
      ...base,
      modalities: ["strength", "cardio"],
      priority: "cardio",
      cardio: "bike",
    });
    const cardio = program.days.flatMap((day) =>
      (day.blocks ?? []).filter((block) => block.kind === "cardio"),
    );
    const intervals = cardio.filter(
      (block) => block.kind === "cardio" && block.intensity === "intervals",
    );
    expect(intervals.length).toBe(1);
    expect(kinds(program.days).filter((kind) => kind === "R").length).toBe(2);
    const day = program.days.find((item) =>
      item.blocks?.some(
        (block) => block.kind === "cardio" && block.intensity === "intervals",
      ),
    );
    const next = program.days.find(
      (item) => item.weekday === (day?.weekday ?? 0) + 1,
    );
    expect(
      next === undefined ||
        next.exercises.length === 0 ||
        next.focus === "Superior",
    ).toBe(true);
  });
  test("walking never gets intervals; calisthenics uses body weight", () => {
    const program = makeProgram({
      ...base,
      days: [1, 3, 5],
      modalities: ["calisthenics", "cardio"],
      priority: "cardio",
      cardio: "walk",
    });
    for (const day of program.days)
      for (const block of day.blocks ?? [])
        if (block.kind === "cardio") expect(block.intensity).toBe("easy");
    const lifts = program.days.flatMap((day) => day.exercises);
    expect(lifts.length).toBeGreaterThan(0);
    expect(lifts.every((item) => item.exercise.loadKind === "body")).toBe(true);
    expect(program.name).toContain("Calistenia");
  });
  test("strength + calisthenics alternate; mobility-only and cardio-only weeks", () => {
    const mixed = makeProgram({
      ...base,
      modalities: ["strength", "calisthenics"],
      priority: "calisthenics",
    });
    const bodyDays = mixed.days.filter((day) =>
      day.exercises.every((item) => item.exercise.loadKind === "body"),
    );
    expect(bodyDays.length).toBe(2);
    const stretch = makeProgram({
      ...base,
      modalities: ["mobility"],
      priority: "mobility",
    });
    expect(kinds(stretch.days)).toEqual(["M", "M", "M", "M"]);
    expect(stretch.days[0]?.durationMin).toBe(30);
    const run = makeProgram({
      ...base,
      modalities: ["cardio", "mobility"],
      priority: "mobility",
    });
    expect(kinds(run.days)).toEqual(["C", "M", "C", "C"]);
    expect(kinds(run.days).filter((kind) => kind === "M").length).toBe(1);
  });
});

describe("blocks", () => {
  const block = {
    id: "1-cardio",
    kind: "cardio" as const,
    cardio: "run" as const,
    intensity: "easy" as const,
    minutes: 30,
  };
  const session = (rpe: number, minutes = 30) =>
    ({
      id: "s",
      startedAt: "2026-12-01T10:00:00Z",
      day: {
        label: "A",
        focus: "Cardio leve",
        weekday: 1,
        exercises: [],
        durationMin: 30,
        blocks: [block],
      },
      entries: [],
      efforts: {},
      pain: [],
      blockLogs: { "1-cardio": { minutes, rpe } },
    }) as Session;
  test("progress on easy runs, ease off when very hard, deload", () => {
    expect(prescribeBlocks(undefined, [])).toBeUndefined();
    expect(prescribeBlocks([block], [])?.[0]).toMatchObject({
      minutes: 30,
      ruleId: "first_session",
    });
    expect(prescribeBlocks([block], [session(5)])?.[0]).toMatchObject({
      minutes: 35,
      ruleId: "progressing",
    });
    expect(prescribeBlocks([block], [session(5, 45)])?.[0]?.minutes).toBe(45);
    expect(prescribeBlocks([block], [session(9)])?.[0]).toMatchObject({
      minutes: 25,
      ruleId: "easing",
    });
    expect(prescribeBlocks([block], [session(7, 32)])?.[0]).toMatchObject({
      minutes: 32,
      ruleId: "holding",
    });
    expect(prescribeBlocks([block], [], true)?.[0]).toMatchObject({
      minutes: 20,
      ruleId: "deload_week",
    });
    const intervals = {
      ...block,
      intensity: "intervals" as const,
      rounds: 6,
      workSec: 60,
      restSec: 120,
    };
    expect(prescribeBlocks([intervals], [session(5)])?.[0]).toMatchObject({
      minutes: 35,
      rounds: 7,
    });
    const mobility = {
      id: "m",
      kind: "mobility" as const,
      minutes: 8,
      items: [],
    };
    expect(prescribeBlocks([mobility], [])).toEqual([mobility]);
    const day = prescribeDay(session(5).day, [session(5)], []);
    expect(day.blocks?.[0]?.minutes).toBe(35);
  });
  test("log_block records cardio and lets a cardio-only day complete", () => {
    const start = { ...session(5), blockLogs: undefined };
    const command = (rest: object) =>
      ({ clientId: "c", occurredAt: "2026-12-01T11:00:00Z", ...rest }) as never;
    expect(() =>
      applyCommand(start, command({ type: "complete" }), base),
    ).toThrow();
    const logged = applyCommand(
      start,
      command({
        type: "log_block",
        blockId: "1-cardio",
        minutes: 31,
        rpe: 6,
        distanceKm: 5.234,
      }),
      base,
    );
    expect(logged.blockLogs?.["1-cardio"]).toEqual({
      minutes: 31,
      rpe: 6,
      distanceKm: 5.23,
    });
    expect(
      applyCommand(logged, command({ type: "complete" }), base).completedAt,
    ).toBeDefined();
    for (const bad of [
      { blockId: "x", minutes: 30, rpe: 5 },
      { blockId: "1-cardio", minutes: 0, rpe: 5 },
      { blockId: "1-cardio", minutes: 30, rpe: 11 },
      { blockId: "1-cardio", minutes: 30, rpe: 5, distanceKm: -1 },
    ])
      expect(() =>
        applyCommand(start, command({ type: "log_block", ...bad }), base),
      ).toThrow();
  });
  test("mobility routine fills the minutes and favors the trained area", () => {
    const items = mobilityRoutine(["upper"], 8);
    const seconds = items.reduce(
      (sum, id) =>
        sum +
        (mobilityLibrary.find((item) => item.id === id)
          ? itemSeconds(
              mobilityLibrary.find((item) => item.id === id) as MobilityItem,
            )
          : 0),
      0,
    );
    expect(seconds).toBeLessThanOrEqual(8 * 60);
    expect(mobilityLibrary.find((item) => item.id === items[0])?.area).toBe(
      "upper",
    );
    expect(new Set(mobilityLibrary.map((item) => item.id)).size).toBe(
      mobilityLibrary.length,
    );
  });
});

describe("weeklyActivity", () => {
  const blocks = [
    {
      id: "c",
      kind: "cardio" as const,
      cardio: "run" as const,
      intensity: "easy" as const,
      minutes: 30,
    },
    {
      id: "i",
      kind: "cardio" as const,
      cardio: "run" as const,
      intensity: "intervals" as const,
      minutes: 30,
    },
    { id: "m", kind: "mobility" as const, minutes: 8, items: [] },
  ];
  const at = (completedAt: string, logs: Session["blockLogs"]) =>
    ({
      id: completedAt,
      startedAt: completedAt,
      completedAt,
      day: {
        label: "A",
        focus: "Cardio leve",
        weekday: 1,
        exercises: [],
        durationMin: 30,
        blocks,
      },
      entries: [],
      efforts: {},
      pain: [],
      blockLogs: logs,
    }) as Session;
  test("sums minutes, intervals, distance and mobility per Monday week", () => {
    const now = new Date("2026-12-10T12:00:00Z"); // Thursday
    const weeks = weeklyActivity(
      [
        at("2026-12-08T10:00:00Z", {
          c: { minutes: 40, rpe: 5, distanceKm: 7.25 },
          m: { minutes: 8, rpe: 3 },
        }),
        at("2026-12-09T10:00:00Z", { i: { minutes: 30, rpe: 8 } }),
        at("2026-12-02T10:00:00Z", { c: { minutes: 20, rpe: 5 } }),
        at("2026-12-20T10:00:00Z", { c: { minutes: 99, rpe: 5 } }),
        at("2025-01-01T10:00:00Z", { c: { minutes: 99, rpe: 5 } }),
        { ...at("2026-12-08T10:00:00Z", {}), completedAt: undefined },
        { ...at("2026-12-08T10:00:00Z", {}), blockLogs: undefined },
      ],
      3,
      now,
    );
    expect(weeks.map((week) => week.start)).toEqual([
      "2026-11-23",
      "2026-11-30",
      "2026-12-07",
    ]);
    expect(weeks[2]).toEqual({
      start: "2026-12-07",
      cardioMinutes: 70,
      intervalMinutes: 30,
      mobilitySessions: 1,
      distanceKm: 7.3,
    });
    expect(weeks[1]?.cardioMinutes).toBe(20);
    expect(weeks[0]?.cardioMinutes).toBe(0);
  });
});

describe("fitDay and skip_block", () => {
  const program = makeProgram({
    ...base,
    modalities: ["strength", "cardio", "mobility"],
    priority: "strength",
  });
  const upper = program.days.find((day) => day.focus === "Superior");
  const cardioDay = program.days.find((day) => !day.exercises.length);
  test("cardio-only day gives the time to cardio; mobility capped to a third", () => {
    if (!cardioDay) throw new Error("no cardio day");
    const short = fitDay(cardioDay, 30);
    expect(short.blocks?.find((b) => b.kind === "cardio")?.minutes).toBe(22);
    expect(short.blocks?.find((b) => b.kind === "mobility")?.minutes).toBe(8);
    expect(short.durationMin).toBe(30);
    const tiny = fitDay(cardioDay, 15);
    expect(tiny.blocks?.find((b) => b.kind === "mobility")?.minutes).toBe(5);
    expect(tiny.blocks?.find((b) => b.kind === "cardio")?.minutes).toBe(10);
  });
  test("lifting days drop the finisher first, then cut accessories", () => {
    if (!upper) throw new Error("no upper day");
    const full = fitDay(upper, 60);
    expect(full.blocks?.some((b) => b.kind === "cardio")).toBe(true);
    const short = fitDay(upper, 40);
    expect(short.blocks?.some((b) => b.kind === "cardio")).toBe(false);
    expect(short.exercises.length).toBeGreaterThan(0);
    const plain = fitDay({ ...upper, blocks: undefined }, 45);
    expect(plain.blocks).toBeUndefined();
    const intervals = fitDay(
      {
        ...upper,
        exercises: [],
        blocks: [
          {
            id: "x",
            kind: "cardio",
            cardio: "run",
            intensity: "intervals",
            minutes: 40,
            rounds: 9,
          },
        ],
      },
      30,
    );
    expect(intervals.blocks?.[0]).toMatchObject({ minutes: 30, rounds: 5 });
  });
  test("a block can be skipped once and not after logging", () => {
    if (!cardioDay) throw new Error("no cardio day");
    const block = cardioDay.blocks?.[0];
    const session = {
      id: "s",
      startedAt: "2026-12-01T10:00:00Z",
      day: cardioDay,
      entries: [],
      efforts: {},
      pain: [],
    } as Session;
    const command = (rest: object) =>
      ({ clientId: "c", occurredAt: "2026-12-01T10:30:00Z", ...rest }) as never;
    const skipped = applyCommand(
      session,
      command({ type: "skip_block", blockId: block?.id }),
      base,
    );
    expect(skipped.skipped).toContain(block?.id);
    expect(() =>
      applyCommand(
        session,
        command({ type: "skip_block", blockId: "nope" }),
        base,
      ),
    ).toThrow();
    const logged = applyCommand(
      session,
      command({ type: "log_block", blockId: block?.id, minutes: 20, rpe: 5 }),
      base,
    );
    expect(() =>
      applyCommand(
        logged,
        command({ type: "skip_block", blockId: block?.id }),
        base,
      ),
    ).toThrow();
  });
  test("default modalities follow the goal", () => {
    expect(defaultModalities()).toEqual(["strength", "mobility"]);
    expect(defaultModalities("hypertrophy")).toEqual(["strength", "mobility"]);
    expect(defaultModalities("fat_loss")).toEqual([
      "strength",
      "cardio",
      "mobility",
    ]);
    expect(defaultModalities("health")).toContain("cardio");
  });
});
