import type { Injury, OnboardingInput } from "@rigor/shared-types";
import { canUse, exercises } from "./index";
export const responses = ["better", "same", "worse", "resolved"] as const;
export type InjuryResponse = (typeof responses)[number];
export const injuryInterval = 14 * 86_400_000;
const adjacent: Record<Injury["triggers"][number], Injury["triggers"][number]> =
  {
    overhead: "push",
    push: "overhead",
    pull: "hinge",
    hinge: "deep_flexion",
    deep_flexion: "hinge",
  };
export function adaptInjuries(
  profile: Pick<OnboardingInput, "equipment" | "injuries">,
  region: Injury["region"],
  answer: InjuryResponse,
) {
  return profile.injuries.flatMap((injury) => {
    if (injury.region !== region) return [injury];
    if (answer === "resolved") return [];
    if (answer === "worse")
      return [
        {
          ...injury,
          trialExerciseId: undefined,
          triggers: [
            ...new Set([
              ...injury.triggers,
              ...injury.triggers.map((trigger) => adjacent[trigger]),
            ]),
          ],
        },
      ];
    if (answer === "better" && !injury.trialExerciseId) {
      const other = profile.injuries.filter((other) => other.region !== region);
      const chosen = exercises.find(
        (item) =>
          item.loadKind !== "body" &&
          !canUse(item, profile) &&
          canUse(item, { ...profile, injuries: other }),
      );
      return [{ ...injury, trialExerciseId: chosen?.id }];
    }
    return [injury];
  });
}
