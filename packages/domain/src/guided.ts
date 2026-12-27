import type { Block } from "@rigor/shared-types";
import { mobilityLibrary } from "./mobility";

/**
 * Guided timers for cardio and mobility blocks (docs/09 §9). Pure: the app
 * keeps only the elapsed time and asks which phase that time falls into.
 */
export type Phase =
  | { kind: "steady"; sec: number }
  | { kind: "warmup" | "cooldown"; sec: number }
  | { kind: "work" | "recover"; sec: number; round: number; rounds: number }
  | {
      kind: "hold";
      sec: number;
      itemId: string;
      /** 1 or 2 when the item is done on each side. */
      side?: 1 | 2;
      index: number;
      total: number;
    }
  | { kind: "switch"; sec: number; itemId: string };

/** Seconds to move between positions or sides. */
export const switchSec = 5;

export function blockPhases(block: Block): Phase[] {
  if (block.kind === "mobility") {
    const items = block.items.flatMap((id) => {
      const item = mobilityLibrary.find((entry) => entry.id === id);
      return item ? [item] : [];
    });
    return items.flatMap((item, index): Phase[] => {
      const holds: Phase[] = Array.from(
        { length: item.sides },
        (_, side): Phase => ({
          kind: "hold",
          sec: item.holdSec,
          itemId: item.id,
          ...(item.sides === 2 ? { side: (side + 1) as 1 | 2 } : {}),
          index: index + 1,
          total: items.length,
        }),
      );
      const withSwitch =
        holds.length === 2 && holds[0] && holds[1]
          ? [
              holds[0],
              { kind: "switch", sec: switchSec, itemId: item.id } as const,
              holds[1],
            ]
          : holds;
      return index < items.length - 1
        ? [...withSwitch, { kind: "switch", sec: switchSec, itemId: item.id }]
        : withSwitch;
    });
  }
  const total = block.minutes * 60;
  if (
    block.intensity !== "intervals" ||
    !block.rounds ||
    !block.workSec ||
    !block.restSec
  )
    return [{ kind: "steady", sec: total }];
  const rounds = block.rounds;
  const body = rounds * (block.workSec + block.restSec);
  // Warm-up and cool-down split what is left 8:5, as the plan describes
  // (8 min + 5 min when the block has the usual 13 spare minutes).
  const spare = Math.max(0, total - body);
  const cooldown = Math.min(300, Math.floor((spare * 5) / 13 / 60) * 60);
  const warmup = spare - cooldown;
  return [
    ...(warmup ? [{ kind: "warmup", sec: warmup } as const] : []),
    ...Array.from({ length: rounds }, (_, i): Phase[] => [
      { kind: "work", sec: block.workSec ?? 60, round: i + 1, rounds },
      { kind: "recover", sec: block.restSec ?? 120, round: i + 1, rounds },
    ]).flat(),
    ...(cooldown ? [{ kind: "cooldown", sec: cooldown } as const] : []),
  ];
}
/** Second at which phase `index` starts. */
export function phaseStart(phases: readonly Phase[], index: number) {
  return phases.slice(0, index).reduce((sum, phase) => sum + phase.sec, 0);
}
/** Phase at `elapsed` seconds, its remaining seconds, and whether all ended. */
export function phaseAt(phases: readonly Phase[], elapsed: number) {
  let start = 0;
  for (const [index, phase] of phases.entries()) {
    if (elapsed < start + phase.sec)
      return {
        index,
        phase,
        remaining: Math.ceil(start + phase.sec - elapsed),
        done: false,
      };
    start += phase.sec;
  }
  return { index: phases.length, phase: undefined, remaining: 0, done: true };
}
/** Total planned seconds. */
export const phasesTotal = (phases: readonly Phase[]) =>
  phases.reduce((sum, phase) => sum + phase.sec, 0);
/** Whole minutes to log for `elapsed` seconds (at least 1). */
export const loggedMinutes = (elapsed: number) =>
  Math.min(300, Math.max(1, Math.round(elapsed / 60)));
