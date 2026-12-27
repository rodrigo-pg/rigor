import { describe, expect, test } from "bun:test";
import type { Block } from "@rigor/shared-types";
import {
  blockPhases,
  loggedMinutes,
  phaseAt,
  phaseStart,
  phasesTotal,
  switchSec,
} from "./guided";

const easy: Block = {
  id: "c",
  kind: "cardio",
  cardio: "run",
  intensity: "easy",
  minutes: 20,
};
const intervals: Block = {
  id: "i",
  kind: "cardio",
  cardio: "bike",
  intensity: "intervals",
  minutes: 25,
  rounds: 4,
  workSec: 60,
  restSec: 120,
};

describe("guided timers", () => {
  test("easy cardio is one steady phase", () => {
    expect(blockPhases(easy)).toEqual([{ kind: "steady", sec: 1200 }]);
  });
  test("intervals: warm-up, rounds and cool-down fill the minutes", () => {
    const phases = blockPhases(intervals);
    expect(phasesTotal(phases)).toBe(25 * 60);
    expect(phases[0]).toEqual({ kind: "warmup", sec: 480 });
    expect(phases.at(-1)).toEqual({ kind: "cooldown", sec: 300 });
    expect(phases.filter((phase) => phase.kind === "work")).toHaveLength(4);
    expect(phaseAt(phases, 480)).toMatchObject({
      phase: { kind: "work", round: 1, rounds: 4 },
      remaining: 60,
    });
    expect(phaseAt(phases, 545)).toMatchObject({
      phase: { kind: "recover", round: 1 },
      remaining: 115,
    });
    expect(phaseAt(phases, 25 * 60)).toMatchObject({ done: true });
    expect(phaseStart(phases, 2)).toBe(540);
  });
  test("intervals with no spare time or missing data", () => {
    const tight = blockPhases({ ...intervals, minutes: 12 });
    expect(tight[0]).toMatchObject({ kind: "work" });
    expect(blockPhases({ ...intervals, workSec: undefined })).toEqual([
      { kind: "steady", sec: 1500 },
    ]);
  });
  test("mobility: holds per side with switches, unknown items ignored", () => {
    const phases = blockPhases({
      id: "m",
      kind: "mobility",
      minutes: 8,
      items: ["hip-flexor-stretch", "cat-cow", "missing"],
    });
    expect(phases.map((phase) => phase.kind)).toEqual([
      "hold",
      "switch",
      "hold",
      "switch",
      "hold",
    ]);
    expect(phases[0]).toMatchObject({ side: 1, index: 1, total: 2 });
    expect(phases[2]).toMatchObject({ side: 2 });
    expect(phases[4]).toMatchObject({ itemId: "cat-cow", index: 2 });
    expect(phases[1]?.sec).toBe(switchSec);
  });
  test("logged minutes round and stay in range", () => {
    expect(loggedMinutes(10)).toBe(1);
    expect(loggedMinutes(1290)).toBe(22);
    expect(loggedMinutes(99_999)).toBe(300);
  });
});
