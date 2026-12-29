/** Body regions drawn in the muscle map (front and back views). */
export const regions = [
  "chest",
  "shoulders",
  "biceps",
  "forearms",
  "abs",
  "quads",
  "calves",
  "traps",
  "lats",
  "triceps",
  "lowerBack",
  "glutes",
  "hamstrings",
] as const;
export type Region = (typeof regions)[number];
/** Regions that are only visible from behind. */
export const backRegions: readonly Region[] = [
  "traps",
  "lats",
  "triceps",
  "lowerBack",
  "glutes",
  "hamstrings",
];
type Map = { primary: Region[]; secondary: Region[] };
/**
 * Primary and typical helper muscles by catalog group and movement pattern.
 * The catalog stores one muscle group per exercise; the pattern tells which
 * helpers usually work with it (e.g. presses also load shoulders and triceps).
 */
const table: Record<string, Map> = {
  "Peito|push": { primary: ["chest"], secondary: ["shoulders", "triceps"] },
  "Peito|fly": { primary: ["chest"], secondary: ["shoulders"] },
  "Costas|pull": { primary: ["lats"], secondary: ["biceps", "traps"] },
  "Costas|hinge": { primary: ["lats", "lowerBack"], secondary: ["glutes"] },
  "Pernas|squat": { primary: ["quads"], secondary: ["glutes", "hamstrings"] },
  "Pernas|calf": { primary: ["calves"], secondary: [] },
  "Posterior|hinge": {
    primary: ["hamstrings", "glutes"],
    secondary: ["lowerBack"],
  },
  "Ombros|overhead": { primary: ["shoulders"], secondary: ["triceps"] },
  "Ombros|pull": { primary: ["shoulders"], secondary: ["traps"] },
  "Braços|curl": { primary: ["biceps"], secondary: ["forearms"] },
  "Braços|triceps": { primary: ["triceps"], secondary: [] },
  "Core|core": { primary: ["abs"], secondary: [] },
  "Antebraço|grip": { primary: ["forearms"], secondary: [] },
  // The map has no neck region: the traps are the closest drawn area.
  "Pescoço|neck": { primary: ["traps"], secondary: [] },
  "Glúteos|glute": { primary: ["glutes"], secondary: [] },
};
const byMuscle: Record<string, Region[]> = {
  Peito: ["chest"],
  Costas: ["lats"],
  Pernas: ["quads"],
  Posterior: ["hamstrings"],
  Ombros: ["shoulders"],
  Braços: ["biceps"],
  Core: ["abs"],
  Antebraço: ["forearms"],
  Pescoço: ["traps"],
  Glúteos: ["glutes"],
};
export function muscleMap(exercise: { muscle: string; pattern: string }): Map {
  const known = table[`${exercise.muscle}|${exercise.pattern}`];
  if (known) return known;
  return { primary: byMuscle[exercise.muscle] ?? [], secondary: [] };
}
/** Which side to show in a single thumbnail: back when the main work is there. */
export function mapView(exercise: { muscle: string; pattern: string }) {
  const { primary } = muscleMap(exercise);
  return primary.length && primary.every((item) => backRegions.includes(item))
    ? ("back" as const)
    : ("front" as const);
}
