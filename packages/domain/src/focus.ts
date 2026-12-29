import type { FocusArea } from "@rigor/shared-types";

/**
 * "Foco extra" packs: each adds one priority accessory on two days of the
 * week (3 sets, ~6 extra sets per week; Schoenfeld et al., 2017, doi
 * 10.1080/02640414.2016.1210197). `rotations` alternate between the two days;
 * the first option the gym allows wins. Core adds a third core day instead.
 */
export type FocusPack = {
  /** Day types that suit the pack, in order of preference. */
  days: readonly string[];
  rotations: readonly (readonly string[])[];
  /** Options for people who are just starting. */
  beginner?: readonly (readonly string[])[];
  reps: number;
  /** Injury region that hides the pack. */
  injury?: string;
};
const upper = ["Superior", "Empurrar", "Puxar", "Corpo inteiro"];
const lower = ["Inferior", "Pernas", "Corpo inteiro"];
export const focusPacks: Record<Exclude<FocusArea, "core">, FocusPack> = {
  arms: {
    days: upper,
    rotations: [
      ["hammer-curl", "cable-curl", "incline-curl", "band-curl"],
      [
        "overhead-cable-extension",
        "dumbbell-overhead-extension",
        "rope-pushdown",
        "band-pushdown",
        "bench-dip",
      ],
    ],
    reps: 12,
    injury: "Cotovelo",
  },
  shoulders: {
    days: upper,
    rotations: [
      ["lateral-raise", "cable-lateral-raise", "band-lateral-raise"],
      ["face-pull", "rear-delt-fly", "band-lateral-raise"],
    ],
    reps: 15,
    injury: "Ombro",
  },
  grip: {
    days: ["Puxar", "Superior", "Corpo inteiro", "Inferior", "Pernas"],
    rotations: [
      ["wrist-curl", "reverse-wrist-curl", "dead-hang"],
      ["dead-hang", "reverse-wrist-curl", "farmer-carry", "wrist-curl"],
    ],
    reps: 15,
    injury: "Punho",
  },
  neck: {
    days: [...upper, ...lower],
    rotations: [
      [
        "neck-machine",
        "neck-harness-extension",
        "neck-flexion-plate",
        "band-neck-isometric",
        "shrug",
      ],
      ["neck-machine", "neck-extension-plate", "shrug", "band-neck-isometric"],
    ],
    beginner: [
      ["band-neck-isometric", "neck-machine", "shrug"],
      ["shrug", "neck-machine", "band-neck-isometric"],
    ],
    reps: 15,
    injury: "Pescoço",
  },
  glutes: {
    days: lower,
    rotations: [
      ["hip-thrust", "band-hip-abduction", "bridge"],
      ["band-hip-abduction", "cable-kickback", "band-kickback"],
    ],
    reps: 12,
    injury: "Quadril",
  },
  calves: {
    // Upper days first: lower days already have calves.
    days: ["Superior", "Empurrar", "Puxar", "Corpo inteiro", ...lower],
    rotations: [
      ["seated-calf", "dumbbell-calf", "single-leg-calf"],
      ["single-leg-calf", "leg-press-calf", "dumbbell-calf"],
    ],
    reps: 15,
    injury: "Tornozelo",
  },
};
/** At most two areas, known ones only, without repeats. */
export function cleanFocus(focus?: readonly string[]): FocusArea[] {
  const known = ["core", ...Object.keys(focusPacks)];
  return [...new Set(focus ?? [])]
    .filter((item): item is FocusArea => known.includes(item))
    .slice(0, 2);
}
/**
 * `count` day indexes among the preferred day types, spread over the week;
 * falls back to the whole week. `avoid` days go last (beginners: one extra
 * exercise per session).
 */
export function spreadDays(
  split: readonly string[],
  preferred: readonly string[],
  count: number,
  avoid: ReadonlySet<number> = new Set(),
) {
  const ranked = (pool: number[]) => [
    ...pool.filter((index) => !avoid.has(index)),
    ...pool.filter((index) => avoid.has(index)),
  ];
  const matching = split.flatMap((focus, index) =>
    preferred.includes(focus) ? [index] : [],
  );
  const free = matching.filter((index) => !avoid.has(index));
  const pool =
    free.length >= count
      ? free
      : matching.length >= count
        ? ranked(matching)
        : ranked(split.map((_, index) => index));
  if (pool.length <= count) return [...pool].sort((a, b) => a - b);
  const sorted = [...pool].sort((a, b) => a - b);
  if (count === 1) return [sorted[0] ?? 0];
  return [
    ...new Set(
      Array.from(
        { length: count },
        (_, i) =>
          sorted[Math.round((i * (sorted.length - 1)) / (count - 1))] ?? 0,
      ),
    ),
  ];
}
